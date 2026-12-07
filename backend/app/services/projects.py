"""Project persistence operations used by the API layer."""

from __future__ import annotations

from datetime import UTC, datetime

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.errors import ApiError
from app.models import Project
from app.schemas.common import ErrorDetail
from app.schemas.project import ProjectCreate, ProjectRead, ProjectSummary, ProjectUpdate
from simulator.core import Topology, validate_topology


def ensure_valid_topology(topology: Topology) -> None:
    issues = validate_topology(topology)
    if issues:
        raise ApiError(
            422,
            "topology_invalid",
            f"The topology has {len(issues)} problem(s).",
            [ErrorDetail(code=i.code, message=i.message, entity_id=i.entity_id) for i in issues],
        )


def _as_utc(value: datetime) -> datetime:
    # SQLite does not keep timezone information; stored values are always UTC.
    return value.replace(tzinfo=UTC) if value.tzinfo is None else value.astimezone(UTC)


def to_summary(project: Project) -> ProjectSummary:
    topology = project.topology or {}
    return ProjectSummary(
        id=project.id,
        name=project.name,
        description=project.description,
        device_count=len(topology.get("devices", [])),
        link_count=len(topology.get("links", [])),
        created_at=_as_utc(project.created_at),
        updated_at=_as_utc(project.updated_at),
    )


def to_read(project: Project) -> ProjectRead:
    return ProjectRead(
        id=project.id,
        name=project.name,
        description=project.description,
        topology=Topology.model_validate(project.topology),
        created_at=_as_utc(project.created_at),
        updated_at=_as_utc(project.updated_at),
    )


def list_projects(session: Session) -> list[Project]:
    return list(session.scalars(select(Project).order_by(Project.updated_at.desc(), Project.id.desc())))


def get_project(session: Session, project_id: int) -> Project:
    project = session.get(Project, project_id)
    if project is None:
        raise ApiError(404, "project_not_found", f"Project {project_id} does not exist.")
    return project


def create_project(session: Session, data: ProjectCreate) -> Project:
    topology = data.topology or Topology()
    ensure_valid_topology(topology)
    project = Project(name=data.name, description=data.description, topology=topology.model_dump(mode="json"))
    session.add(project)
    session.commit()
    session.refresh(project)
    return project


def update_project(session: Session, project_id: int, data: ProjectUpdate) -> Project:
    project = get_project(session, project_id)
    if data.name is not None:
        project.name = data.name
    if data.description is not None:
        project.description = data.description
    session.commit()
    session.refresh(project)
    return project


def delete_project(session: Session, project_id: int) -> None:
    project = get_project(session, project_id)
    session.delete(project)
    session.commit()


def replace_topology(session: Session, project_id: int, topology: Topology) -> Project:
    project = get_project(session, project_id)
    ensure_valid_topology(topology)
    project.topology = topology.model_dump(mode="json")
    session.commit()
    session.refresh(project)
    return project
