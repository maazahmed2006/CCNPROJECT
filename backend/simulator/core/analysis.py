"""Configuration analysis: IPv4 addressing, gateways and VLAN/port settings.

Unlike ``validate_topology`` (structural problems that block saving), these
findings describe configuration the simulator cannot use correctly. They are
returned to the editor so users can save drafts and fix them step by step.
"""

from __future__ import annotations

from dataclasses import dataclass, field
from enum import StrEnum
from ipaddress import IPv4Interface

from simulator.addressing.ipv4 import AddressError, SubnetInfo, parse_host, parse_interface_address, subnet_info
from simulator.core.topology import Device, DeviceType, Interface, PortMode, Topology


class Severity(StrEnum):
    ERROR = "error"
    WARNING = "warning"


@dataclass(frozen=True)
class ConfigIssue:
    severity: Severity
    code: str
    message: str
    device_id: str | None = None
    interface_id: str | None = None
    link_id: str | None = None


@dataclass
class TopologyAnalysis:
    issues: list[ConfigIssue] = field(default_factory=list)
    subnets: dict[str, SubnetInfo] = field(default_factory=dict)  # interface id -> subnet

    @property
    def error_count(self) -> int:
        return sum(1 for i in self.issues if i.severity == Severity.ERROR)


L3_TYPES = {DeviceType.ROUTER, DeviceType.PC, DeviceType.SERVER}
ENDPOINT_TYPES = {DeviceType.PC, DeviceType.SERVER}


def analyze_topology(topology: Topology) -> TopologyAnalysis:
    result = TopologyAnalysis()
    add = result.issues.append
    parsed: dict[str, tuple[Device, Interface, IPv4Interface]] = {}

    # 1. Per-interface addressing and port settings.
    for device in topology.devices:
        defined_vlans = {v.id for v in device.vlans}
        for iface in device.interfaces:
            label = f"{device.name} {iface.name}"
            if iface.ip:
                if device.type == DeviceType.SWITCH:
                    add(ConfigIssue(Severity.ERROR, "switch_port_has_ip",
                                    f"{label}: Layer 2 switch ports cannot have an IP address.", device.id, iface.id))
                else:
                    try:
                        addr = parse_interface_address(iface.ip)
                        parsed[iface.id] = (device, iface, addr)
                        result.subnets[iface.id] = subnet_info(addr)
                    except AddressError as exc:
                        add(ConfigIssue(Severity.ERROR, "invalid_ip", f"{label}: {exc}", device.id, iface.id))

            if device.type == DeviceType.SWITCH:
                if iface.mode == PortMode.ACCESS:
                    if iface.access_vlan is None:
                        add(ConfigIssue(Severity.ERROR, "access_vlan_missing",
                                        f"{label} is an access port but has no VLAN.", device.id, iface.id))
                    elif iface.access_vlan not in defined_vlans:
                        add(ConfigIssue(Severity.ERROR, "vlan_not_defined",
                                        f"{label} uses VLAN {iface.access_vlan}, which is not defined on {device.name}.",
                                        device.id, iface.id))
                elif iface.mode == PortMode.TRUNK:
                    missing = sorted(set(iface.allowed_vlans) - defined_vlans)
                    if missing:
                        add(ConfigIssue(Severity.ERROR, "vlan_not_defined",
                                        f"{label} trunk allows VLAN(s) {', '.join(map(str, missing))} "
                                        f"not defined on {device.name}.", device.id, iface.id))
            elif iface.mode or iface.access_vlan or iface.allowed_vlans:
                add(ConfigIssue(Severity.WARNING, "port_mode_ignored",
                                f"{label}: access/trunk settings only apply to switch ports and are ignored.",
                                device.id, iface.id))

        if device.type == DeviceType.SWITCH and len(defined_vlans) != len(device.vlans):
            add(ConfigIssue(Severity.ERROR, "duplicate_vlan", f"{device.name} defines the same VLAN ID twice.",
                            device.id))

    # 2. Duplicate addresses anywhere in the topology.
    by_ip: dict[str, list[tuple[Device, Interface]]] = {}
    for device, iface, addr in parsed.values():
        by_ip.setdefault(str(addr.ip), []).append((device, iface))
    for ip, owners in by_ip.items():
        if len(owners) > 1:
            names = ", ".join(f"{d.name} {i.name}" for d, i in owners)
            for d, i in owners:
                add(ConfigIssue(Severity.ERROR, "duplicate_ip", f"{ip} is assigned to more than one interface: {names}.",
                                d.id, i.id))

    # 3. Overlapping subnets on one device (a router cannot have two interfaces in the same network).
    for device in topology.devices:
        mine = [(i, a) for (d, i, a) in parsed.values() if d.id == device.id]
        for idx, (i1, a1) in enumerate(mine):
            for i2, a2 in mine[idx + 1:]:
                if a1.network.overlaps(a2.network):
                    add(ConfigIssue(Severity.ERROR, "overlapping_subnets",
                                    f"{device.name}: {i1.name} ({a1.network}) and {i2.name} ({a2.network}) overlap.",
                                    device.id, i2.id))

    # 4. Directly linked Layer 3 interfaces must share a subnet.
    for link in topology.links:
        pa, pb = parsed.get(link.a.interface_id), parsed.get(link.b.interface_id)
        if pa and pb and pa[2].network != pb[2].network:
            add(ConfigIssue(Severity.ERROR, "link_subnet_mismatch",
                            f"{pa[0].name} {pa[1].name} ({pa[2].network}) and {pb[0].name} {pb[1].name} "
                            f"({pb[2].network}) are directly linked but in different subnets.",
                            link_id=link.id))

    # 5. Switch-to-switch links: mode and VLAN agreement.
    devices = {d.id: d for d in topology.devices}
    ifaces = {i.id: i for d in topology.devices for i in d.interfaces}
    for link in topology.links:
        da, db = devices.get(link.a.device_id), devices.get(link.b.device_id)
        ia, ib = ifaces.get(link.a.interface_id), ifaces.get(link.b.interface_id)
        if not (da and db and ia and ib) or da.type != DeviceType.SWITCH or db.type != DeviceType.SWITCH:
            continue
        if ia.mode and ib.mode and ia.mode != ib.mode:
            add(ConfigIssue(Severity.ERROR, "port_mode_mismatch",
                            f"{da.name} {ia.name} is {ia.mode} but {db.name} {ib.name} is {ib.mode}.", link_id=link.id))
        elif ia.mode == PortMode.ACCESS and ib.mode == PortMode.ACCESS and ia.access_vlan != ib.access_vlan:
            add(ConfigIssue(Severity.WARNING, "access_vlan_mismatch",
                            f"{da.name} {ia.name} (VLAN {ia.access_vlan}) and {db.name} {ib.name} "
                            f"(VLAN {ib.access_vlan}) join two different VLANs.", link_id=link.id))

    # 6. Endpoint addressing and default gateway.
    for device in topology.devices:
        if device.type not in ENDPOINT_TYPES:
            continue
        own = [a for (d, _i, a) in parsed.values() if d.id == device.id]
        if not own and not any(i.ip for i in device.interfaces):
            add(ConfigIssue(Severity.WARNING, "endpoint_no_ip", f"{device.name} has no IP address.", device.id))
        if not device.gateway:
            if own:
                add(ConfigIssue(Severity.WARNING, "no_default_gateway",
                                f"{device.name} has no default gateway; it can only reach its own subnet.", device.id))
            continue
        try:
            gw = parse_host(device.gateway)
        except AddressError as exc:
            add(ConfigIssue(Severity.ERROR, "invalid_gateway", f"{device.name}: {exc}", device.id))
            continue
        if own and not any(gw in a.network for a in own):
            nets = ", ".join(str(a.network) for a in own)
            add(ConfigIssue(Severity.ERROR, "gateway_not_in_subnet",
                            f"{device.name}: gateway {gw} is not in its subnet ({nets}).", device.id))
        elif any(gw == a.ip for a in own):
            add(ConfigIssue(Severity.ERROR, "gateway_is_self", f"{device.name}: gateway {gw} is its own address.",
                            device.id))
        elif own and not any(str(gw) == str(a.ip) for (d, _i, a) in parsed.values() if d.type == DeviceType.ROUTER):
            add(ConfigIssue(Severity.WARNING, "gateway_not_router",
                            f"{device.name}: no router interface has the gateway address {gw}.", device.id))

    return result
