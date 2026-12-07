from __future__ import annotations

from fastapi import APIRouter
from sqlalchemy import text

from app import __version__
from app.api.deps import SessionDep
from app.schemas.catalog import DeviceTemplateRead, HealthRead
from simulator.core import DEVICE_CATALOG

router = APIRouter(tags=["system"])


@router.get("/health", response_model=HealthRead)
def health(session: SessionDep) -> HealthRead:
    try:
        session.execute(text("SELECT 1"))
        database = "ok"
    except Exception:  # pragma: no cover - reported to the client, not raised
        database = "error"
    return HealthRead(status="ok" if database == "ok" else "degraded", version=__version__, database=database)


@router.get("/device-types", response_model=list[DeviceTemplateRead])
def device_types() -> list[DeviceTemplateRead]:
    return [
        DeviceTemplateRead(
            type=t.type,
            label=t.label,
            description=t.description,
            name_prefix=t.name_prefix,
            interface_names=list(t.interface_names),
        )
        for t in DEVICE_CATALOG.values()
    ]
