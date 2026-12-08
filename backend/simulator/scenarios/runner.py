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

SCENARIOS: dict[str, dict[str, Any]] = {
    "inter-city": {
        "title": "1. Inter-city communication",
        "description": "Muzaffarabad Rescue PC reaches the Islamabad emergency server over the WAN.",
        "steps": [{"ping": ("pc-mzd-rescue", SERVER_IP)}],
    },
    "vlan-isolation": {
        "title": "2. VLAN isolation",
        "description": "The Muzaffarabad Rescue PC is readdressed into the Police subnet but stays in VLAN 20. "
                       "It now treats Police as local, and Layer 2 cannot cross VLANs.",
        "steps": [{"set_ip": ("pc-mzd-rescue", "10.20.10.50/24", "10.20.10.1")},
                  {"ping": ("pc-mzd-rescue", "10.20.10.10")}],
    },
    "inter-vlan": {
        "title": "3. Authorized inter-VLAN routing",
        "description": "Police (VLAN 10) and Rescue (VLAN 20) in Muzaffarabad talk through their gateway R-MZD.",
        "steps": [{"ping": ("pc-mzd-police", "10.20.20.10")}],
    },
    "acl-denied": {
        "title": "4. Unauthorized access (ACL)",
        "description": "Police PCs are not on the SERVER-ACCESS list applied at R-ISB, so the server is blocked.",
        "steps": [{"ping": ("pc-mzd-police", SERVER_IP)}, {"ping": ("pc-mzd-rescue", SERVER_IP)}],
    },
    "dhcp": {
        "title": "5. DHCP allocation",
        "description": "The Gilgit Rescue PC has no address. It runs DORA against R-GLT's pool, then pings the server.",
        "steps": [{"dhcp": "pc-glt-rescue"}, {"ping": ("pc-glt-rescue", SERVER_IP)}],
    },
    "failover": {
        "title": "6. WAN failover",
        "description": "Ping over the primary ISB–MZD link, fail it, watch routes recalculate, ping again.",
        "steps": [{"ping": ("pc-mzd-rescue", SERVER_IP)}, {"link": ("wan-isb-mzd", "down")},
                  {"ping": ("pc-mzd-rescue", SERVER_IP)}],
    },
    "no-route": {
        "title": "7. No available route",
        "description": "Both Gilgit WAN links fail, isolating the site.",
        "steps": [{"dhcp": "pc-glt-rescue"}, {"link": ("wan-abt-glt", "down")}, {"link": ("wan-mzd-glt", "down")},
                  {"ping": ("pc-glt-rescue", SERVER_IP)}],
    },
    "restore": {
        "title": "8. Link restoration",
        "description": "Gilgit is isolated, then its primary link is restored and routes come back.",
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
            results.append({"type": "ping", "title": f"Ping {topology.device(src).name} → {dst}",
                            "ok": r.success, "summary": r.summary, "ping": asdict(r)})
        elif "link" in step:
            link_id, status = step["link"]
            _set_link(doc, link_id, status)
            new = Topology.model_validate(doc)
            changes = route_changes(topology, new)
            topology = new
            results.append({"type": "link", "title": f"Link {link_id} {status}", "ok": True,
                            "summary": f"{len(changes)} route(s) recalculated.", "route_changes": changes})
        elif "dhcp" in step:
            res = request_dhcp(topology, step["dhcp"])
            if res.topology:
                doc = res.topology
                topology = Topology.model_validate(doc)
            d = asdict(res)
            d.pop("topology")
            results.append({"type": "dhcp", "title": f"DHCP for {topology.device(step['dhcp']).name}",
                            "ok": res.success, "summary": res.summary, "dhcp": d})
        elif "set_ip" in step:
            dev_id, ip, gw = step["set_ip"]
            for d in doc["devices"]:
                if d["id"] == dev_id:
                    d["interfaces"][0]["ip"], d["gateway"] = ip, gw
            topology = Topology.model_validate(doc)
            results.append({"type": "config", "title": f"Set {topology.device(dev_id).name} to {ip}", "ok": True,
                            "summary": f"IP {ip}, gateway {gw}."})
    return {"id": scenario_id, "title": spec["title"], "description": spec["description"], "steps": results,
            "topology": doc}
