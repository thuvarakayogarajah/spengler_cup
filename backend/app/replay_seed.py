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


PLAYER_STATS_VERSION = "018_player_stats_seed"
PLAYER_STATS_PATH = Path(__file__).resolve().parents[1] / "seeds" / "player_stats_seed.sql"


def ensure_player_stats_seed(engine: Engine) -> None:
    """Seed the processed player stats once where the pipeline never ran (Render).

    Player cards and the Fan Duel read player_stats; the Final replay seed links its players to
    them through replay_players.stats_player_id. A database that already has player stats (a
    local one filled by the pipeline) keeps them; the seed is then only marked as applied.
    The file comes from scripts/export_player_stats_seed.sh.
    """
    if engine.dialect.name != "postgresql":
        return
    if not PLAYER_STATS_PATH.is_file():
        LOGGER.warning("Player stats seed skipped: %s is missing", PLAYER_STATS_PATH.name)
        return

    with engine.begin() as connection:
        connection.execute(text("SELECT pg_advisory_xact_lock(7456018)"))
        connection.execute(text("""CREATE TABLE IF NOT EXISTS public.fanquest_schema_migrations (
            version TEXT PRIMARY KEY, applied_at TIMESTAMPTZ NOT NULL DEFAULT now())"""))
        if connection.execute(
            text("SELECT 1 FROM public.fanquest_schema_migrations WHERE version = :version"),
            {"version": PLAYER_STATS_VERSION},
        ).first():
            return
        if connection.execute(text("SELECT to_regclass('public.player_stats')")).scalar() is None:
            LOGGER.warning("Player stats seed skipped: player_stats does not exist")
            return
        if connection.execute(text("SELECT EXISTS (SELECT 1 FROM public.player_stats)")).scalar():
            LOGGER.info("Player stats seed skipped: player_stats already has rows")
        else:
            sql = "\n".join(
                line for line in PLAYER_STATS_PATH.read_text(encoding="utf-8").splitlines()
                if not line.startswith("\\")
            )
            cursor = connection.connection.cursor()
            try:
                cursor.execute(sql)
                # Same as the replay seed: pg_dump empties search_path for the session.
                cursor.execute("RESET search_path")
            finally:
                cursor.close()
            LOGGER.info("Player stats seed installed")
        connection.execute(
            text("INSERT INTO public.fanquest_schema_migrations (version) VALUES (:version)"),
            {"version": PLAYER_STATS_VERSION},
        )


def fix_replay_team_names(engine: Engine) -> None:
    """Set the confirmed team names of the Final replay: Home = U.S. Collegiate Selects.

    The replay seed still carries the names of migration 004 (Home = HC Davos), so every player
    showed up with the other team. This is migration 014, run on every start because Render has
    no shell. It only touches the one swapped row; Home/Away labels and positions stay as they are.
    """
    if engine.dialect.name != "postgresql":
        return
    with engine.begin() as connection:
        exists = connection.execute(text("SELECT to_regclass('public.replay_match_info')"))
        if exists.scalar() is None:
            return
        fixed = connection.execute(text("""
            UPDATE public.replay_match_info
            SET home_team_name = 'U.S. Collegiate Selects', away_team_name = 'HC Davos'
            WHERE match_id = 1
              AND (match_date IS NULL OR match_date = DATE '2025-12-31')
              AND home_team_name = 'HC Davos'
              AND away_team_name = 'U.S. Collegiate Selects'
        """)).rowcount
        if fixed:
            LOGGER.info("Replay team names corrected: Home = U.S. Collegiate Selects")


def fix_round_team_names(engine: Engine) -> None:
    """Set each shot round's shooting team from its event: Home = U.S. Collegiate Selects.

    Rounds keep the team name from when they were built. Fan Duel rounds built before the
    team fix of 15 Nov 2026 still name the other team, e.g. a HC Davos shooter as
    U.S. Collegiate Selects. Only rounds whose name differs from their event are changed.
    """
    if engine.dialect.name != "postgresql":
        return
    with engine.begin() as connection:
        missing = connection.execute(text("""
            SELECT to_regclass('public.rounds') IS NULL OR to_regclass('public.events') IS NULL
        """)).scalar()
        if missing:
            return
        fixed = connection.execute(text("""
            WITH expected AS (
                SELECT r.round_id,
                       CASE e.primary_team WHEN 'Home' THEN 'U.S. Collegiate Selects'
                                           ELSE 'HC Davos' END AS team
                FROM public.rounds r
                JOIN public.events e ON e.event_index = (r.solution->>'event_index')::int
                WHERE r.question ? 'shooting_team'
                  AND r.solution->>'event_index' ~ '^[0-9]+$'
                  AND e.primary_team IN ('Home', 'Away')
            )
            UPDATE public.rounds r
            SET question = jsonb_set(r.question, '{shooting_team}', to_jsonb(x.team))
            FROM expected x
            WHERE r.round_id = x.round_id
              AND r.question->>'shooting_team' IS DISTINCT FROM x.team
        """)).rowcount
        if fixed:
            LOGGER.info("Shooting team corrected in %s rounds", fixed)


FLIP_SIDE_SQL = "CASE {v} WHEN 'Home' THEN 'Away' WHEN 'Away' THEN 'Home' ELSE {v} END"


def align_replay_player_sides(engine: Engine) -> None:
    """Give replay players the same Home/Away side as the events they take part in.

    In the Wisehockey export the player positions (StartPlayerTeam) carry the opposite side
    to the events (EventPrimaryTeam), so every player was listed with the other team. The
    events are right: their goals add up to the real final score. The check compares each
    event's side with the side of its primary player and flips the player sides only when
    most of them disagree, so a database that is already right stays as it is.
    """
    if engine.dialect.name != "postgresql":
        return
    with engine.begin() as connection:
        connection.execute(text("SELECT pg_advisory_xact_lock(7456019)"))
        missing = connection.execute(text("""
            SELECT to_regclass('public.replay_players') IS NULL
                OR to_regclass('public.replay_frames') IS NULL
                OR to_regclass('public.replay_event_details') IS NULL
                OR to_regclass('public.events') IS NULL
        """)).scalar()
        if missing:
            return
        agree, disagree = connection.execute(text("""
            SELECT COUNT(*) FILTER (WHERE rp.team = e.primary_team),
                   COUNT(*) FILTER (WHERE rp.team <> e.primary_team)
            FROM public.events e
            JOIN public.replay_event_details d USING (event_index)
            JOIN public.replay_players rp ON rp.player_id = d.primary_player_id
            WHERE e.primary_team IN ('Home', 'Away')
        """)).one()
        if disagree <= agree:
            return
        flip_column = FLIP_SIDE_SQL.format(v="team")
        flip_json = FLIP_SIDE_SQL.format(v="p->>'team'")
        connection.execute(text(f"UPDATE public.replay_players SET team = {flip_column}"))
        connection.execute(text(f"""
            UPDATE public.replay_frames f SET players = (
                SELECT COALESCE(jsonb_agg(
                    jsonb_set(p, '{{team}}', to_jsonb({flip_json})) ORDER BY i), '[]'::jsonb)
                FROM jsonb_array_elements(f.players) WITH ORDINALITY AS t(p, i)
            )
            WHERE jsonb_array_length(f.players) > 0
        """))
        LOGGER.info(
            "Replay player sides flipped to match the events (%s disagreed, %s agreed)",
            disagree, agree,
        )


def link_replay_players(engine: Engine) -> None:
    """Link replay players to their stats by name where the replay seed left the link empty.

    The Fan Duel's key moments find a player's events through replay_players.stats_player_id.
    Names are matched, not team sides. Only unique matches are linked and existing links stay;
    safe on every start.
    """
    if engine.dialect.name != "postgresql":
        return
    with engine.begin() as connection:
        if connection.execute(text("""
            SELECT to_regclass('public.replay_players') IS NULL
                OR to_regclass('public.player_stats') IS NULL
        """)).scalar():
            return
        linked = connection.execute(text("""
            WITH candidates AS (
                SELECT rp.player_id, ps.player_id AS stats_id,
                       COUNT(*) OVER (PARTITION BY rp.player_id) AS per_replay,
                       COUNT(*) OVER (PARTITION BY ps.player_id) AS per_stats
                FROM public.replay_players rp
                JOIN public.player_stats ps
                  ON lower(trim(ps.full_name)) = lower(trim(rp.full_name))
                WHERE rp.stats_player_id IS NULL
                  AND NOT EXISTS (
                      SELECT 1 FROM public.replay_players used
                      WHERE used.stats_player_id = ps.player_id
                  )
            )
            UPDATE public.replay_players rp SET stats_player_id = c.stats_id
            FROM candidates c
            WHERE rp.player_id = c.player_id AND c.per_replay = 1 AND c.per_stats = 1
        """)).rowcount
        if linked:
            LOGGER.info("Linked %s replay players to their stats", linked)
