"""Read-only indexes over a Topology used by the simulation engine."""

from __future__ import annotations

from dataclasses import dataclass
from ipaddress import IPv4Address, IPv4Interface

from simulator.addressing.ipv4 import AddressError, parse_interface_address
from simulator.core.topology import Device, DeviceStatus, DeviceType, Interface, Link, LinkStatus, Topology

L3_TYPES = frozenset({DeviceType.ROUTER, DeviceType.PC, DeviceType.SERVER})


@dataclass(frozen=True)
class Port:
    device: Device
    interface: Interface

    @property
    def label(self) -> str:
        return f"{self.device.name} {self.interface.name}"


class Network:
    def __init__(self, topology: Topology) -> None:
        self.topology = topology
        self.cache: dict = {}
        self.devices: dict[str, Device] = {d.id: d for d in topology.devices}
        self.ports: dict[str, Port] = {i.id: Port(d, i) for d in topology.devices for i in d.interfaces}
        self.link_of: dict[str, Link] = {}
        for link in topology.links:
            self.link_of[link.a.interface_id] = link
            self.link_of[link.b.interface_id] = link
        self.addresses: dict[str, IPv4Interface] = {}
        for d in topology.devices:
            if d.type not in L3_TYPES:
                continue
            for i in d.interfaces:
                if i.ip:
                    try:
                        self.addresses[i.id] = parse_interface_address(i.ip)
                    except AddressError:
                        pass

    def peer(self, interface_id: str) -> tuple[Port, Link] | None:
        link = self.link_of.get(interface_id)
        if link is None:
            return None
        other = link.b if link.a.interface_id == interface_id else link.a
        port = self.ports.get(other.interface_id)
        return (port, link) if port else None

    def is_operational(self, interface_id: str) -> bool:
        """An interface is up when its link is up and both ends' devices are online."""
        link = self.link_of.get(interface_id)
        if link is None or link.status != LinkStatus.UP:
            return False
        a, b = self.devices.get(link.a.device_id), self.devices.get(link.b.device_id)
        return bool(a and b and a.status == DeviceStatus.ONLINE and b.status == DeviceStatus.ONLINE)

    def l3_ports(self, device_id: str) -> list[tuple[Port, IPv4Interface]]:
        device = self.devices[device_id]
        return [(self.ports[i.id], self.addresses[i.id]) for i in device.interfaces if i.id in self.addresses]

    def owner_of(self, ip: IPv4Address) -> tuple[Port, IPv4Interface] | None:
        for iface_id, addr in self.addresses.items():
            if addr.ip == ip:
                return self.ports[iface_id], addr
        return None
