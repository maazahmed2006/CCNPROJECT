"""The seeded Pakistan topology and all guided scenarios run on the real engine."""

from __future__ import annotations

from simulator.core import Topology, validate_topology
from simulator.core.analysis import analyze_topology
from simulator.scenarios import build_pakistan_topology, run_scenario


def pings(result: dict) -> list[dict]:
    return [s["ping"] for s in result["steps"] if s["type"] == "ping"]


def test_seed_is_valid_and_error_free() -> None:
    t = Topology.model_validate(build_pakistan_topology())
    assert validate_topology(t) == []
    errors = [i for i in analyze_topology(t).issues if i.severity == "error"]
    assert errors == []


def test_inter_city_uses_primary_wan() -> None:
    p = pings(run_scenario("inter-city"))[0]
    assert p["success"]
    assert [h["device_id"] for h in p["request"]["hops"] if h["action"] in ("route", "originate")][:3] == [
        "pc-mzd-rescue", "r-mzd", "r-isb"]


def test_vlan_isolation() -> None:
    assert pings(run_scenario("vlan-isolation"))[0]["request"]["drop_reason"] == "vlan_isolation"


def test_inter_vlan() -> None:
    assert pings(run_scenario("inter-vlan"))[0]["success"]


def test_acl() -> None:
    denied, allowed = pings(run_scenario("acl-denied"))
    assert denied["request"]["drop_reason"] == "acl_denied"
    assert denied["request"]["denied_by"]["device_id"] == "r-isb"
    assert allowed["success"]


def test_dhcp_then_ping() -> None:
    r = run_scenario("dhcp")
    assert r["steps"][0]["dhcp"]["ip"] == "10.40.20.100"
    assert [s["message"] for s in r["steps"][0]["dhcp"]["steps"]] == ["DISCOVER", "OFFER", "REQUEST", "ACK"]
    assert pings(r)[0]["success"]


def test_failover_recalculates() -> None:
    r = run_scenario("failover")
    before, after = pings(r)
    assert before["success"] and after["success"]
    routers = lambda p: [h["device_id"] for h in p["request"]["hops"] if h["action"] == "route"]  # noqa: E731
    assert routers(before) == ["r-mzd", "r-isb"]
    assert routers(after) == ["r-mzd", "r-abt", "r-isb"]
    assert any(c["router_id"] == "r-mzd" and c["prefix"] == "10.10.50.0/24" for c in r["steps"][1]["route_changes"])


def test_no_route_and_restore() -> None:
    assert pings(run_scenario("no-route"))[0]["request"]["drop_reason"] == "no_route"
    assert pings(run_scenario("restore"))[0]["success"]


def test_api(client) -> None:
    assert len(client.get("/api/v1/scenarios").json()) == 8
    topo = client.get("/api/v1/example-topology").json()
    status = client.post("/api/v1/topology/status", json=topo).json()
    reach = {s["site"]: s["reachable"] for s in status["sites"]}
    assert reach["Muzaffarabad"] and reach["Islamabad"]
    change = client.post("/api/v1/simulate/link-change",
                         json={"topology": topo, "link_id": "wan-isb-mzd", "status": "down"}).json()
    assert change["route_changes"]
