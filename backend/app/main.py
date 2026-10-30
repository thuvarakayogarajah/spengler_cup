"""Small API for the Fan Quest MVP.

The API never returns a round's solution before accepting an answer. Fans use
an opaque token returned at registration; only its SHA-256 hash is stored.
"""

from __future__ import annotations

import hashlib
import json
import os
import secrets
from functools import lru_cache
from pathlib import Path
from typing import Any, Literal

from fastapi import Depends, FastAPI, Header, HTTPException, Query
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field
from sqlalchemy import create_engine, text
from sqlalchemy.engine import Engine
from sqlalchemy.exc import IntegrityError

app = FastAPI(title="Hitsch Fan Quest API", version="0.1.0")

# Im Deployment-Image liegt hier der Vite-Build (siehe Dockerfile.web).
STATIC_DIR = Path(__file__).parent / "static"


@lru_cache(maxsize=1)
def get_engine() -> Engine:
    database_url = os.getenv("DATABASE_URL")
    if not database_url:
        raise HTTPException(status_code=503, detail="DATABASE_URL ist nicht konfiguriert")
    # Hoster (z.B. Render) liefern "postgresql://…"; SQLAlchemy braucht den psycopg-Treiber.
    if database_url.startswith(("postgres://", "postgresql://")):
        database_url = "postgresql+psycopg://" + database_url.split("://", 1)[1]
    return create_engine(database_url, pool_pre_ping=True)


class FanCreate(BaseModel):
    nickname: str = Field(min_length=1, max_length=40)
    team: str = Field(min_length=1, max_length=80)
    level: str = Field(pattern="^(beginner|expert)$")


class AnswerCreate(BaseModel):
    answer: dict[str, Any]


def require_fan(
    x_fan_token: str | None = Header(default=None), engine: Engine = Depends(get_engine)
) -> dict[str, Any]:
    if not x_fan_token:
        raise HTTPException(status_code=401, detail="X-Fan-Token fehlt")
    token_hash = hashlib.sha256(x_fan_token.encode()).hexdigest()
    with engine.connect() as connection:
        fan = connection.execute(
            text("SELECT fan_id, nickname, team, level FROM fans WHERE session_token_hash = :hash"),
            {"hash": token_hash},
        ).mappings().first()
    if fan is None:
        raise HTTPException(status_code=401, detail="Fan-Sitzung ungültig")
    return dict(fan)


@app.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok"}


@app.post("/api/v1/fans", status_code=201)
def create_fan(payload: FanCreate, engine: Engine = Depends(get_engine)) -> dict[str, Any]:
    token = secrets.token_urlsafe(32)
    token_hash = hashlib.sha256(token.encode()).hexdigest()
    with engine.begin() as connection:
        fan = connection.execute(
            text("""
                INSERT INTO fans (nickname, team, level, session_token_hash)
                VALUES (:nickname, :team, :level, :token_hash)
                RETURNING fan_id, nickname, team, level
            """),
            {**payload.model_dump(), "token_hash": token_hash},
        ).mappings().one()
    return {**dict(fan), "token": token}


@app.get("/api/v1/rounds/next")
def next_round(
    game_code: str = "K1",
    fan: dict[str, Any] = Depends(require_fan),
    engine: Engine = Depends(get_engine),
) -> dict[str, Any]:
    with engine.connect() as connection:
        row = connection.execute(
            text("""
                SELECT r.round_id, r.game_code, r.level, r.period, r.question
                FROM rounds r
                WHERE r.game_code = :game_code AND r.level = :level
                  AND (r.closes_at IS NULL OR r.closes_at > now())
                  AND NOT EXISTS (
                      SELECT 1 FROM answers a
                      WHERE a.fan_id = :fan_id AND a.round_id = r.round_id
                  )
                ORDER BY r.round_id
                LIMIT 1
            """),
            {"game_code": game_code, "level": fan["level"], "fan_id": fan["fan_id"]},
        ).mappings().first()
    if row is None:
        raise HTTPException(status_code=404, detail="Keine offene Runde verfügbar")
    result = dict(row)
    if isinstance(result["question"], str):
        result["question"] = json.loads(result["question"])
    return result


@app.post("/api/v1/rounds/{round_id}/answers")
def submit_answer(
    round_id: int,
    payload: AnswerCreate,
    fan: dict[str, Any] = Depends(require_fan),
    engine: Engine = Depends(get_engine),
) -> dict[str, Any]:
    try:
        with engine.begin() as connection:
            round_row = connection.execute(
                text("""
                    SELECT solution, level, closes_at
                    FROM rounds WHERE round_id = :round_id FOR UPDATE
                """),
                {"round_id": round_id},
            ).mappings().first()
            if round_row is None:
                raise HTTPException(status_code=404, detail="Runde nicht gefunden")
            if round_row["level"] != fan["level"]:
                raise HTTPException(status_code=403, detail="Runde passt nicht zum Fan-Level")
            if round_row["closes_at"] is not None:
                still_open = connection.execute(
                    text("SELECT :closes_at > now()"), {"closes_at": round_row["closes_at"]}
                ).scalar_one()
                if not still_open:
                    raise HTTPException(status_code=409, detail="Antwortfrist abgelaufen")

            solution = round_row["solution"]
            if isinstance(solution, str):
                solution = json.loads(solution)
            # K1 accepts {"is_goal": true|false}; other games can use exact JSON answers.
            expected = {"is_goal": solution["is_goal"]} if "is_goal" in payload.answer else solution
            correct = payload.answer == expected
            points = 10 if correct else 2
            connection.execute(
                text("""
                    INSERT INTO answers (fan_id, round_id, answer, points)
                    VALUES (:fan_id, :round_id, CAST(:answer AS jsonb), :points)
                """),
                {
                    "fan_id": fan["fan_id"],
                    "round_id": round_id,
                    "answer": json.dumps(payload.answer),
                    "points": points,
                },
            )
    except IntegrityError as exc:
        raise HTTPException(status_code=409, detail="Für diese Runde wurde schon geantwortet") from exc

    return {
        "correct": correct,
        "points": points,
        "solution": solution,
        "message": "Richtig!" if correct else "Leider falsch.",
    }


@app.get("/api/v1/leaderboard/teams")
def team_leaderboard(engine: Engine = Depends(get_engine)) -> list[dict[str, Any]]:
    with engine.connect() as connection:
        rows = connection.execute(text("""
            SELECT f.team, COUNT(DISTINCT f.fan_id) AS participants,
                   ROUND(AVG(COALESCE(a.total_points, 0)), 1) AS avg_points
            FROM fans f
            LEFT JOIN (SELECT fan_id, SUM(points) AS total_points FROM answers GROUP BY fan_id) a
              USING (fan_id)
            GROUP BY f.team ORDER BY avg_points DESC, f.team
        """)).mappings().all()
    return [dict(row) for row in rows]


@app.get("/api/v1/leaderboard/teams/{team}/top")
def team_top_fans(team: str, engine: Engine = Depends(get_engine)) -> list[dict[str, Any]]:
    with engine.connect() as connection:
        rows = connection.execute(text("""
            SELECT f.nickname, f.team, COALESCE(SUM(a.points), 0) AS points
            FROM fans f LEFT JOIN answers a USING (fan_id)
            WHERE f.team = :team
            GROUP BY f.fan_id, f.nickname, f.team
            ORDER BY points DESC, f.nickname LIMIT 20
        """), {"team": team}).mappings().all()
    return [dict(row) for row in rows]


@app.get("/api/v1/players")
def players(
    team: str | None = None, engine: Engine = Depends(get_engine)
) -> list[dict[str, Any]]:
    with engine.connect() as connection:
        rows = connection.execute(text("""
            SELECT player_id, full_name, jersey_number, team_name, shot_attempts,
                   shots_on_goal, goals, assists, points, xg_total
            FROM player_stats
            WHERE CAST(:team AS TEXT) IS NULL OR team_name = :team
            ORDER BY points DESC, goals DESC, shots_on_goal DESC, full_name
        """), {"team": team}).mappings().all()
    return [dict(row) for row in rows]


@app.get("/api/v1/replay/match")
def replay_match(engine: Engine = Depends(get_engine)) -> dict[str, Any]:
    with engine.connect() as connection:
        row = connection.execute(text("""
            SELECT match_id, match_date, home_team_name, away_team_name
            FROM replay_match_info WHERE match_id = 1
        """)).mappings().first()
    if row is None:
        raise HTTPException(status_code=404, detail="Noch kein Replay-Match importiert")
    return dict(row)


@app.get("/api/v1/replay/players")
def replay_players(
    team: Literal["Home", "Away"] | None = None,
    engine: Engine = Depends(get_engine),
) -> list[dict[str, Any]]:
    with engine.connect() as connection:
        rows = connection.execute(text("""
            SELECT player_id, team, full_name, jersey_number, stats_player_id
            FROM replay_players
            WHERE CAST(:team AS TEXT) IS NULL OR team = :team
            ORDER BY team, player_id
        """), {"team": team}).mappings().all()
    return [dict(row) for row in rows]


class ReplayWindow:
    """Inclusive time range and exclusive cursor for chronological replay pages."""

    def __init__(
        self,
        from_timestamp_ms: int | None = Query(default=None, ge=0, le=2**63 - 1),
        to_timestamp_ms: int | None = Query(default=None, ge=0, le=2**63 - 1),
        after_timestamp_ms: int | None = Query(default=None, ge=0, le=2**63 - 1),
        after_event_index: int | None = Query(default=None, ge=0, le=2**31 - 1),
        limit: int = Query(default=200, ge=1, le=1000),
    ) -> None:
        if (after_timestamp_ms is None) != (after_event_index is None):
            raise HTTPException(status_code=422, detail="Beide Cursor-Felder sind erforderlich")
        if (
            from_timestamp_ms is not None
            and to_timestamp_ms is not None
            and from_timestamp_ms > to_timestamp_ms
        ):
            raise HTTPException(status_code=422, detail="Ungültiger Replay-Zeitbereich")
        self.limit = limit
        self.parameters = {
            "from_timestamp_ms": from_timestamp_ms,
            "to_timestamp_ms": to_timestamp_ms,
            "after_timestamp_ms": after_timestamp_ms,
            "after_event_index": after_event_index,
            "fetch_limit": limit + 1,
        }


def _replay_page(
    source: Literal["replay_frames", "replay_timeline"], window: ReplayWindow, engine: Engine
) -> dict[str, Any]:
    # source is an internal table/view name; all client values are bound parameters.
    with engine.connect() as connection:
        rows = connection.execute(text(f"""
            SELECT * FROM {source}
            WHERE (CAST(:from_timestamp_ms AS BIGINT) IS NULL OR timestamp_ms >= :from_timestamp_ms)
              AND (CAST(:to_timestamp_ms AS BIGINT) IS NULL OR timestamp_ms <= :to_timestamp_ms)
              AND (CAST(:after_timestamp_ms AS BIGINT) IS NULL
                   OR timestamp_ms > :after_timestamp_ms
                   OR (timestamp_ms = :after_timestamp_ms AND event_index > :after_event_index))
            ORDER BY timestamp_ms, event_index
            LIMIT :fetch_limit
        """), window.parameters).mappings().all()
    items = [dict(row) for row in rows[:window.limit]]
    for item in items:
        if isinstance(item.get("players"), str):
            item["players"] = json.loads(item["players"])
    next_cursor = None
    if len(rows) > window.limit:
        last = items[-1]
        next_cursor = {
            "after_timestamp_ms": last["timestamp_ms"],
            "after_event_index": last["event_index"],
        }
    return {"items": items, "next_cursor": next_cursor}


@app.get("/api/v1/replay/frames")
def replay_frames(
    window: ReplayWindow = Depends(), engine: Engine = Depends(get_engine)
) -> dict[str, Any]:
    return _replay_page("replay_frames", window, engine)


@app.get("/api/v1/replay/timeline")
def replay_timeline(
    window: ReplayWindow = Depends(), engine: Engine = Depends(get_engine)
) -> dict[str, Any]:
    return _replay_page("replay_timeline", window, engine)


# Muss zuletzt stehen: der Catch-all würde sonst die API-Routen verdecken.
if (STATIC_DIR / "index.html").exists():
    app.mount("/assets", StaticFiles(directory=STATIC_DIR / "assets"), name="assets")

    @app.get("/{path:path}", include_in_schema=False)
    def frontend(path: str) -> FileResponse:
        if path.startswith("api/"):
            raise HTTPException(status_code=404, detail="Not Found")
        file = (STATIC_DIR / path).resolve()
        if path and file.is_file() and file.is_relative_to(STATIC_DIR.resolve()):
            return FileResponse(file)
        # BrowserRouter: unbekannte Pfade gehören dem React-Router.
        return FileResponse(STATIC_DIR / "index.html")

else:

    @app.get("/", include_in_schema=False)
    def service_info() -> dict[str, str]:
        return {"service": "Hitsch Fan Quest API", "docs": "/docs", "frontend": "../frontend"}
