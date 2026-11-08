"""Bring existing auth tables up to date before serving the web application."""
import os

import uvicorn

from .auth_schema import ensure_auth_schema
from .database import get_engine

if __name__ == "__main__":
    ensure_auth_schema(get_engine())
    uvicorn.run("backend.app.main:app", host="0.0.0.0", port=int(os.getenv("PORT", "8000")), forwarded_allow_ips="*")
