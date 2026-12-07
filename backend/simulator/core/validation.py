"""Structural topology validation.

Phase 1 checks that the topology is internally consistent: IDs are unique,
links reference real interfaces, and each interface carries at most one link.
Addressing and VLAN validation is added in Phase 2.
"""

from __future__ import annotations

from dataclasses import dataclass

from simulator.core.topology import Topology


@dataclass(frozen=True)
class TopologyIssue:
    code: str
    message: str
    entity_id: str | None = None


def validate_topology(topology: Topology) -> list[TopologyIssue]:
    issues: list[TopologyIssue] = []

    device_ids: set[str] = set()
    device_names: set[str] = set()
    # interface id -> owning device id
    interface_owner: dict[str, str] = {}

    for device in topology.devices:
        if device.id in device_ids:
            issues.append(
                TopologyIssue("duplicate_device_id", f"Device ID '{device.id}' is used more than once.", device.id)
            )
        device_ids.add(device.id)

        name_key = device.name.casefold()
        if name_key in device_names:
            issues.append(
                TopologyIssue("duplicate_device_name", f"Device name '{device.name}' is used more than once.", device.id)
            )
        device_names.add(name_key)

        interface_names: set[str] = set()
        for interface in device.interfaces:
            if interface.id in interface_owner:
                issues.append(
                    TopologyIssue(
                        "duplicate_interface_id",
                        f"Interface ID '{interface.id}' is used more than once.",
                        interface.id,
                    )
                )
            else:
                interface_owner[interface.id] = device.id

            if interface.name.casefold() in interface_names:
                issues.append(
                    TopologyIssue(
                        "duplicate_interface_name",
                        f"Device '{device.name}' has more than one interface named '{interface.name}'.",
                        interface.id,
                    )
                )
            interface_names.add(interface.name.casefold())

    link_ids: set[str] = set()
    # interface id -> link id that uses it
    interface_link: dict[str, str] = {}

    for link in topology.links:
        if link.id in link_ids:
            issues.append(TopologyIssue("duplicate_link_id", f"Link ID '{link.id}' is used more than once.", link.id))
        link_ids.add(link.id)

        endpoints_valid = True
        for side, endpoint in (("A", link.a), ("B", link.b)):
            if endpoint.device_id not in device_ids:
                issues.append(
                    TopologyIssue(
                        "link_unknown_device",
                        f"Link '{link.id}' end {side} references unknown device '{endpoint.device_id}'.",
                        link.id,
                    )
                )
                endpoints_valid = False
                continue

            owner = interface_owner.get(endpoint.interface_id)
            if owner is None:
                issues.append(
                    TopologyIssue(
                        "link_unknown_interface",
                        f"Link '{link.id}' end {side} references unknown interface '{endpoint.interface_id}'.",
                        link.id,
                    )
                )
                endpoints_valid = False
            elif owner != endpoint.device_id:
                issues.append(
                    TopologyIssue(
                        "link_interface_device_mismatch",
                        f"Link '{link.id}' end {side}: interface '{endpoint.interface_id}' "
                        f"does not belong to device '{endpoint.device_id}'.",
                        link.id,
                    )
                )
                endpoints_valid = False

        if not endpoints_valid:
            continue

        if link.a.device_id == link.b.device_id:
            issues.append(
                TopologyIssue(
                    "link_same_device",
                    f"Link '{link.id}' connects device '{link.a.device_id}' to itself.",
                    link.id,
                )
            )

        for endpoint in (link.a, link.b):
            existing = interface_link.get(endpoint.interface_id)
            if existing is not None and existing != link.id:
                issues.append(
                    TopologyIssue(
                        "interface_already_linked",
                        f"Interface '{endpoint.interface_id}' is used by both link '{existing}' and link '{link.id}'.",
                        link.id,
                    )
                )
            else:
                interface_link[endpoint.interface_id] = link.id

    for device_id in topology.layout:
        if device_id not in device_ids:
            issues.append(
                TopologyIssue(
                    "layout_unknown_device",
                    f"Layout has a position for unknown device '{device_id}'.",
                    device_id,
                )
            )

    return issues
