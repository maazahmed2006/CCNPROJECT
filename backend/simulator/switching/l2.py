"""Educational Layer 2 model: finding the host that owns an IP on the local segment.

Modelled:
- Access ports belong to one VLAN (ports with no mode behave as access VLAN 1).
- Trunk ports carry tagged frames for allowed VLANs (empty list = all VLANs
  defined on the switch). Untagged frames on a trunk use native VLAN 1.
- A switch only forwards a VLAN it has defined, and only out of ports that
  carry that VLAN. Different VLANs never meet at Layer 2.
- Links must be up and devices online.

Simplified: the search is a breadth-first walk of the switch graph that
stands in for ARP + flooding. There is no MAC learning table and no STP;
the first (shortest) path found is used.
"""

from __future__ import annotations

from collections import deque
from dataclasses import dataclass, field
from ipaddress import IPv4Address

from simulator.core.network import L3_TYPES, Network, Port
from simulator.core.topology import DeviceStatus, DeviceType, Interface, Link, PortMode

NATIVE_VLAN = 1


@dataclass(frozen=True)
class L2Hop:
    switch: Port  # ingress port on the switch
    egress_interface: str
    vlan: int
    link_in: str  # link the frame arrived on


@dataclass(frozen=True)
class L2Success:
    target: Port
    hops: list[L2Hop]
    final_link: str  # link into the target interface


@dataclass(frozen=True)
class L2Failure:
    reason: str
    explanation: str
    blocked_at: str | None = None  # device id
    notes: list[str] = field(default_factory=list)


def _access_vlan(i: Interface) -> int:
    return i.access_vlan if i.access_vlan is not None else NATIVE_VLAN


def _carries(switch_vlans: set[int], i: Interface, vlan: int) -> tuple[bool, int | None]:
    """Whether port ``i`` carries ``vlan``; second value is the tag on the wire (None = untagged)."""
    if i.mode == PortMode.TRUNK:
        allowed = set(i.allowed_vlans) or switch_vlans
        return vlan in allowed, vlan
    return _access_vlan(i) == vlan, None


def resolve_l2(net: Network, start: Port, target_ip: IPv4Address) -> L2Success | L2Failure:
    iface_id = start.interface.id
    link = net.link_of.get(iface_id)
    if link is None:
        return L2Failure("interface_down", f"{start.label} has no cable plugged in.", start.device.id)
    if not net.is_operational(iface_id):
        return L2Failure("link_down",
                         f"The cable from {start.label} is down, or the device at the other end is switched off.",
                         start.device.id)

    first = net.peer(iface_id)
    assert first is not None
    queue: deque[tuple[Port, Link, int | None, list[L2Hop]]] = deque([(first[0], first[1], None, [])])
    visited: set[tuple[str, int]] = set()
    notes: list[str] = []
    seen_vlan_on_switch: dict[str, set[int]] = {}

    while queue:
        port, link_in, tag, path = queue.popleft()
        device = port.device
        if device.status != DeviceStatus.ONLINE:
            continue

        if device.type in L3_TYPES:
            addr = net.addresses.get(port.interface.id)
            if addr is not None and addr.ip == target_ip and tag is None:
                return L2Success(port, path, link_in.id)
            continue

        if device.type != DeviceType.SWITCH:
            continue
        defined = {v.id for v in device.vlans}
        ingress = port.interface
        if ingress.mode == PortMode.TRUNK:
            vlan = tag if tag is not None else NATIVE_VLAN
            ok, _ = _carries(defined, ingress, vlan)
            if not ok:
                notes.append(f"{port.label} is a trunk port that doesn't carry VLAN {vlan}, so it blocks the message.")
                continue
        else:
            vlan = _access_vlan(ingress)
            if tag is not None and tag != vlan:
                notes.append(f"{port.label} belongs to VLAN {vlan}, but the message belongs to VLAN {tag}, "
                             f"so it is blocked.")
                continue
        if vlan not in defined:
            notes.append(f"{device.name} doesn't have VLAN {vlan} set up, so it blocks the message.")
            continue
        if (device.id, vlan) in visited:
            continue
        visited.add((device.id, vlan))
        seen_vlan_on_switch.setdefault(device.id, set()).add(vlan)

        for egress in device.interfaces:
            if egress.id == ingress.id or not net.is_operational(egress.id):
                continue
            ok, out_tag = _carries(defined, egress, vlan)
            if not ok:
                continue
            nxt = net.peer(egress.id)
            if nxt is None:
                continue
            hop = L2Hop(port, egress.name, vlan, link_in.id)
            queue.append((nxt[0], nxt[1], out_tag, [*path, hop]))

    owner = net.owner_of(target_ip)
    if owner is None:
        return L2Failure("destination_unreachable",
                         f"No device has the address {target_ip}, so nobody answers.",
                         start.device.id, notes)
    owner_port = owner[0]
    if owner_port.device.status != DeviceStatus.ONLINE:
        return L2Failure("destination_unreachable",
                         f"{owner_port.device.name} has the address {target_ip}, but it is switched off.",
                         start.device.id, notes)
    owner_peer = net.peer(owner_port.interface.id)
    owner_switch = owner_peer[0].device.id if owner_peer else None
    reached_vlans = seen_vlan_on_switch.get(owner_switch or "", set())
    if reached_vlans or any("VLAN" in n for n in notes):
        owner_vlan = _access_vlan(owner_peer[0].interface) if owner_peer else None
        return L2Failure(
            "vlan_isolation",
            f"{owner_port.label} ({target_ip}) is in a different VLAN"
            + (f" (VLAN {owner_vlan})" if owner_vlan else "")
            + f" from {start.label}. A VLAN is a private group of devices, and messages can't jump between "
              f"groups. A router is needed to connect them.",
            start.device.id, notes)
    return L2Failure("destination_unreachable",
                     f"There is no working path from {start.label} to {owner_port.label} ({target_ip}). "
                     f"Check the cables and VLAN settings.",
                     start.device.id, notes)
