"""Small API for the Fan Quest MVP.

The API never returns a round's solution before accepting an answer. Fans use
an opaque token returned at registration; only its SHA-256 hash is stored.
"""

from __future__ import annotations

import hashlib
import json
import os
import re
import secrets
from collections.abc import Awaitable, Callable
from pathlib import Path
from typing import Any, Literal
from urllib.parse import urlsplit

from fastapi import Depends, FastAPI, HTTPException, Query, Request, Response
from fastapi.responses import FileResponse, JSONResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field
from sqlalchemy import text
from sqlalchemy.engine import Engine
from sqlalchemy.exc import IntegrityError

from .auth import optional_fan, registered_fan
from .auth import router as auth_router
from .database import get_engine
from .email_verification import router as email_verification_router
from .google_sso import router as google_router

app = FastAPI(title="Hitsch Fan Quest API", version="0.1.0")
app.include_router(auth_router, prefix="/api/v1")  # → /api/v1/auth/login usw.
app.include_router(email_verification_router, prefix="/api/v1")
app.include_router(google_router, prefix="/api/v1")

# Im Deployment-Image liegt hier der Vite-Build (siehe Dockerfile.web).
STATIC_DIR = Path(__file__).parent / "static"
# K1-Videoclips; die Dateinamen enthalten das Ergebnis und werden nie direkt ausgeliefert.
CLIPS_DIR = Path(os.getenv("CLIPS_DIR", Path(__file__).resolve().parents[2] / "assets" / "clips"))
CLIP_SCENE_PATTERN = re.compile(r"p\d_\d{4}_[a-z]+")

UNSAFE_METHODS = {"POST", "PUT", "PATCH", "DELETE"}
# Zusätzliche erlaubte Herkünfte, kommagetrennt, z.B. "https://fanquest.example.ch".
EXTRA_ALLOWED_ORIGINS = {
    origin.strip() for origin in os.getenv("ALLOWED_ORIGINS", "").split(",") if origin.strip()
}


def _is_trusted_origin(origin: str, request: Request) -> bool:
    if origin in EXTRA_ALLOWED_ORIGINS:
        return True
    # Gleiche Seite: Origin-Host entspricht dem Host, an den der Browser den Request schickt.
    return urlsplit(origin).netloc == request.headers.get("host")


@app.middleware("http")
async def reject_cross_site_writes(
    request: Request, call_next: Callable[[Request], Awaitable[Response]]
) -> Response:
    """CSRF-Schutz: Browser senden bei schreibenden Requests immer einen Origin-Header.

    Fehlt er, kommt der Request nicht von einer fremden Webseite (z.B. curl oder Tests).
    """
    if request.method in UNSAFE_METHODS and request.url.path.startswith("/api/"):
        origin = request.headers.get("origin")
        if origin is not None and not _is_trusted_origin(origin, request):
            return JSONResponse(
                status_code=403, content={"detail": "Cross-origin request not allowed"}
            )
    return await call_next(request)


class FanCreate(BaseModel):
    nickname: str = Field(min_length=1, max_length=40)
    team: str = Field(min_length=1, max_length=80)
    level: str = Field(pattern="^(beginner|expert)$")


class AnswerCreate(BaseModel):
    answer: dict[str, Any]


# K2: points by deviation in km/h, the same for beginners and experts. Further off: no points.
TEMPO_POINTS = ((5, 10), (10, 7), (20, 4))
TEMPO_MISS_POINTS = 0


def tempo_points(deviation_kmh: float) -> int:
    for max_deviation, points in TEMPO_POINTS:
        if deviation_kmh <= max_deviation:
            return points
    return TEMPO_MISS_POINTS


# K1: beginners call goal or no goal; experts call the exact outcome (ShotResult in the pipeline).
K1_OUTCOMES = ("Goal", "Saved", "Blocked", "Missed")


def _k1_correct(answer: dict[str, Any], solution: dict[str, Any], level: str) -> bool:
    if level == "expert":
        outcome = answer.get("shot_result")
        if set(answer) != {"shot_result"} or outcome not in K1_OUTCOMES:
            raise HTTPException(
                status_code=422, detail=f"Answer must be one of: {', '.join(K1_OUTCOMES)}"
            )
        return outcome == solution["shot_result"]
    if set(answer) != {"is_goal"} or not isinstance(answer["is_goal"], bool):
        raise HTTPException(status_code=422, detail='Answer must be {"is_goal": true|false}')
    return answer["is_goal"] == solution["is_goal"]


def _tempo_guess(answer: dict[str, Any], question: dict[str, Any]) -> float:
    guess = answer.get("speed_kmh")
    scale = question["scale"]
    # bool is an int in Python and would otherwise count as a valid guess.
    if (
        set(answer) != {"speed_kmh"}
        or isinstance(guess, bool)
        or not isinstance(guess, int | float)
        or not scale["min"] <= guess <= scale["max"]
    ):
        raise HTTPException(
            status_code=422,
            detail=f"Guess must be between {scale['min']} and {scale['max']} km/h",
        )
    return float(guess)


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
    skip: int = Query(default=0, ge=0),
    # Visitors who only watch have no fan row; they bring their level and a shuffle seed.
    level: str = Query(default="beginner", pattern="^(beginner|expert)$"),
    seed: str = Query(default="", max_length=64),
    fan: dict[str, Any] | None = Depends(optional_fan),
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
                -- Shuffled per fan: fans see the scenes in different orders, but a reload
                -- keeps the same next scene instead of drawing a new one.
                ORDER BY md5(CAST(r.round_id AS text) || ':' || :order_key)
                LIMIT 1 OFFSET :skip
            """),
            # Guests never answer, so they page through the scenes; fans must answer to move on.
            {
                "game_code": game_code,
                "level": fan["level"] if fan else level,
                "fan_id": fan["fan_id"] if fan else None,
                "order_key": str(fan["fan_id"]) if fan else f"watch:{seed}",
                "skip": skip if fan is None or not fan.get("registered") else 0,
            },
        ).mappings().first()
    if row is None:
        raise HTTPException(status_code=404, detail="No open round available")
    result = dict(row)
    if isinstance(result["question"], str):
        result["question"] = json.loads(result["question"])
    return result


@app.post("/api/v1/rounds/{round_id}/answers")
def submit_answer(
    round_id: int,
    payload: AnswerCreate,
    fan: dict[str, Any] = Depends(registered_fan),
    engine: Engine = Depends(get_engine),
) -> dict[str, Any]:
    try:
        with engine.begin() as connection:
            round_row = connection.execute(
                text("""
                    SELECT game_code, question, solution, level, closes_at
                    FROM rounds WHERE round_id = :round_id FOR UPDATE
                """),
                {"round_id": round_id},
            ).mappings().first()
            if round_row is None:
                raise HTTPException(status_code=404, detail="Round not found")
            if round_row["level"] != fan["level"]:
                raise HTTPException(status_code=403, detail="Round does not match the fan's level")
            if round_row["closes_at"] is not None:
                still_open = connection.execute(
                    text("SELECT :closes_at > now()"), {"closes_at": round_row["closes_at"]}
                ).scalar_one()
                if not still_open:
                    raise HTTPException(status_code=409, detail="Answer deadline has passed")

            solution = round_row["solution"]
            if isinstance(solution, str):
                solution = json.loads(solution)
            deviation = None
            if round_row["game_code"] == "K2":
                question = round_row["question"]
                if isinstance(question, str):
                    question = json.loads(question)
                guess = _tempo_guess(payload.answer, question)
                deviation = round(abs(guess - solution["shot_speed_kmh"]), 1)
                points = tempo_points(deviation)
                correct = points == TEMPO_POINTS[0][1]
            elif round_row["game_code"] == "K1":
                correct = _k1_correct(payload.answer, solution, round_row["level"])
                points = 10 if correct else 2
            else:
                # Other games can use exact JSON answers.
                correct = payload.answer == solution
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
        raise HTTPException(status_code=409, detail="This round has already been answered") from exc

    result = {
        "correct": correct,
        "points": points,
        "solution": solution,
        "message": "Correct!" if correct else "Sorry, wrong.",
    }
    if deviation is not None:
        result["deviation_kmh"] = deviation
        result["message"] = f"{deviation:g} km/h off."
    return result


def _clip_response(
    round_id: int, kind: Literal["frage", "aufloesung"], fan_id: int | None, level: str, engine: Engine
) -> FileResponse:
    with engine.connect() as connection:
        row = connection.execute(
            text("""
                SELECT r.level, r.solution,
                       EXISTS (SELECT 1 FROM answers a
                               WHERE a.round_id = r.round_id AND a.fan_id = :fan_id) AS answered
                FROM rounds r WHERE r.round_id = :round_id
            """),
            {"round_id": round_id, "fan_id": fan_id},
        ).mappings().first()
    if row is None or row["level"] != level:
        raise HTTPException(status_code=404, detail="Round not found")
    solution = row["solution"]
    if isinstance(solution, str):
        solution = json.loads(solution)
    scene = solution.get("clip_scene")
    if not isinstance(scene, str) or not CLIP_SCENE_PATTERN.fullmatch(scene):
        raise HTTPException(status_code=404, detail="No clip for this round")
    if kind == "aufloesung" and not row["answered"]:
        raise HTTPException(status_code=403, detail="Reveal only after answering")
    # K2 asks for the speed, not the outcome, so its question clip shows the whole shot.
    if kind == "frage" and solution.get("question_clip") == "aufloesung":
        kind = "aufloesung"
    path = CLIPS_DIR / f"{scene}_{kind}.mp4"
    if not path.is_file():
        raise HTTPException(status_code=404, detail="No clip for this round")
    # Ohne filename: kein Content-Disposition-Header, der den Dateinamen verraten würde.
    return FileResponse(path, media_type="video/mp4", headers={"Cache-Control": "private"})


@app.get("/api/v1/rounds/{round_id}/clip", response_class=FileResponse)
def round_clip(
    round_id: int,
    level: str = Query(default="beginner", pattern="^(beginner|expert)$"),
    fan: dict[str, Any] | None = Depends(optional_fan),
    engine: Engine = Depends(get_engine),
) -> FileResponse:
    """Frage-Clip: endet vor dem Ergebnis und hat keinen Ton. Also open to visitors who watch."""
    if fan is None:
        return _clip_response(round_id, "frage", None, level, engine)
    return _clip_response(round_id, "frage", fan["fan_id"], fan["level"], engine)


@app.get("/api/v1/rounds/{round_id}/reveal", response_class=FileResponse)
def round_reveal(
    round_id: int,
    fan: dict[str, Any] = Depends(registered_fan),
    engine: Engine = Depends(get_engine),
) -> FileResponse:
    """Auflösungs-Clip: erst, nachdem der Fan diese Runde beantwortet hat."""
    return _clip_response(round_id, "aufloesung", fan["fan_id"], fan["level"], engine)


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
    return _top_fans(engine, team)


@app.get("/api/v1/leaderboard/fans/top")
def overall_top_fans(engine: Engine = Depends(get_engine)) -> list[dict[str, Any]]:
    return _top_fans(engine)


def _top_fans(engine: Engine, team: str | None = None) -> list[dict[str, Any]]:
    with engine.connect() as connection:
        rows = connection.execute(text("""
            SELECT f.nickname, f.team, COALESCE(SUM(a.points), 0) AS points
            FROM fans f LEFT JOIN answers a USING (fan_id)
            WHERE CAST(:team AS TEXT) IS NULL OR f.team = :team
            GROUP BY f.fan_id, f.nickname, f.team
            ORDER BY points DESC, f.nickname, f.fan_id LIMIT 10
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
        raise HTTPException(status_code=404, detail="No replay match imported yet")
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
            raise HTTPException(status_code=422, detail="Both cursor fields are required")
        if (
            from_timestamp_ms is not None
            and to_timestamp_ms is not None
            and from_timestamp_ms > to_timestamp_ms
        ):
            raise HTTPException(status_code=422, detail="Invalid replay time range")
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
