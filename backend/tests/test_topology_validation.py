"""Unit tests for the simulator topology model. No web server or database."""

from __future__ import annotations

import pytest
from pydantic import ValidationError

from simulator.core import DEVICE_CATALOG, DeviceType, Topology, validate_topology
from tests.conftest import make_topology


def codes(topology: dict) -> list[str]:
    return [issue.code for issue in validate_topology(Topology.model_validate(topology))]


def test_valid_topology_has_no_issues() -> None:
    assert codes(make_topology()) == []


def test_empty_topology_is_valid() -> None:
    assert validate_topology(Topology()) == []


def test_duplicate_device_id() -> None:
    topo = make_topology()
    topo["devices"][3]["id"] = "pc1"
    topo["devices"][3]["interfaces"][0]["id"] = "pc2-eth0"
    assert "duplicate_device_id" in codes(topo)


def test_duplicate_device_name_is_case_insensitive() -> None:
    topo = make_topology()
    topo["devices"][3]["name"] = "pc1"
    assert codes(topo) == ["duplicate_device_name"]


def test_duplicate_interface_id_across_devices() -> None:
    topo = make_topology()
    topo["devices"][3]["interfaces"][0]["id"] = "pc1-eth0"
    assert "duplicate_interface_id" in codes(topo)


def test_duplicate_interface_name_on_one_device() -> None:
    topo = make_topology()
    topo["devices"][0]["interfaces"][1]["name"] = "gi0/0"
    assert codes(topo) == ["duplicate_interface_name"]


def test_link_to_unknown_device() -> None:
    topo = make_topology()
    topo["links"][0]["b"]["device_id"] = "ghost"
    assert codes(topo) == ["link_unknown_device"]


def test_link_to_unknown_interface() -> None:
    topo = make_topology()
    topo["links"][0]["b"]["interface_id"] = "sw1-ghost"
    assert codes(topo) == ["link_unknown_interface"]


def test_link_interface_must_belong_to_device() -> None:
    topo = make_topology()
    topo["links"][0]["b"]["interface_id"] = "pc1-eth0"
    found = codes(topo)
    assert "link_interface_device_mismatch" in found


def test_interface_used_by_two_links() -> None:
    topo = make_topology()
    topo["links"].append(
        {"id": "l4", "a": {"device_id": "r1", "interface_id": "r1-gi1"}, "b": {"device_id": "pc1", "interface_id": "pc1-eth0"}}
    )
    assert codes(topo) == ["interface_already_linked"]


def test_link_to_same_device() -> None:
    topo = make_topology()
    topo["links"].append(
        {"id": "l4", "a": {"device_id": "r1", "interface_id": "r1-gi1"}, "b": {"device_id": "r1", "interface_id": "r1-gi1"}}
    )
    assert "link_same_device" in codes(topo)


def test_layout_for_unknown_device() -> None:
    topo = make_topology()
    topo["layout"]["ghost"] = {"x": 1, "y": 2}
    assert codes(topo) == ["layout_unknown_device"]


@pytest.mark.parametrize(
    "mutate",
    [
        lambda t: t["devices"][0].update(type="firewall"),
        lambda t: t["devices"][0].update(id="has space"),
        lambda t: t["devices"][0].update(name="   "),
        lambda t: t["devices"][0].update(unexpected=True),
        lambda t: t["links"][0].update(status="flapping"),
    ],
)
def test_schema_rejects_bad_values(mutate) -> None:
    topo = make_topology()
    mutate(topo)
    with pytest.raises(ValidationError):
        Topology.model_validate(topo)


def test_catalog_covers_every_device_type() -> None:
    assert set(DEVICE_CATALOG) == set(DeviceType)
    for template in DEVICE_CATALOG.values():
        assert template.interface_names
        assert len(set(template.interface_names)) == len(template.interface_names)
