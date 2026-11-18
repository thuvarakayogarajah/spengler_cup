"""Seed clearly labelled demo fans and points for the Fan Quest prototype.

This script never reads raw match files. It is idempotent: it only owns fans
whose deterministic session token starts with ``fanquest-demo:`` and inserts
answers with ``ON CONFLICT DO NOTHING``. Use ``--apply`` to write records.
"""

from __future__ import annotations

import argparse
import hashlib
import json
import os
from collections.abc import Iterable

from sqlalchemy import create_engine, text
from sqlalchemy.engine import Connection, Engine

TEAMS = (
    ("HC Davos", "HCD"),
    ("SCL Tigers", "SCL"),
    ("Adler Mannheim", "MAN"),
    ("U.S. Collegiate Selects", "USC"),
    ("Frölunda HC", "FHC"),
    ("Ilves Tampere", "ILV"),
)
FANS_PER_TEAM = 5


def database_engine() -> Engine:
    url = os.environ.get("DATABASE_URL")
    if not url:
        raise SystemExit("DATABASE_URL is required")
    if url.startswith(("postgres://", "postgresql://")):
        url = "postgresql+psycopg://" + url.split("://", 1)[1]
    return create_engine(url, pool_pre_ping=True)


def demo_token(team: str, position: int) -> str:
    return hashlib.sha256(f"fanquest-demo:{team}:{position}".encode()).hexdigest()


def required_tables(connection: Connection) -> bool:
    names = ("fans", "answers", "rounds")
    return all(connection.execute(text("SELECT to_regclass(:name)"), {"name": f"public.{name}"}).scalar() for name in names)


def demo_fans(connection: Connection, apply: bool) -> dict[str, int]:
    inserted = 0
    fan_ids: dict[str, int] = {}
    for team, short in TEAMS:
        for position in range(1, FANS_PER_TEAM + 1):
            token = demo_token(team, position)
            if apply:
                result = connection.execute(text("""
                    INSERT INTO fans (nickname, team, level, session_token_hash)
                    VALUES (:nickname, :team, 'beginner', :token)
                    ON CONFLICT (session_token_hash) DO UPDATE
                    SET nickname = EXCLUDED.nickname, team = EXCLUDED.team, level = EXCLUDED.level
                    RETURNING fan_id
                """), {
                    "nickname": f"Demo {short} Fan {position:02d}", "team": team, "token": token,
                })
                fan_ids[token] = int(result.scalar_one())
            inserted += 1
    return {"fans": inserted, **{f"fan:{token}": fan_id for token, fan_id in fan_ids.items()}}


def seeded_answer_points(fan_position: int, round_position: int) -> int:
    """Stable demo variation; scores are visibly non-official sample values."""
    return 10 if (fan_position * 3 + round_position * 2) % 5 else 0


def insert_answers(
    connection: Connection, fan_rows: Iterable[tuple[str, int]], round_ids: list[int], apply: bool,
    session_id: int | None = None,
) -> int:
    positions = {demo_token(team, pos): pos for team, _ in TEAMS for pos in range(1, FANS_PER_TEAM + 1)}
    count = 0
    for token, fan_id in fan_rows:
        position = positions[token]
        for round_position, round_id in enumerate(round_ids, start=1):
            if apply:
                connection.execute(text("""
                    INSERT INTO answers (fan_id, round_id, session_id, answer, points)
                    VALUES (:fan_id, :round_id, :session_id, CAST(:answer AS jsonb), :points)
                    ON CONFLICT (fan_id, round_id) DO NOTHING
                """), {
                    "fan_id": fan_id, "round_id": round_id, "session_id": session_id,
                    "answer": json.dumps({"demo": True}),
                    "points": seeded_answer_points(position, round_position),
                })
            count += 1
    return count


def seed_demo_data(engine: Engine, apply: bool) -> dict[str, int | str]:
    if engine.dialect.name != "postgresql":
        return {"status": "skipped: PostgreSQL is required"}
    with engine.begin() as connection:
        if not required_tables(connection):
            return {"status": "skipped: fans, answers and rounds must exist"}
        rounds = [int(row[0]) for row in connection.execute(text("""
            SELECT round_id FROM rounds
            WHERE game_code <> 'L2'
            ORDER BY round_id LIMIT 5
        """))]
        if not rounds:
            return {"status": "skipped: no playable rounds are available"}

        fan_result = demo_fans(connection, apply)
        tokens = [demo_token(team, position) for team, _ in TEAMS for position in range(1, FANS_PER_TEAM + 1)]
        rows = connection.execute(text("""
            SELECT session_token_hash, fan_id FROM fans
            WHERE session_token_hash = ANY(:tokens)
        """), {"tokens": tokens}).all() if apply else []
        answers = insert_answers(connection, rows, rounds, apply)

        duel_answers = 0
        if connection.execute(text("SELECT to_regclass('public.duel_rounds')")).scalar():
            duel = connection.execute(text("""
                SELECT session_id, team_left, team_right FROM duel_sessions
                WHERE opens_at <= CURRENT_TIMESTAMP
                ORDER BY opens_at DESC LIMIT 1
            """)).mappings().first()
            if duel:
                duel_rounds = [int(row[0]) for row in connection.execute(text("""
                    SELECT round_id FROM duel_rounds WHERE session_id = :session_id
                    ORDER BY position LIMIT 5
                """), {"session_id": duel["session_id"]})]
                duel_fans = [(token, fan_id) for token, fan_id in rows if connection.execute(
                    text("SELECT team FROM fans WHERE fan_id = :fan_id"), {"fan_id": fan_id},
                ).scalar() in {duel["team_left"], duel["team_right"]}]
                duel_answers = insert_answers(connection, duel_fans, duel_rounds, apply, int(duel["session_id"]))
        return {
            "status": "applied" if apply else "dry-run",
            "demo_fans": fan_result["fans"], "demo_answers": answers,
            "demo_duel_answers": duel_answers,
        }


def main() -> None:
    parser = argparse.ArgumentParser(description="Seed clearly labelled Fan Quest demo fans and answers")
    parser.add_argument("--apply", action="store_true", help="write the demo records; default is dry-run")
    args = parser.parse_args()
    result = seed_demo_data(database_engine(), args.apply)
    print(" · ".join(f"{key}={value}" for key, value in result.items()))


if __name__ == "__main__":
    main()
