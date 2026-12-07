from __future__ import annotations

from fastapi import APIRouter, Response, status

from app.api.deps import SessionDep
from app.schemas.common import ErrorResponse
from app.schemas.project import ProjectCreate, ProjectRead, ProjectSummary, ProjectUpdate
from app.services import projects as service
from simulator.core import Topology

router = APIRouter(
    prefix="/projects",
    tags=["projects"],
    responses={404: {"model": ErrorResponse}, 422: {"model": ErrorResponse}},
)


@router.get("", response_model=list[ProjectSummary])
def list_projects(session: SessionDep) -> list[ProjectSummary]:
    return [service.to_summary(p) for p in service.list_projects(session)]


@router.post("", response_model=ProjectRead, status_code=status.HTTP_201_CREATED)
def create_project(data: ProjectCreate, session: SessionDep) -> ProjectRead:
    return service.to_read(service.create_project(session, data))


@router.get("/{project_id}", response_model=ProjectRead)
def get_project(project_id: int, session: SessionDep) -> ProjectRead:
    return service.to_read(service.get_project(session, project_id))


@router.patch("/{project_id}", response_model=ProjectRead)
def update_project(project_id: int, data: ProjectUpdate, session: SessionDep) -> ProjectRead:
    return service.to_read(service.update_project(session, project_id, data))


@router.delete("/{project_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_project(project_id: int, session: SessionDep) -> Response:
    service.delete_project(session, project_id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.get("/{project_id}/topology", response_model=Topology)
def get_topology(project_id: int, session: SessionDep) -> Topology:
    return Topology.model_validate(service.get_project(session, project_id).topology)


@router.put("/{project_id}/topology", response_model=Topology)
def replace_topology(project_id: int, topology: Topology, session: SessionDep) -> Topology:
    project = service.replace_topology(session, project_id, topology)
    return Topology.model_validate(project.topology)
