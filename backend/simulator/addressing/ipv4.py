"""IPv4 helpers built on the standard ``ipaddress`` module."""

from __future__ import annotations

import ipaddress
from dataclasses import dataclass
from ipaddress import IPv4Address, IPv4Interface, IPv4Network


class AddressError(ValueError):
    """Raised with a human-readable explanation of why an address is invalid."""


def parse_interface_address(text: str) -> IPv4Interface:
    """Parses "10.20.20.1/24" or "10.20.20.1 255.255.255.0" into an interface address.

    Rejects network and broadcast addresses for prefixes shorter than /31,
    because they cannot be assigned to a host.
    """
    value = text.strip()
    if " " in value:
        address, mask = value.split(None, 1)
        value = f"{address}/{mask.strip()}"
    if "/" not in value:
        raise AddressError(f"'{text}' has no prefix length or mask (use e.g. 10.20.20.1/24).")
    try:
        iface = IPv4Interface(value)
    except (ipaddress.AddressValueError, ipaddress.NetmaskValueError, ValueError) as exc:
        raise AddressError(f"'{text}' is not a valid IPv4 address with mask: {exc}") from None

    net = iface.network
    if net.prefixlen < 31:
        if iface.ip == net.network_address:
            raise AddressError(f"{iface.ip} is the network address of {net}; it cannot be assigned to an interface.")
        if iface.ip == net.broadcast_address:
            raise AddressError(f"{iface.ip} is the broadcast address of {net}; it cannot be assigned to an interface.")
    if net.prefixlen == 32:
        raise AddressError(f"'{text}' uses a /32 mask, which leaves no other host on the subnet.")
    return iface


def parse_host(text: str) -> IPv4Address:
    try:
        return IPv4Address(text.strip())
    except ipaddress.AddressValueError:
        raise AddressError(f"'{text}' is not a valid IPv4 address.") from None


@dataclass(frozen=True)
class SubnetInfo:
    address: str
    network: str
    netmask: str
    prefix: int
    broadcast: str
    first_host: str
    last_host: str
    usable_hosts: int


def subnet_info(iface: IPv4Interface) -> SubnetInfo:
    net: IPv4Network = iface.network
    if net.prefixlen >= 31:
        first, last, usable = net.network_address, net.broadcast_address, net.num_addresses
    else:
        first, last, usable = net.network_address + 1, net.broadcast_address - 1, net.num_addresses - 2
    return SubnetInfo(
        address=str(iface.ip),
        network=str(net),
        netmask=str(net.netmask),
        prefix=net.prefixlen,
        broadcast=str(net.broadcast_address),
        first_host=str(first),
        last_host=str(last),
        usable_hosts=usable,
    )
