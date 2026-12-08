"""Topology domain models.

Phase 1 scope: devices, interfaces, links and canvas layout. IP addressing,
VLANs, routing and ACL fields are added in later phases.

Canvas positions are stored in ``Topology.layout`` rather than on devices so the
network configuration stays independent of how it is drawn.
"""

from __future__ import annotations

from enum import StrEnum
from typing import Annotated

from pydantic import BaseModel, ConfigDict, Field, StringConstraints

EntityId = Annotated[
    str,
    StringConstraints(min_length=1, max_length=64, pattern=r"^[A-Za-z0-9_.:\-]+$"),
]
Name = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=64)]

# Version 2 adds addressing, VLAN and link-cost fields. Version 1 documents
# are still valid because every new field has a default.
TOPOLOGY_SCHEMA_VERSION = 2


class DeviceType(StrEnum):
    ROUTER = "router"
    SWITCH = "switch"
    PC = "pc"
    SERVER = "server"


class DeviceStatus(StrEnum):
    ONLINE = "online"
    OFFLINE = "offline"


class LinkStatus(StrEnum):
    UP = "up"
    DOWN = "down"


class _Model(BaseModel):
    model_config = ConfigDict(extra="forbid")


VlanId = Annotated[int, Field(ge=1, le=4094)]
# Addresses are kept as text so half-finished configurations can be saved;
# the analyzer reports invalid values instead of rejecting the document.
AddressText = Annotated[str, StringConstraints(strip_whitespace=True, max_length=43)]


class PortMode(StrEnum):
    ACCESS = "access"
    TRUNK = "trunk"


class Interface(_Model):
    id: EntityId
    name: Name
    # Layer 3 address in CIDR form, e.g. "10.20.20.1/24" (routers, PCs, servers).
    ip: AddressText | None = None
    # Switch ports only.
    mode: PortMode | None = None
    access_vlan: VlanId | None = None
    # Trunk ports: empty list means "all VLANs defined on the switch".
    allowed_vlans: list[VlanId] = Field(default_factory=list, max_length=4094)
    # Router interfaces: names of ACLs applied inbound / outbound.
    acl_in: Annotated[str, StringConstraints(max_length=32)] | None = None
    acl_out: Annotated[str, StringConstraints(max_length=32)] | None = None


class AclAction(StrEnum):
    PERMIT = "permit"
    DENY = "deny"


class AclProtocol(StrEnum):
    IP = "ip"
    ICMP = "icmp"


class AclRule(_Model):
    action: AclAction
    protocol: AclProtocol = AclProtocol.IP
    # "any", a host address ("10.20.20.10") or a CIDR prefix ("10.20.20.0/24").
    source: AddressText = "any"
    destination: AddressText = "any"
    description: Annotated[str, StringConstraints(max_length=80)] = ""


class Acl(_Model):
    name: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=32)]
    rules: list[AclRule] = Field(default_factory=list, max_length=200)


class DhcpLease(_Model):
    device_id: EntityId
    interface_id: EntityId
    ip: AddressText


class DhcpPool(_Model):
    name: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=32)]
    network: AddressText  # e.g. "10.20.20.0/24"
    gateway: AddressText | None = None
    dns: AddressText | None = None
    excluded: list[AddressText] = Field(default_factory=list, max_length=256)
    leases: list[DhcpLease] = Field(default_factory=list, max_length=1024)


class Vlan(_Model):
    id: VlanId
    name: Annotated[str, StringConstraints(strip_whitespace=True, max_length=32)] = ""


class Device(_Model):
    id: EntityId
    name: Name
    type: DeviceType
    site: Annotated[str, StringConstraints(strip_whitespace=True, max_length=64)] | None = None
    status: DeviceStatus = DeviceStatus.ONLINE
    interfaces: list[Interface] = Field(default_factory=list, max_length=64)
    # PCs and servers.
    gateway: AddressText | None = None
    # Switches.
    vlans: list[Vlan] = Field(default_factory=list, max_length=4094)
    # Routers: take part in the link-state routing domain.
    routing_enabled: bool = True
    acls: list[Acl] = Field(default_factory=list, max_length=50)
    # Routers and servers.
    dhcp_pools: list[DhcpPool] = Field(default_factory=list, max_length=50)


class LinkEndpoint(_Model):
    device_id: EntityId
    interface_id: EntityId


class Link(_Model):
    id: EntityId
    a: LinkEndpoint
    b: LinkEndpoint
    status: LinkStatus = LinkStatus.UP
    # Routing cost used by the link-state model (Phase 5).
    cost: Annotated[int, Field(ge=1, le=65535)] = 10


class Position(_Model):
    x: float
    y: float


class Topology(_Model):
    version: Annotated[int, Field(ge=1, le=TOPOLOGY_SCHEMA_VERSION)] = TOPOLOGY_SCHEMA_VERSION
    devices: list[Device] = Field(default_factory=list, max_length=500)
    links: list[Link] = Field(default_factory=list, max_length=2000)
    layout: dict[EntityId, Position] = Field(default_factory=dict)

    def device(self, device_id: str) -> Device | None:
        return next((d for d in self.devices if d.id == device_id), None)
