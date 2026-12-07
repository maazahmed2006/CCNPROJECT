from __future__ import annotations

from dataclasses import asdict

from fastapi import APIRouter
from pydantic import BaseModel

from app.services.projects import ensure_valid_topology
from simulator.core import Topology
from simulator.core.analysis import analyze_topology

router = APIRouter(prefix="/topology", tags=["analysis"])


class IssueRead(BaseModel):
    severity: str
    code: str
    message: str
    device_id: str | None = None
    interface_id: str | None = None
    link_id: str | None = None


class SubnetRead(BaseModel):
    address: str
    network: str
    netmask: str
    prefix: int
    broadcast: str
    first_host: str
    last_host: str
    usable_hosts: int


class AnalysisRead(BaseModel):
    error_count: int
    warning_count: int
    issues: list[IssueRead]
    subnets: dict[str, SubnetRead]


@router.post("/analyze", response_model=AnalysisRead)
def analyze(topology: Topology) -> AnalysisRead:
    """Checks addressing, gateway and VLAN configuration. Does not save anything."""
    ensure_valid_topology(topology)
    result = analyze_topology(topology)
    return AnalysisRead(
        error_count=result.error_count,
        warning_count=len(result.issues) - result.error_count,
        issues=[IssueRead(**asdict(i)) for i in result.issues],
        subnets={k: SubnetRead(**asdict(v)) for k, v in result.subnets.items()},
    )
