from __future__ import annotations

import pytest

from simulator.addressing.ipv4 import AddressError, parse_interface_address, subnet_info
from simulator.core import Topology
from simulator.core.analysis import analyze_topology
from tests.conftest import make_topology


def configured() -> dict:
    """make_topology() with a working /24: R1 gateway, two PCs, switch access VLAN 20."""
    t = make_topology()
    r1, sw1, pc1, pc2 = t["devices"]
    r1["interfaces"][0]["ip"] = "10.20.20.1/24"
    sw1["vlans"] = [{"id": 20, "name": "Rescue"}]
    for iface in sw1["interfaces"]:
        iface.update(mode="access", access_vlan=20)
    pc1["interfaces"][0]["ip"] = "10.20.20.10/24"
    pc1["gateway"] = "10.20.20.1"
    pc2["interfaces"][0]["ip"] = "10.20.20.11 255.255.255.0"
    pc2["gateway"] = "10.20.20.1"
    return t


def codes(t: dict) -> list[str]:
    return [i.code for i in analyze_topology(Topology.model_validate(t)).issues]


def test_subnet_info() -> None:
    info = subnet_info(parse_interface_address("10.10.10.77/24"))
    assert (info.network, info.broadcast, info.first_host, info.last_host, info.usable_hosts) == (
        "10.10.10.0/24", "10.10.10.255", "10.10.10.1", "10.10.10.254", 254)


@pytest.mark.parametrize("bad", ["10.0.0.0/24", "10.0.0.255/24", "10.0.0.1", "300.1.1.1/24", "10.0.0.1/33"])
def test_unassignable_addresses(bad: str) -> None:
    with pytest.raises(AddressError):
        parse_interface_address(bad)


def test_working_config_has_no_issues() -> None:
    assert codes(configured()) == []


def test_addressing_errors() -> None:
    t = configured()
    t["devices"][3]["interfaces"][0]["ip"] = "10.20.20.10/24"  # duplicate of PC1
    t["devices"][2]["gateway"] = "10.30.30.1"                    # outside subnet
    t["devices"][1]["interfaces"][0]["ip"] = "10.20.20.5/24"     # IP on a switch port
    found = codes(t)
    assert {"duplicate_ip", "gateway_not_in_subnet", "switch_port_has_ip"} <= set(found)


def test_vlan_errors() -> None:
    t = configured()
    t["devices"][1]["interfaces"][0]["access_vlan"] = 30
    t["devices"][1]["interfaces"][1]["access_vlan"] = None
    assert {"vlan_not_defined", "access_vlan_missing"} <= set(codes(t))


def test_linked_router_interfaces_must_share_subnet() -> None:
    t = configured()
    t["devices"].append({"id": "r2", "name": "R2", "type": "router",
                         "interfaces": [{"id": "r2-gi0", "name": "Gi0/0", "ip": "10.99.0.2/30"}]})
    t["devices"][0]["interfaces"][1]["ip"] = "10.99.0.5/30"
    t["links"].append({"id": "wan", "a": {"device_id": "r1", "interface_id": "r1-gi1"},
                       "b": {"device_id": "r2", "interface_id": "r2-gi0"}})
    assert "link_subnet_mismatch" in codes(t)


def test_version_1_documents_still_load() -> None:
    t = make_topology()
    assert Topology.model_validate(t).version == 1


def test_analyze_endpoint(client) -> None:
    t = configured()
    t["devices"][2]["gateway"] = "bad"
    body = client.post("/api/v1/topology/analyze", json=t).json()
    assert body["error_count"] == 1
    assert body["issues"][0]["code"] == "invalid_gateway"
    assert body["subnets"]["r1-gi0"]["network"] == "10.20.20.0/24"
