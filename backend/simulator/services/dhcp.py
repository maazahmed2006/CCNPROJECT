"""Simplified DHCP (DORA) model.

Modelled: pools with network, excluded addresses, gateway and DNS options;
lowest free address allocation; existing lease reuse; pool exhaustion; the
four DORA messages as a trace. The server must be on the client's broadcast
domain: it is a router or server whose interface is in the pool's network
and reachable from the client at Layer 2 (same VLAN).

Not modelled: DHCP relay, lease timers/renewal, real broadcast frames
(reachability uses the same L2 search as unicast), DHCP options beyond
gateway and DNS.
"""

from __future__ import annotations

from dataclasses import dataclass, field
from ipaddress import IPv4Address, ip_network

from simulator.core.network import Network
from simulator.core.topology import DeviceType, DhcpLease, Topology
from simulator.switching.l2 import L2Success, resolve_l2


@dataclass
class DhcpStep:
    message: str  # DISCOVER | OFFER | REQUEST | ACK | NAK
    sender: str
    receiver: str
    explanation: str


@dataclass
class DhcpResult:
    success: bool
    summary: str
    steps: list[DhcpStep] = field(default_factory=list)
    server_id: str | None = None
    pool: str | None = None
    ip: str | None = None
    prefix: int | None = None
    gateway: str | None = None
    dns: str | None = None
    topology: dict | None = None  # updated topology document when successful


def request_dhcp(topology: Topology, client_id: str, interface_id: str | None = None) -> DhcpResult:
    net = Network(topology)
    client = net.devices.get(client_id)
    if client is None or client.type not in (DeviceType.PC, DeviceType.SERVER):
        return DhcpResult(False, "Only PCs and servers can request an address by DHCP.")
    iface = next((i for i in client.interfaces if i.id == interface_id), None) if interface_id else (
        client.interfaces[0] if client.interfaces else None)
    if iface is None:
        return DhcpResult(False, f"{client.name} has no such interface.")
    port = net.ports[iface.id]
    steps = [DhcpStep("DISCOVER", client.name, "everyone",
                      f"{client.name} has no address yet. It shouts to everyone on its network: "
                      f"\"Is there a DHCP server? I need an address.\"")]

    for device in topology.devices:
        if device.id == client.id or device.type not in (DeviceType.ROUTER, DeviceType.SERVER):
            continue
        for pool in device.dhcp_pools:
            try:
                network = ip_network(pool.network, strict=False)
            except ValueError:
                continue
            server_port = next((p for p, a in net.l3_ports(device.id) if a.ip in network), None)
            if server_port is None:
                continue
            server_ip = net.addresses[server_port.interface.id].ip
            if not isinstance(resolve_l2(net, port, server_ip), L2Success):
                continue  # not on the client's broadcast domain

            excluded: set[IPv4Address] = set()
            for item in pool.excluded:
                try:
                    if "-" in item:
                        lo, hi = (IPv4Address(x.strip()) for x in item.split("-"))
                        excluded.update(IPv4Address(n) for n in range(int(lo), int(hi) + 1))
                    else:
                        excluded.add(IPv4Address(item.strip()))
                except ValueError:
                    continue
            in_use = {a.ip for a in net.addresses.values()} | excluded
            existing = next((l for l in pool.leases if l.device_id == client.id and l.interface_id == iface.id), None)
            if existing:
                offer = IPv4Address(existing.ip)
            else:
                leased = {IPv4Address(l.ip) for l in pool.leases}
                offer = next((h for h in network.hosts() if h not in in_use and h not in leased), None)
            if offer is None:
                steps.append(DhcpStep("NAK", device.name, client.name,
                                      f"{device.name} has no free addresses left in its list '{pool.name}', "
                                      f"so {client.name} gets nothing."))
                return DhcpResult(False, "The server ran out of free addresses.", steps, device.id, pool.name)

            extras = ([f"the gateway {pool.gateway}"] if pool.gateway else []) + (
                [f"the DNS server {pool.dns}"] if pool.dns else [])
            steps += [
                DhcpStep("OFFER", device.name, client.name,
                         f"{device.name} answers: \"You can use {offer}.\""
                         + (f" It also tells {client.name} about {' and '.join(extras)}." if extras else "")),
                DhcpStep("REQUEST", client.name, "everyone",
                         f"{client.name} replies: \"Yes please, I'll take {offer}.\""),
                DhcpStep("ACK", device.name, client.name,
                         f"{device.name} confirms. {client.name} can now use {offer} for a while."),
            ]
            doc = topology.model_dump(mode="json")
            for d in doc["devices"]:
                if d["id"] == client.id:
                    d["gateway"] = pool.gateway or d.get("gateway")
                    for i in d["interfaces"]:
                        if i["id"] == iface.id:
                            i["ip"] = f"{offer}/{network.prefixlen}"
                if d["id"] == device.id:
                    for p in d["dhcp_pools"]:
                        if p["name"] == pool.name:
                            p["leases"] = [l for l in p["leases"]
                                           if not (l["device_id"] == client.id and l["interface_id"] == iface.id)]
                            p["leases"].append(DhcpLease(device_id=client.id, interface_id=iface.id,
                                                         ip=str(offer)).model_dump())
            return DhcpResult(True, f"{client.name} got the address {offer}/{network.prefixlen} from {device.name}.",
                              steps,
                              device.id, pool.name, str(offer), network.prefixlen, pool.gateway, pool.dns, doc)

    steps.append(DhcpStep("DISCOVER", client.name, "everyone",
                          "Nobody answered. No DHCP server can be reached from this PC's group of devices (VLAN)."))
    return DhcpResult(False, "No DHCP server answered.", steps)
