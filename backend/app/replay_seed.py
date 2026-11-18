"""Install the approved processed Final replay in an otherwise ready database."""

from __future__ import annotations

import logging
from pathlib import Path
from typing import Any

from sqlalchemy import text
from sqlalchemy.engine import Engine

LOGGER = logging.getLogger(__name__)
SEED_VERSION = "015_final_replay_seed"
SEED_PATH = Path(__file__).resolve().parents[1] / "seeds" / "final_replay_seed.sql"


def _seed_sql() -> str:
    """Return pg_dump SQL without psql-only meta commands."""
    return "\n".join(
        line for line in SEED_PATH.read_text(encoding="utf-8").splitlines() if not line.startswith("\\")
    )


def _base_replay_tables_exist(connection: Any) -> bool:
    rows = connection.execute(text("""
        SELECT to_regclass('public.events') AS events,
               to_regclass('public.shot_scenes') AS shot_scenes,
               to_regclass('public.player_stats') AS player_stats
    """)).mappings().one()
    return bool(rows["events"] and rows["shot_scenes"] and rows["player_stats"])


def _ensure_replay_schema(connection: Any) -> None:
    """Create only replay-specific objects; the existing data schema stays untouched."""
    statements = (
        """CREATE TABLE IF NOT EXISTS public.replay_match_info (
            match_id SMALLINT PRIMARY KEY CHECK (match_id = 1),
            match_date DATE,
            home_team_name TEXT NOT NULL,
            away_team_name TEXT NOT NULL
        )""",
        """CREATE TABLE IF NOT EXISTS public.replay_players (
            player_id TEXT PRIMARY KEY,
            team TEXT NOT NULL CHECK (team IN ('Home', 'Away')),
            full_name TEXT,
            jersey_number SMALLINT CHECK (jersey_number BETWEEN 0 AND 99),
            stats_player_id TEXT UNIQUE REFERENCES public.player_stats(player_id)
        )""",
        "CREATE INDEX IF NOT EXISTS replay_players_team_idx ON public.replay_players (team)",
        """CREATE TABLE IF NOT EXISTS public.replay_frames (
            event_index INTEGER PRIMARY KEY REFERENCES public.events(event_index) ON DELETE CASCADE,
            timestamp_ms BIGINT NOT NULL,
            players JSONB NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(players) = 'array'),
            event_start_x REAL,
            event_start_y REAL,
            event_end_x REAL,
            event_end_y REAL
        )""",
        """CREATE INDEX IF NOT EXISTS replay_frames_timestamp_idx
            ON public.replay_frames (timestamp_ms, event_index)""",
        """CREATE TABLE IF NOT EXISTS public.replay_event_details (
            event_index INTEGER PRIMARY KEY REFERENCES public.events(event_index) ON DELETE CASCADE,
            primary_player_id TEXT,
            secondary_player_id TEXT,
            secondary_player TEXT,
            secondary_team TEXT CHECK (secondary_team IN ('Home', 'Away')),
            pass_result TEXT,
            pass_speed_kmh REAL CHECK (pass_speed_kmh IS NULL OR pass_speed_kmh >= 0),
            puck_control_state TEXT,
            team_strength_type TEXT,
            event_position TEXT,
            faceoff_spot TEXT
        )""",
        """CREATE OR REPLACE VIEW public.replay_timeline AS
            SELECT e.event_index, r.timestamp_ms, e.period, e.game_clock_s, e.event_type,
                   e.primary_team, e.primary_player, d.primary_player_id, d.secondary_player,
                   d.secondary_player_id, d.secondary_team, e.team_strength, d.team_strength_type,
                   e.shot_result, d.pass_result, d.pass_speed_kmh, e.penalty_reason,
                   e.stoppage_reason, d.puck_control_state, d.event_position, d.faceoff_spot,
                   r.event_start_x, r.event_start_y, r.event_end_x, r.event_end_y,
                   s.xg AS shot_xg, s.shot_speed_kmh,
                   SUM(CASE WHEN e.event_type = 'Goal' AND e.primary_team = 'Home' THEN 1 ELSE 0 END)
                       OVER (ORDER BY r.timestamp_ms, e.event_index ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW)
                       AS home_score,
                   SUM(CASE WHEN e.event_type = 'Goal' AND e.primary_team = 'Away' THEN 1 ELSE 0 END)
                       OVER (ORDER BY r.timestamp_ms, e.event_index ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW)
                       AS away_score
            FROM public.events e
            JOIN public.replay_frames r USING (event_index)
            LEFT JOIN public.replay_event_details d USING (event_index)
            LEFT JOIN public.shot_scenes s USING (event_index)""",
    )
    for statement in statements:
        connection.execute(text(statement))


def ensure_replay_seed(engine: Engine) -> None:
    """Seed approved processed replay data once, also when multiple instances start."""
    if engine.dialect.name != "postgresql":
        return
    if not SEED_PATH.is_file():
        raise RuntimeError("Final replay seed file is missing from the deployment image")

    with engine.begin() as connection:
        connection.execute(text("SELECT pg_advisory_xact_lock(7456015)"))
        connection.execute(text("""CREATE TABLE IF NOT EXISTS public.fanquest_schema_migrations (
            version TEXT PRIMARY KEY, applied_at TIMESTAMPTZ NOT NULL DEFAULT now())"""))
        if connection.execute(
            text("SELECT 1 FROM public.fanquest_schema_migrations WHERE version = :version"),
            {"version": SEED_VERSION},
        ).first():
            return
        if not _base_replay_tables_exist(connection):
            LOGGER.warning("Final replay seed skipped: required processed match tables are not available")
            return

        _ensure_replay_schema(connection)
        cursor = connection.connection.cursor()
        try:
            cursor.execute(_seed_sql())
            # pg_dump empties search_path for the whole session; the pooled connection would
            # then miss every unqualified table ("fans" does not exist) in later requests.
            cursor.execute("RESET search_path")
        finally:
            cursor.close()
        connection.execute(
            text("INSERT INTO public.fanquest_schema_migrations (version) VALUES (:version)"),
            {"version": SEED_VERSION},
        )
        LOGGER.info("Approved Final replay seed installed")
