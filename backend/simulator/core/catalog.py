"""Device catalog: the default interface set for each device type.

The frontend asks the backend for this catalog instead of hard-coding it, so a
newly placed device always matches what the simulator expects.
"""

from __future__ import annotations

from dataclasses import dataclass

from simulator.core.topology import DeviceType


@dataclass(frozen=True)
class DeviceTemplate:
    type: DeviceType
    label: str
    description: str
    name_prefix: str
    interface_names: tuple[str, ...]


def _range(prefix: str, start: int, end: int) -> tuple[str, ...]:
    return tuple(f"{prefix}{i}" for i in range(start, end + 1))


DEVICE_CATALOG: dict[DeviceType, DeviceTemplate] = {
    DeviceType.ROUTER: DeviceTemplate(
        type=DeviceType.ROUTER,
        label="Router",
        description="Layer 3 device that forwards packets between networks.",
        name_prefix="R",
        interface_names=_range("Gi0/", 0, 3),
    ),
    DeviceType.SWITCH: DeviceTemplate(
        type=DeviceType.SWITCH,
        label="Switch",
        description="Layer 2 switch that forwards frames within VLANs.",
        name_prefix="SW",
        interface_names=_range("Fa0/", 1, 8) + _range("Gi0/", 1, 2),
    ),
    DeviceType.PC: DeviceTemplate(
        type=DeviceType.PC,
        label="PC",
        description="End-user workstation.",
        name_prefix="PC",
        interface_names=("eth0",),
    ),
    DeviceType.SERVER: DeviceTemplate(
        type=DeviceType.SERVER,
        label="Server",
        description="Host that provides simulated network services.",
        name_prefix="SRV",
        interface_names=("eth0", "eth1"),
    ),
}


def default_interface_names(device_type: DeviceType) -> tuple[str, ...]:
    return DEVICE_CATALOG[device_type].interface_names
