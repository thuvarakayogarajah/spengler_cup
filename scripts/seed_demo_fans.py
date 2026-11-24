"""Seed clearly labelled demo fans and points for the Fan Quest prototype.

This script never reads raw match files. It is idempotent: it only owns fans
whose deterministic session token starts with ``fanquest-demo:`` and inserts
answers with ``ON CONFLICT DO NOTHING``. Use ``--apply`` to write records.

Every demo fan ends on a different total, so the leaderboard shows no shared places among
them: one ``daily_tasks`` row (task ``demo``) tops each fan up to its own total. The Learn
and goalscorer tasks never read that task. Older hand-made guest fans named ``Demo_...``
are removed (guests only, never an account); their points go with them (ON DELETE CASCADE).
It prints counts only, never fan data.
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
# Made-up fan names, five per team in the order of TEAMS. They look like real players' nicknames
# on purpose; the fans stay demo data, owned through their fanquest-demo: session token.
NICKNAMES = {
    "HCD": ("BuendnerBlitz", "Jakobshorn88", "Landwasser_Lena", "SchanzaFan", "Davoser_Eisbaer"),
    "SCL": ("Langnau_Tiger", "IlfisPuck", "EmmentalRoar", "TigerTatze7", "Ilfis_Max"),
    "MAN": ("Quadrat_Adler", "Neckar_Nina", "AdlerHorst", "RheinPuck", "Mannem_Mo"),
    "USC": ("CollegePuck", "StarsStripes19", "Campus_Captain", "FrozenFourFan", "Selects_Sam"),
    "FHC": ("Gothenburg_Gus", "Frolunda_Freja", "WestCoastIce", "Scandi_Stick", "Hisingen_Hugo"),
    "ILV": ("Tampere_Tuuli", "Hakametsa_Hanna", "Lynx_Lauri", "Pyynikki_Puck", "IlvesForever"),
}
# Spread of the demo totals: one different total per demo fan, from low to high.
TOTAL_RANGE = (12, 98)
DEMO_TASK = "demo"
DEMO_DAY = "2026-01-01"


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
                    "nickname": NICKNAMES[short][position - 1], "team": team, "token": token,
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


def target_totals(count: int) -> list[int]:
    """`count` different totals across TOTAL_RANGE, shuffled the same way on every run."""
    low, high = TOTAL_RANGE
    values = [round(low + index * (high - low) / max(1, count - 1)) for index in range(count)]
    # A fixed interleave, so each team gets high and low fans rather than one block.
    return [values[(index * 7) % count] for index in range(count)] if count % 7 else values


def remove_legacy_demo_fans(connection: Connection, apply: bool) -> int:
    """Hand-made guest fans named Demo_... from before this script; accounts are never touched."""
    where = "nickname LIKE 'Demo\\_%' ESCAPE '\\' AND email_normalized IS NULL"
    if not apply:
        return int(connection.execute(text(f"SELECT COUNT(*) FROM fans WHERE {where}")).scalar_one())
    return connection.execute(text(f"DELETE FROM fans WHERE {where}")).rowcount


def spread_totals(connection: Connection, fan_ids: list[int], apply: bool) -> int:
    """Tops every demo fan up to a total no other demo fan has."""
    if not apply or not fan_ids:
        return 0
    if not connection.execute(text("SELECT to_regclass('public.daily_tasks')")).scalar():
        return 0
    connection.execute(text("DELETE FROM daily_tasks WHERE task = :task AND fan_id = ANY(:ids)"),
                       {"task": DEMO_TASK, "ids": fan_ids})
    sources = ["SELECT fan_id, points FROM answers", "SELECT fan_id, points FROM daily_tasks"]
    if connection.execute(text("SELECT to_regclass('public.predictions')")).scalar():
        sources.append("SELECT fan_id, points FROM predictions WHERE points IS NOT NULL")
    earned = dict(connection.execute(text(f"""
        SELECT fan_id, SUM(points) FROM ({" UNION ALL ".join(sources)}) earned
        WHERE fan_id = ANY(:ids) GROUP BY fan_id
    """), {"ids": fan_ids}).all())
    used: set[int] = set()
    topped = 0
    for fan_id, target in zip(fan_ids, target_totals(len(fan_ids))):
        current = int(earned.get(fan_id) or 0)
        total = max(target, current)
        while total in used:
            total += 1
        used.add(total)
        if total > current:
            connection.execute(text("""
                INSERT INTO daily_tasks (fan_id, task, day, points)
                VALUES (:fan_id, :task, CAST(:day AS DATE), :points)
            """), {"fan_id": fan_id, "task": DEMO_TASK, "day": DEMO_DAY, "points": total - current})
            topped += 1
    return topped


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

        legacy = remove_legacy_demo_fans(connection, apply)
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
        topped = spread_totals(connection, [int(fan_id) for _, fan_id in rows], apply)
        return {
            "status": "applied" if apply else "dry-run",
            "legacy_demo_fans_removed": legacy,
            "demo_fans": fan_result["fans"], "demo_answers": answers,
            "demo_duel_answers": duel_answers, "demo_totals_spread": topped,
        }


def main() -> None:
    parser = argparse.ArgumentParser(description="Seed clearly labelled Fan Quest demo fans and answers")
    parser.add_argument("--apply", action="store_true", help="write the demo records; default is dry-run")
    args = parser.parse_args()
    result = seed_demo_data(database_engine(), args.apply)
    print(" · ".join(f"{key}={value}" for key, value in result.items()))


if __name__ == "__main__":
    main()
