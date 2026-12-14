"""Guided scenarios. Each is a list of steps run with the normal engine;
outcomes are never scripted, only the actions are."""

from __future__ import annotations

from dataclasses import asdict
from typing import Any

from simulator.core.network import Network
from simulator.core.topology import Topology
from simulator.packets import simulate_ping
from simulator.routing import all_tables
from simulator.scenarios.pakistan import SERVER_IP, build_pakistan_topology
from simulator.services import request_dhcp

Step = dict[str, Any]

# Friendly names for the WAN cables, used in step titles.
LINK_NAMES = {
    "wan-isb-mzd": "Islamabad–Muzaffarabad",
    "wan-isb-abt": "Islamabad–Abbottabad",
    "wan-mzd-abt": "Muzaffarabad–Abbottabad",
    "wan-abt-glt": "Abbottabad–Gilgit",
    "wan-mzd-glt": "Muzaffarabad–Gilgit",
}

SCENARIOS: dict[str, dict[str, Any]] = {
    "inter-city": {
        "title": "1. Inter-city communication",
        "description": "A Rescue PC in Muzaffarabad sends a message to the emergency server in Islamabad. "
                       "It passes two routers on the way there, and the reply takes the same road back.",
        "steps": [{"ping": ("pc-mzd-rescue", SERVER_IP)}],
    },
    "vlan-isolation": {
        "title": "2. VLAN isolation",
        "description": "A Rescue PC is given an address from the Police network, but it is still plugged into the "
                       "Rescue VLAN (a separate group of devices). It tries to reach a Police PC directly and "
                       "fails, because messages can't jump between VLANs.",
        "steps": [{"set_ip": ("pc-mzd-rescue", "10.20.10.50/24", "10.20.10.1")},
                  {"ping": ("pc-mzd-rescue", "10.20.10.10")}],
    },
    "inter-vlan": {
        "title": "3. Authorized inter-VLAN routing",
        "description": "A Police PC sends a message to a Rescue PC. They are in different VLANs, so the message "
                       "goes up to the router and back down into the other group.",
        "steps": [{"ping": ("pc-mzd-police", "10.20.20.10")}],
    },
    "acl-denied": {
        "title": "4. Unauthorized access (ACL)",
        "description": "The emergency server has a security rule list. Police PCs are not on it, so their message "
                       "is blocked. A Rescue PC is on the list, so its message gets through.",
        "steps": [{"ping": ("pc-mzd-police", SERVER_IP)}, {"ping": ("pc-mzd-rescue", SERVER_IP)}],
    },
    "dhcp": {
        "title": "5. DHCP allocation",
        "description": "A Gilgit PC has no address. It asks the router for one (DHCP), gets it, and then uses it "
                       "to reach the server.",
        "steps": [{"dhcp": "pc-glt-rescue"}, {"ping": ("pc-glt-rescue", SERVER_IP)}],
    },
    "failover": {
        "title": "6. WAN failover",
        "description": "A message crosses the direct Islamabad–Muzaffarabad cable. Then we cut that cable. The "
                       "routers find a longer way round through Abbottabad, and the message still arrives.",
        "steps": [{"ping": ("pc-mzd-rescue", SERVER_IP)}, {"link": ("wan-isb-mzd", "down")},
                  {"ping": ("pc-mzd-rescue", SERVER_IP)}],
    },
    "no-route": {
        "title": "7. No available route",
        "description": "Both of Gilgit's cables are cut. Gilgit is cut off from the other cities, so its message "
                       "has nowhere to go.",
        "steps": [{"dhcp": "pc-glt-rescue"}, {"link": ("wan-abt-glt", "down")}, {"link": ("wan-mzd-glt", "down")},
                  {"ping": ("pc-glt-rescue", SERVER_IP)}],
    },
    "restore": {
        "title": "8. Link restoration",
        "description": "Both of Gilgit's cables are cut, then the main one is repaired. The routers learn the path "
                       "again and the message gets through.",
        "steps": [{"dhcp": "pc-glt-rescue"}, {"link": ("wan-abt-glt", "down")}, {"link": ("wan-mzd-glt", "down")},
                  {"link": ("wan-abt-glt", "up")}, {"ping": ("pc-glt-rescue", SERVER_IP)}],
    },
}


def _tables(topology: Topology) -> dict[str, dict[str, dict]]:
    net = Network(topology)
    return {rid: {str(r.prefix): {"next_hop": str(r.next_hop) if r.next_hop else None, "interface": r.interface_name,
                                  "metric": r.metric, "source": str(r.source)} for r in routes}
            for rid, routes in all_tables(net).items()}


def route_changes(before: Topology, after: Topology) -> list[dict]:
    """Per-router differences between two topologies' routing tables."""
    old, new = _tables(before), _tables(after)
    names = {d.id: d.name for d in after.devices}
    changes = []
    for rid in sorted(set(old) | set(new)):
        o, n = old.get(rid, {}), new.get(rid, {})
        for prefix in sorted(set(o) | set(n)):
            if o.get(prefix) != n.get(prefix):
                changes.append({"router_id": rid, "router": names.get(rid, rid), "prefix": prefix,
                                "old": o.get(prefix), "new": n.get(prefix)})
    return changes


def _set_link(doc: dict, link_id: str, status: str) -> None:
    for link in doc["links"]:
        if link["id"] == link_id:
            link["status"] = status
            return
    raise ValueError(f"Unknown link '{link_id}'.")


def run_scenario(scenario_id: str) -> dict:
    spec = SCENARIOS[scenario_id]
    doc = build_pakistan_topology()
    topology = Topology.model_validate(doc)
    results: list[dict] = []
    for step in spec["steps"]:
        if "ping" in step:
            src, dst = step["ping"]
            r = simulate_ping(topology, src, dst)
            results.append({"type": "ping", "title": f"{topology.device(src).name} sends a message to {dst}",
                            "ok": r.success, "summary": r.summary, "ping": asdict(r)})
        elif "link" in step:
            link_id, status = step["link"]
            _set_link(doc, link_id, status)
            new = Topology.model_validate(doc)
            changes = route_changes(topology, new)
            topology = new
            cable = LINK_NAMES.get(link_id, link_id)
            if status == "down":
                title, reaction = f"The {cable} cable breaks", "The routers notice and work out new paths."
            else:
                title, reaction = f"The {cable} cable is repaired", "The routers notice and update their paths."
            summary = f"{reaction} {len(changes)} route(s) changed." if changes else "No routes needed to change."
            results.append({"type": "link", "title": title, "ok": True, "summary": summary,
                            "route_changes": changes})
        elif "dhcp" in step:
            res = request_dhcp(topology, step["dhcp"])
            if res.topology:
                doc = res.topology
                topology = Topology.model_validate(doc)
            d = asdict(res)
            d.pop("topology")
            results.append({"type": "dhcp", "title": f"{topology.device(step['dhcp']).name} asks for an address (DHCP)",
                            "ok": res.success, "summary": res.summary, "dhcp": d})
        elif "set_ip" in step:
            dev_id, ip, gw = step["set_ip"]
            for d in doc["devices"]:
                if d["id"] == dev_id:
                    d["interfaces"][0]["ip"], d["gateway"] = ip, gw
            topology = Topology.model_validate(doc)
            results.append({"type": "config", "title": f"{topology.device(dev_id).name} is given a new address",
                            "ok": True,
                            "summary": f"New address {ip} with gateway {gw}. It is still plugged into the same "
                                       f"VLAN as before."})
    return {"id": scenario_id, "title": spec["title"], "description": spec["description"], "steps": results,
            "topology": doc}
