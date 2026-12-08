"""FastAPI application entry point.

Run from the ``backend`` folder:  ``uvicorn app.main:app --reload``
"""

from __future__ import annotations

from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

from fastapi import APIRouter, FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app import __version__
from app.api import analysis, projects, simulation, system
from app.config import Settings, load_settings
from app.database import Database
from app.errors import register_error_handlers

API_PREFIX = "/api/v1"


def create_app(settings: Settings | None = None) -> FastAPI:
    settings = settings or load_settings()
    database = Database(settings.database_url)

    @asynccontextmanager
    async def lifespan(app: FastAPI) -> AsyncIterator[None]:
        database.create_all()
        yield
        database.dispose()

    app = FastAPI(
        title="PakNet API",
        version=__version__,
        description="Backend for the PakNet educational network simulator. All network data is simulated.",
        lifespan=lifespan,
    )
    app.state.database = database
    app.state.settings = settings

    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origins,
        allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE"],
        allow_headers=["Content-Type"],
    )
    register_error_handlers(app)

    api = APIRouter(prefix=API_PREFIX)
    api.include_router(system.router)
    api.include_router(projects.router)
    api.include_router(analysis.router)
    api.include_router(simulation.router)
    app.include_router(api)
    return app


app = create_app()
