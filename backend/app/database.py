"""Shared database engine for all API modules."""

from __future__ import annotations

import os
from functools import lru_cache

from fastapi import HTTPException
from sqlalchemy import create_engine
from sqlalchemy.engine import Engine


@lru_cache(maxsize=1)
def get_engine() -> Engine:
    database_url = os.getenv("DATABASE_URL")
    if not database_url:
        raise HTTPException(status_code=503, detail="DATABASE_URL ist nicht konfiguriert")
    # Hoster (z.B. Render) liefern "postgresql://…"; SQLAlchemy braucht den psycopg-Treiber.
    if database_url.startswith(("postgres://", "postgresql://")):
        database_url = "postgresql+psycopg://" + database_url.split("://", 1)[1]
    return create_engine(database_url, pool_pre_ping=True)
