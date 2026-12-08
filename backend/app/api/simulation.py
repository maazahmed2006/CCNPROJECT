"""Simulation endpoints.

The client sends the topology it is editing, so unsaved changes can be
tested. All forwarding decisions are computed here by the simulator.
"""

from __future__ import annotations

from dataclasses import asdict
from typing import Annotated, Any, Literal

from fastapi import APIRouter
from pydantic import BaseModel, ConfigDict, Field, StringConstraints

from app.errors import ApiError
from app.services.projects import ensure_valid_topology
from simulator.core import Topology
from simulator.core.network import Network
from simulator.packets import simulate_ping
from simulator.routing import all_tables
from simulator.scenarios import SCENARIOS, SERVER_IP, build_pakistan_topology, route_changes, run_scenario
from simulator.services import request_dhcp

router = APIRouter(tags=["simulation"])

Id = Annotated[str, StringConstraints(min_length=1, max_length=64)]


class PingRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    topology: Topology
    source_device_id: Id
    destination_ip: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=45)]
    ttl: Annotated[int, Field(ge=1, le=255)] = 64


class LinkChangeRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    topology: Topology
    link_id: Id
    status: Literal["up", "down"]


class DhcpRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    topology: Topology
    device_id: Id
    interface_id: Id | None = None


def _require_device(topology: Topology, device_id: str) -> None:
    if topology.device(device_id) is None:
        raise ApiError(404, "device_not_found", f"Device '{device_id}' does not exist.")


@router.post("/simulate/ping")
def ping(body: PingRequest) -> dict[str, Any]:
    ensure_valid_topology(body.topology)
    _require_device(body.topology, body.source_device_id)
    return asdict(simulate_ping(body.topology, body.source_device_id, body.destination_ip, ttl=body.ttl))


@router.post("/simulate/link-change")
def link_change(body: LinkChangeRequest) -> dict[str, Any]:
    """Sets a link up/down and returns the new topology plus every routing-table change."""
    ensure_valid_topology(body.topology)
    doc = body.topology.model_dump(mode="json")
    link = next((l for l in doc["links"] if l["id"] == body.link_id), None)
    if link is None:
        raise ApiError(404, "link_not_found", f"Link '{body.link_id}' does not exist.")
    link["status"] = body.status
    after = Topology.model_validate(doc)
    return {"topology": doc, "route_changes": route_changes(body.topology, after)}


@router.post("/simulate/dhcp")
def dhcp(body: DhcpRequest) -> dict[str, Any]:
    ensure_valid_topology(body.topology)
    _require_device(body.topology, body.device_id)
    return asdict(request_dhcp(body.topology, body.device_id, body.interface_id))


@router.post("/topology/routes")
def routing_tables(topology: Topology) -> dict[str, list[dict[str, Any]]]:
    """Routing table of every router, keyed by router ID."""
    ensure_valid_topology(topology)
    return {
        rid: [{"prefix": str(r.prefix), "next_hop": str(r.next_hop) if r.next_hop else None,
               "interface": r.interface_name, "source": str(r.source), "metric": r.metric, "path": list(r.path)}
              for r in routes]
        for rid, routes in all_tables(Network(topology)).items()
    }


@router.post("/topology/status")
def network_status(topology: Topology) -> dict[str, Any]:
    """Dashboard health: which sites can reach the Islamabad server (or the first server found)."""
    ensure_valid_topology(topology)
    net = Network(topology)
    servers = [d for d in topology.devices if d.type == "server"]
    target_ip = SERVER_IP if net.owner_of(__import__("ipaddress").IPv4Address(SERVER_IP)) else None
    if target_ip is None and servers:
        target = next((net.addresses[i.id] for s in servers for i in s.interfaces if i.id in net.addresses), None)
        target_ip = str(target.ip) if target else None
    sites: dict[str, dict] = {}
    for d in topology.devices:
        if not d.site or d.type not in ("pc", "server") or d.site in sites and sites[d.site]["reachable"]:
            continue
        if not any(i.id in net.addresses for i in d.interfaces) or target_ip is None:
            sites.setdefault(d.site, {"site": d.site, "reachable": False, "via": None})
            continue
        r = simulate_ping(topology, d.id, target_ip)
        sites[d.site] = {"site": d.site, "reachable": r.success, "via": d.name,
                         "reason": None if r.success else (r.request.drop_reason or
                                                           (r.reply.drop_reason if r.reply else None))}
    return {"server_ip": target_ip, "sites": sorted(sites.values(), key=lambda s: s["site"])}


@router.get("/example-topology")
def example_topology() -> dict[str, Any]:
    return build_pakistan_topology()


@router.get("/scenarios")
def list_scenarios() -> list[dict[str, str]]:
    return [{"id": k, "title": v["title"], "description": v["description"]} for k, v in SCENARIOS.items()]


@router.post("/scenarios/{scenario_id}/run")
def run(scenario_id: str) -> dict[str, Any]:
    if scenario_id not in SCENARIOS:
        raise ApiError(404, "scenario_not_found", f"Scenario '{scenario_id}' does not exist.")
    return run_scenario(scenario_id)
