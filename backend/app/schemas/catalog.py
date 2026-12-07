from __future__ import annotations

from pydantic import BaseModel

from simulator.core import DeviceType


class DeviceTemplateRead(BaseModel):
    type: DeviceType
    label: str
    description: str
    name_prefix: str
    interface_names: list[str]


class HealthRead(BaseModel):
    status: str
    version: str
    database: str
