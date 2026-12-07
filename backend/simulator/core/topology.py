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

TOPOLOGY_SCHEMA_VERSION = 1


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


class Interface(_Model):
    id: EntityId
    name: Name


class Device(_Model):
    id: EntityId
    name: Name
    type: DeviceType
    site: Annotated[str, StringConstraints(strip_whitespace=True, max_length=64)] | None = None
    status: DeviceStatus = DeviceStatus.ONLINE
    interfaces: list[Interface] = Field(default_factory=list, max_length=64)


class LinkEndpoint(_Model):
    device_id: EntityId
    interface_id: EntityId


class Link(_Model):
    id: EntityId
    a: LinkEndpoint
    b: LinkEndpoint
    status: LinkStatus = LinkStatus.UP


class Position(_Model):
    x: float
    y: float


class Topology(_Model):
    version: int = TOPOLOGY_SCHEMA_VERSION
    devices: list[Device] = Field(default_factory=list, max_length=500)
    links: list[Link] = Field(default_factory=list, max_length=2000)
    layout: dict[EntityId, Position] = Field(default_factory=dict)

    def device(self, device_id: str) -> Device | None:
        return next((d for d in self.devices if d.id == device_id), None)
