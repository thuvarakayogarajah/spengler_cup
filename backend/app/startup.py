"""Bring existing auth tables up to date before serving the web application."""
import os

import uvicorn

from .auth_schema import ensure_auth_schema
from .database import get_engine
from .replay_seed import ensure_replay_seed

if __name__ == "__main__":
    engine = get_engine()
    ensure_auth_schema(engine)
    ensure_replay_seed(engine)
    uvicorn.run("backend.app.main:app", host="0.0.0.0", port=int(os.getenv("PORT", "8000")), forwarded_allow_ips="*")
