"""Packet forwarding: delivered only when the configured network allows it."""

from __future__ import annotations

from simulator.core import Topology
from simulator.packets import simulate_packet, simulate_ping


def dev(id_, type_, ifaces, **kw):
    return {"id": id_, "name": id_.upper(), "type": type_,
            "interfaces": [{"id": f"{id_}-{n}", "name": n, **cfg} for n, cfg in ifaces], **kw}


def link(id_, a, b, **kw):
    return {"id": id_, "a": {"device_id": a.split("-")[0], "interface_id": a},
            "b": {"device_id": b.split("-")[0], "interface_id": b}, **kw}


def lab() -> dict:
    """PC1 (VLAN 20) and PC2 (VLAN 30) on SW1; R1 routes between LAN 10.20.20.0/24 and 10.30.30.0/24 via R2.

    pc1 - sw1 - r1 =wan= r2 - pc3
    """
    acc = lambda v: {"mode": "access", "access_vlan": v}  # noqa: E731
    return {
        "devices": [
            dev("pc1", "pc", [("eth0", {"ip": "10.20.20.10/24"})], gateway="10.20.20.1"),
            dev("pc2", "pc", [("eth0", {"ip": "10.20.20.11/24"})], gateway="10.20.20.1"),
            dev("sw1", "switch", [("fa1", acc(20)), ("fa2", acc(20)), ("fa3", acc(20))],
                vlans=[{"id": 20}, {"id": 30}]),
            dev("r1", "router", [("g0", {"ip": "10.20.20.1/24"}), ("g1", {"ip": "10.255.0.1/30"})]),
            dev("r2", "router", [("g0", {"ip": "10.30.30.1/24"}), ("g1", {"ip": "10.255.0.2/30"})]),
            dev("pc3", "pc", [("eth0", {"ip": "10.30.30.10/24"})], gateway="10.30.30.1"),
        ],
        "links": [
            link("l1", "pc1-eth0", "sw1-fa1"),
            link("l2", "pc2-eth0", "sw1-fa2"),
            link("l3", "sw1-fa3", "r1-g0"),
            link("wan", "r1-g1", "r2-g1"),
            link("l4", "r2-g0", "pc3-eth0"),
        ],
    }


def send(t: dict, src: str, dst: str, **kw):
    return simulate_packet(Topology.model_validate(t), src, dst, **kw)


def test_same_subnet_through_switch() -> None:
    trace = send(lab(), "pc1", "10.20.20.11")
    assert trace.status == "delivered"
    assert [h.device_id for h in trace.hops] == ["pc1", "sw1", "pc2"]
    assert trace.hops[1].vlan == 20


def test_remote_uses_gateway_and_router_decrements_ttl() -> None:
    trace = send(lab(), "pc1", "10.255.0.2")  # R2's WAN address: connected to R1
    assert trace.status == "delivered"
    assert [h.device_id for h in trace.hops] == ["pc1", "sw1", "r1", "r2"]
    assert "default gateway" in trace.hops[0].explanation
    assert trace.hops[2].route.prefix == "10.255.0.0/30"
    assert trace.hops[2].ttl == 63


def test_link_state_route_and_no_route_when_disabled() -> None:
    trace = send(lab(), "pc1", "10.30.30.10")
    assert trace.status == "delivered"
    assert trace.hops[2].route.source == "link-state" and trace.hops[2].route.next_hop == "10.255.0.2"
    t = lab()
    t["devices"][3]["routing_enabled"] = False
    trace = send(t, "pc1", "10.30.30.10")
    assert (trace.drop_reason, trace.hops[-1].device_id) == ("no_route", "r1")


def test_no_default_gateway() -> None:
    t = lab()
    t["devices"][0]["gateway"] = None
    assert send(t, "pc1", "10.255.0.2").drop_reason == "no_default_gateway"


def test_vlan_isolation() -> None:
    t = lab()
    t["devices"][2]["interfaces"][1]["access_vlan"] = 30  # PC2 moved to VLAN 30, same IP subnet
    trace = send(t, "pc1", "10.20.20.11")
    assert trace.drop_reason == "vlan_isolation"


def test_link_down() -> None:
    t = lab()
    t["links"][0]["status"] = "down"
    assert send(t, "pc1", "10.20.20.11").drop_reason == "link_down"


def test_ttl_expired() -> None:
    trace = send(lab(), "pc1", "10.255.0.2", ttl=1)
    assert (trace.drop_reason, trace.hops[-1].device_id) == ("ttl_expired", "r1")


def test_ping_has_reply() -> None:
    result = simulate_ping(Topology.model_validate(lab()), "pc1", "10.20.20.1")
    assert result.success
    assert result.reply and [h.device_id for h in result.reply.hops] == ["r1", "sw1", "pc1"]


def test_ping_endpoint(client) -> None:
    body = client.post("/api/v1/simulate/ping",
                       json={"topology": lab(), "source_device_id": "pc1", "destination_ip": "10.20.20.11"}).json()
    assert body["success"] is True
    assert body["request"]["hops"][1]["action"] == "switch"
    routes = client.post("/api/v1/topology/routes", json=lab()).json()
    assert {r["prefix"] for r in routes["r1"]} == {"10.20.20.0/24", "10.255.0.0/30", "10.30.30.0/24"}
