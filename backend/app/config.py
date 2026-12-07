from __future__ import annotations

import os
from dataclasses import dataclass, field
from pathlib import Path

BACKEND_DIR = Path(__file__).resolve().parent.parent
DEFAULT_DATABASE_URL = f"sqlite:///{(BACKEND_DIR / 'paknet.db').as_posix()}"


def _split_csv(value: str) -> list[str]:
    return [item.strip() for item in value.split(",") if item.strip()]


@dataclass(frozen=True)
class Settings:
    database_url: str = DEFAULT_DATABASE_URL
    cors_origins: list[str] = field(
        default_factory=lambda: ["http://localhost:5173", "http://127.0.0.1:5173"]
    )


def load_settings() -> Settings:
    defaults = Settings()
    return Settings(
        database_url=os.environ.get("PAKNET_DATABASE_URL", defaults.database_url),
        cors_origins=_split_csv(os.environ["PAKNET_CORS_ORIGINS"])
        if "PAKNET_CORS_ORIGINS" in os.environ
        else defaults.cors_origins,
    )
