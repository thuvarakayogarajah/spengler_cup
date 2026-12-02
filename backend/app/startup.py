"""Bring existing auth tables up to date before serving the web application.

With SEED_DEMO_FANS=1 the demo fans are (re)seeded at start: the Render free plan has no shell
or one-off jobs. The seed is idempotent, and a failure never stops the app from starting.
"""
import importlib.util
import logging
import os
from pathlib import Path

import uvicorn

from .auth_schema import ensure_auth_schema
from .database import get_engine
from .replay_seed import (
    align_replay_player_sides,
    ensure_player_stats_seed,
    ensure_replay_seed,
    fix_replay_team_names,
    fix_round_team_names,
    link_replay_players,
)

SEED_SCRIPT = Path(__file__).resolve().parents[2] / "scripts" / "seed_demo_fans.py"


def seed_demo_fans(engine) -> None:
    """Runs scripts/seed_demo_fans.py with --apply when SEED_DEMO_FANS=1."""
    if os.getenv("SEED_DEMO_FANS") != "1":
        return
    try:
        spec = importlib.util.spec_from_file_location("seed_demo_fans", SEED_SCRIPT)
        module = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(module)
        result = module.seed_demo_data(engine, apply=True)
        logging.warning("Demo fans: %s", " · ".join(f"{key}={value}" for key, value in result.items()))
    except Exception:  # A broken seed must not keep the app offline.
        logging.exception("Demo fan seed failed; starting without it")


if __name__ == "__main__":
    engine = get_engine()
    ensure_auth_schema(engine)
    ensure_replay_seed(engine)
    fix_replay_team_names(engine)
    align_replay_player_sides(engine)
    fix_round_team_names(engine)
    # After the replay seed: stats first, then the replay players are linked to them by name.
    ensure_player_stats_seed(engine)
    link_replay_players(engine)
    seed_demo_fans(engine)
    uvicorn.run("backend.app.main:app", host="0.0.0.0", port=int(os.getenv("PORT", "8000")), forwarded_allow_ips="*")
