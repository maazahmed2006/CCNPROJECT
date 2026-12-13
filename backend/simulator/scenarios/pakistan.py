"""Seeded four-site PakNet topology (fictional; all data is simulated).

WAN (point-to-point /30s from 10.255.0.0/24, costs chosen so primary and
backup paths differ):

    ISB --10-- MZD      10.255.0.0/30
    ISB --10-- ABT      10.255.0.4/30
    MZD --15-- ABT      10.255.0.8/30   (Muzaffarabad backup path)
    ABT --10-- GLT      10.255.0.12/30  (Gilgit primary)
    MZD --30-- GLT      10.255.0.16/30  (Gilgit backup)

Each site router has one LAN interface per VLAN it serves (gateway .1),
connected to an access port in that VLAN on the site switch.
"""

from __future__ import annotations

from simulator.core.topology import Topology

SITE_OCTET = {"Islamabad": 10, "Muzaffarabad": 20, "Abbottabad": 30, "Gilgit": 40}
SITE_CODE = {"Islamabad": "ISB", "Muzaffarabad": "MZD", "Abbottabad": "ABT", "Gilgit": "GLT"}
VLAN_NAMES = {10: "Police", 20: "Rescue", 30: "Medical", 40: "Administration", 50: "Servers"}

# site -> (router x, y, direction of LAN: +1 = switch and hosts below the router).
# Gilgit sits top-centre, Muzaffarabad and Abbottabad left/right, Islamabad bottom-centre.
ORIGINS = {"Gilgit": (520, -420, 1), "Muzaffarabad": (-200, 40, 1), "Abbottabad": (1240, 40, 1),
           "Islamabad": (520, 380, 1)}

# site -> list of (vlan, endpoint name suffix, host octet or None for DHCP client)
LANS = {
    "Islamabad": [(10, "Police", 10), (40, "Admin", 10), (50, "Server", 10)],
    "Muzaffarabad": [(10, "Police", 10), (20, "Rescue", 10)],
    "Abbottabad": [(20, "Rescue", 10), (30, "Medical", 10)],
    "Gilgit": [(20, "Rescue", None), (10, "Police", 10)],
}

WAN = [  # (id, site a, site b, third octet base, cost)
    ("wan-isb-mzd", "Islamabad", "Muzaffarabad", 0, 10),
    ("wan-isb-abt", "Islamabad", "Abbottabad", 4, 10),
    ("wan-mzd-abt", "Muzaffarabad", "Abbottabad", 8, 15),
    ("wan-abt-glt", "Abbottabad", "Gilgit", 12, 10),
    ("wan-mzd-glt", "Muzaffarabad", "Gilgit", 16, 30),
]

SERVER_IP = "10.10.50.10"


def _ip(site: str, vlan: int, host: int) -> str:
    return f"10.{SITE_OCTET[site]}.{vlan}.{host}"


def build_pakistan_topology() -> dict:
    devices: dict[str, dict] = {}
    links: list[dict] = []
    layout: dict[str, dict] = {}

    for site, code in SITE_CODE.items():
        ox, oy, d = ORIGINS[site]
        r_id, sw_id = f"r-{code.lower()}", f"sw-{code.lower()}"
        router = {"id": r_id, "name": f"R-{code}", "type": "router", "site": site, "interfaces": [], "acls": [],
                  "dhcp_pools": []}
        switch = {"id": sw_id, "name": f"SW-{code}", "type": "switch", "site": site, "interfaces": [],
                  "vlans": [{"id": v, "name": VLAN_NAMES[v]} for v, _n, _h in LANS[site]]}
        devices[r_id], devices[sw_id] = router, switch
        layout[r_id] = {"x": ox, "y": oy}
        layout[sw_id] = {"x": ox, "y": oy + d * 150}

        for idx, (vlan, label, host) in enumerate(LANS[site]):
            r_if = f"{r_id}-lan{vlan}"
            router["interfaces"].append({"id": r_if, "name": f"Gi0/{idx + 2}", "ip": f"{_ip(site, vlan, 1)}/24"})
            up_port = f"{sw_id}-up{vlan}"
            pc_port = f"{sw_id}-fa{idx + 1}"
            switch["interfaces"] += [
                {"id": up_port, "name": f"Gi0/{idx + 1}", "mode": "access", "access_vlan": vlan},
                {"id": pc_port, "name": f"Fa0/{idx + 1}", "mode": "access", "access_vlan": vlan},
            ]
            links.append({"id": f"lan-{code.lower()}-{vlan}-up", "a": {"device_id": r_id, "interface_id": r_if},
                          "b": {"device_id": sw_id, "interface_id": up_port}, "cost": 1})

            is_server = vlan == 50
            h_id = f"{'srv' if is_server else 'pc'}-{code.lower()}-{label.lower()}"
            h_if = f"{h_id}-eth0"
            host_dev = {"id": h_id, "name": f"{'SRV' if is_server else 'PC'}-{code}-{label}",
                        "type": "server" if is_server else "pc", "site": site,
                        "interfaces": [{"id": h_if, "name": "eth0",
                                        "ip": f"{_ip(site, vlan, host)}/24" if host else None}],
                        "gateway": _ip(site, vlan, 1) if host else None}
            if is_server:
                host_dev["name"] = "SRV-ISB-Emergency"
            devices[h_id] = host_dev
            layout[h_id] = {"x": ox + (idx - (len(LANS[site]) - 1) / 2) * 220, "y": oy + d * 290}
            links.append({"id": f"lan-{code.lower()}-{vlan}-host", "a": {"device_id": sw_id, "interface_id": pc_port},
                          "b": {"device_id": h_id, "interface_id": h_if}, "cost": 1})

    wan_index: dict[str, int] = {}
    for link_id, a, b, base, cost in WAN:
        ends = []
        for offset, site in ((1, a), (2, b)):
            r_id = f"r-{SITE_CODE[site].lower()}"
            n = wan_index.get(r_id, 0)
            wan_index[r_id] = n + 1
            if_id = f"{r_id}-{link_id}"
            devices[r_id]["interfaces"].insert(n, {"id": if_id, "name": f"Se0/{n}",
                                                   "ip": f"10.255.0.{base + offset}/30"})
            ends.append({"device_id": r_id, "interface_id": if_id})
        links.append({"id": link_id, "a": ends[0], "b": ends[1], "cost": cost})

    # Central server access policy, applied outbound on Islamabad's server-VLAN interface.
    devices["r-isb"]["acls"].append({"name": "SERVER-ACCESS", "rules": [
        {"action": "permit", "source": "10.10.40.0/24", "destination": "any", "description": "ISB administration"},
        {"action": "permit", "source": "10.20.20.0/24", "destination": "any", "description": "Muzaffarabad rescue"},
        {"action": "permit", "source": "10.30.20.0/24", "destination": "any", "description": "Abbottabad rescue"},
        {"action": "permit", "source": "10.30.30.0/24", "destination": "any", "description": "Abbottabad medical"},
        {"action": "permit", "source": "10.40.20.0/24", "destination": "any", "description": "Gilgit rescue"},
        {"action": "deny", "source": "any", "destination": "any", "description": "everyone else"},
    ]})
    for iface in devices["r-isb"]["interfaces"]:
        if iface["id"] == "r-isb-lan50":
            iface["acl_out"] = "SERVER-ACCESS"

    devices["r-glt"]["dhcp_pools"].append({"name": "GLT-RESCUE", "network": "10.40.20.0/24",
                                           "gateway": "10.40.20.1", "dns": SERVER_IP,
                                           "excluded": ["10.40.20.1-10.40.20.99"], "leases": []})

    raw = {"version": 2, "devices": list(devices.values()), "links": links, "layout": layout}
    # Validate and fill in defaults (device status, link status) so every client sees a complete document.
    return Topology.model_validate(raw).model_dump(mode="json")
