from __future__ import annotations

from datetime import datetime
from typing import Annotated

from pydantic import BaseModel, ConfigDict, StringConstraints

from simulator.core import Topology

ProjectName = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=100)]
ProjectDescription = Annotated[str, StringConstraints(strip_whitespace=True, max_length=2000)]


class ProjectCreate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    name: ProjectName
    description: ProjectDescription = ""
    topology: Topology | None = None


class ProjectUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    name: ProjectName | None = None
    description: ProjectDescription | None = None


class ProjectSummary(BaseModel):
    id: int
    name: str
    description: str
    device_count: int
    link_count: int
    created_at: datetime
    updated_at: datetime


class ProjectRead(BaseModel):
    id: int
    name: str
    description: str
    topology: Topology
    created_at: datetime
    updated_at: datetime
