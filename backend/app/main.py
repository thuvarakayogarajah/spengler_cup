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
import statistics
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

from .apertus_chat import router as chat_router
from .auth import optional_fan, registered_fan
from .auth import router as auth_router
from .daily import router as daily_router
from .fan_duel_battles import router as fan_duel_router
from .database import get_engine
from .fan_points import FAN_POINTS
from .predictions import admin_router as predictions_admin_router
from .predictions import router as predictions_router
from .supabase_auth import router as supabase_router

app = FastAPI(title="Hitsch Fan Quest API", version="0.1.0")
app.include_router(auth_router, prefix="/api/v1")  # → /api/v1/auth/me, /auth/logout usw.
app.include_router(supabase_router, prefix="/api/v1")  # → /api/v1/auth/session, /auth/config
app.include_router(predictions_router, prefix="/api/v1")
app.include_router(daily_router, prefix="/api/v1")  # → /api/v1/daily (Today on the home page)
app.include_router(fan_duel_router, prefix="/api/v1")  # → /api/v1/fan-duel (player battles)
app.include_router(predictions_admin_router, prefix="/api/v1")
app.include_router(chat_router, prefix="/api/v1")  # → POST /api/v1/chat (Apertus fan chatbot)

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
K1_HIT_POINTS = 10
# A wrong call earns nothing: points reward right calls, not taking part.
K1_MISS_POINTS = 0

# L2: a team needs this many players before its average counts; one duel has 5 scenes per level.
MIN_DUEL_PLAYERS = 5
DUEL_SCENES = 5
DUEL_TOP_FANS = 20

# L3: points per card in the right place, plus a bonus for the whole order
# (five cards: 2 to 10 points, a perfect order 16).
CHRONICLE_CARD_POINTS = 2
CHRONICLE_PERFECT_BONUS = 6


def chronicle_points(placed_right: list[bool]) -> int:
    points = CHRONICLE_CARD_POINTS * sum(placed_right)
    return points + CHRONICLE_PERFECT_BONUS if all(placed_right) else points


# L1 and K3: points per right answer in the period quiz and the rule flash; a wrong one
# earns nothing.
QUIZ_HIT_POINTS = 10


def _quiz_choice(answer: dict[str, Any], question: dict[str, Any]) -> str:
    choice = answer.get("choice")
    if set(answer) != {"choice"} or choice not in {option["id"] for option in question["options"]}:
        raise HTTPException(
            status_code=422, detail='Answer must be {"choice": "<option id>"} of this question'
        )
    return choice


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


def _chronicle_order(answer: dict[str, Any], question: dict[str, Any]) -> list[str]:
    order = answer.get("order")
    card_ids = [card["card_id"] for card in question["cards"]]
    # Every card exactly once: no card left out, none placed twice.
    if (
        set(answer) != {"order"}
        or not isinstance(order, list)
        or not all(isinstance(card_id, str) for card_id in order)
        or sorted(order) != sorted(card_ids)
    ):
        raise HTTPException(
            status_code=422, detail='Answer must be {"order": [...]} with every card exactly once'
        )
    return order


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
    # L1 and L3 in the break: the quiz or chronicle of the period that just ended.
    period: int | None = Query(default=None, ge=1, le=5),
    fan: dict[str, Any] | None = Depends(optional_fan),
    engine: Engine = Depends(get_engine),
) -> dict[str, Any]:
    with engine.connect() as connection:
        row = connection.execute(
            text("""
                SELECT r.round_id, r.game_code, r.level, r.period, r.question
                FROM rounds r
                WHERE r.game_code = :game_code AND r.level = :level
                  AND (CAST(:period AS INTEGER) IS NULL OR r.period = :period)
                  AND (r.closes_at IS NULL OR r.closes_at > now())
                  AND NOT EXISTS (
                      SELECT 1 FROM answers a
                      WHERE a.fan_id = :fan_id AND a.round_id = r.round_id
                  )
                -- L1 and L3 follow the game: the round after period 1 comes before the one
                -- after period 2, and L1 asks its questions in their position. Other games
                -- have no order (NULL) and are only shuffled: per fan, but a reload keeps
                -- the same next scene instead of drawing a new one.
                ORDER BY CASE WHEN r.game_code IN ('L1', 'L3') THEN r.period END,
                         CASE WHEN r.game_code = 'L1'
                              THEN CAST(r.question ->> 'position' AS INTEGER) END,
                         md5(CAST(r.round_id AS text) || ':' || :order_key)
                LIMIT 1 OFFSET :skip
            """),
            # Guests never answer, so they page through the scenes; fans must answer to move on.
            {
                "game_code": game_code,
                "period": period,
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

            # L2 rounds belong to a duel; the server looks it up, the client never sends it.
            session_id = None
            if round_row["game_code"] == "L2":
                session_id = _open_duel_for_round(connection, round_id)

            solution = round_row["solution"]
            if isinstance(solution, str):
                solution = json.loads(solution)
            question = round_row["question"]
            if isinstance(question, str):
                question = json.loads(question)
            deviation = None
            placed_right = None
            if round_row["game_code"] == "K2":
                guess = _tempo_guess(payload.answer, question)
                deviation = round(abs(guess - solution["shot_speed_kmh"]), 1)
                points = tempo_points(deviation)
                correct = points == TEMPO_POINTS[0][1]
            elif round_row["game_code"] == "L3":
                order = _chronicle_order(payload.answer, question)
                placed_right = [
                    given == right
                    for given, right in zip(order, solution["order"], strict=True)
                ]
                points = chronicle_points(placed_right)
                correct = all(placed_right)
            elif round_row["game_code"] in ("L1", "K3"):
                correct = _quiz_choice(payload.answer, question) == solution["correct"]
                points = QUIZ_HIT_POINTS if correct else 0
            elif round_row["game_code"] in ("K1", "L2"):
                # The fan duel plays K1 scenes with the same answers and points.
                correct = _k1_correct(payload.answer, solution, round_row["level"])
                points = K1_HIT_POINTS if correct else K1_MISS_POINTS
            else:
                # Other games can use exact JSON answers.
                correct = payload.answer == solution
                points = K1_HIT_POINTS if correct else K1_MISS_POINTS
            connection.execute(
                text("""
                    INSERT INTO answers (fan_id, round_id, session_id, answer, points)
                    VALUES (:fan_id, :round_id, :session_id, CAST(:answer AS jsonb), :points)
                """),
                {
                    "fan_id": fan["fan_id"],
                    "round_id": round_id,
                    "session_id": session_id,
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
    if placed_right is not None:
        # Per position of the fan's order: did that card belong there?
        result["placed_right"] = placed_right
        result["message"] = f"{sum(placed_right)} of {len(placed_right)} cards in the right place."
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


# Rankings. Equal points share a place and the next place is skipped (1, 2, 2, 4), as in
# sport: a fan is never behind someone with the same points because of their name. "tied"
# marks a shared place, so the page can show "=2".
FAN_TOTALS = f"""
    SELECT f.fan_id, f.nickname, f.team, COALESCE(a.total_points, 0) AS points
    FROM fans f LEFT JOIN ({FAN_POINTS}) a USING (fan_id)
"""


def _with_places(rows: list[dict[str, Any]], key: str) -> list[dict[str, Any]]:
    """Adds place and tied to rows already sorted best first by `key`."""
    placed: list[dict[str, Any]] = []
    for index, row in enumerate(rows):
        same = placed[-1]["place"] if placed and placed[-1][key] == row[key] else index + 1
        placed.append({**row, "place": same})
    counts: dict[Any, int] = {}
    for row in placed:
        counts[row[key]] = counts.get(row[key], 0) + 1
    return [{**row, "tied": counts[row[key]] > 1} for row in placed]


def _standing(points: int, pool: list[int]) -> dict[str, Any]:
    """A fan's place among `pool` (every fan's points, the fan included) and the gap upwards."""
    higher = [other for other in pool if other > points]
    ahead = None
    if higher:
        # The next score above: reaching it means sharing that place.
        target = min(higher)
        ahead = {
            "place": sum(other > target for other in pool) + 1,
            "points_needed": target - points,
        }
    return {
        "place": len(higher) + 1,
        "tied": sum(other == points for other in pool) > 1,
        "of": len(pool),
        "ahead": ahead,
    }


@app.get("/api/v1/leaderboard/teams")
def team_leaderboard(engine: Engine = Depends(get_engine)) -> list[dict[str, Any]]:
    with engine.connect() as connection:
        # Challenge answers, daily tasks and scored predictions all count (see fan_points).
        rows = connection.execute(text(f"""
            SELECT f.team, COUNT(*) AS participants,
                   ROUND(AVG(COALESCE(a.total_points, 0)), 1) AS avg_points
            FROM fans f LEFT JOIN ({FAN_POINTS}) a USING (fan_id)
            GROUP BY f.team
            ORDER BY avg_points DESC, participants DESC, f.team
        """)).mappings().all()
    # PostgreSQL's ROUND gives a decimal, which JSON would send as text: send a number.
    teams = [{**row, "participants": int(row["participants"]), "avg_points": float(row["avg_points"])}
             for row in rows]
    # The same average shares a place; more fans behind it are listed first.
    return _with_places(teams, "avg_points")


@app.get("/api/v1/leaderboard/teams/{team}/top")
def team_top_fans(team: str, engine: Engine = Depends(get_engine)) -> list[dict[str, Any]]:
    return _top_fans(engine, team)


@app.get("/api/v1/leaderboard/fans/top")
def overall_top_fans(engine: Engine = Depends(get_engine)) -> list[dict[str, Any]]:
    return _top_fans(engine)


@app.get("/api/v1/leaderboard/me")
def my_standing(
    fan: dict[str, Any] = Depends(registered_fan),
    engine: Engine = Depends(get_engine),
) -> dict[str, Any]:
    """Where the signed-in fan stands: overall and in their team, with the gap to the place above."""
    with engine.connect() as connection:
        rows = connection.execute(text(f"""
            SELECT f.fan_id, f.team, COALESCE(a.total_points, 0) AS points
            FROM fans f LEFT JOIN ({FAN_POINTS}) a USING (fan_id)
        """)).mappings().all()
    points = next((int(row["points"]) for row in rows if row["fan_id"] == fan["fan_id"]), 0)
    everyone = [int(row["points"]) for row in rows]
    team = [int(row["points"]) for row in rows if row["team"] == fan["team"]]
    return {
        "nickname": fan["nickname"],
        "team": fan["team"],
        "points": points,
        "overall": _standing(points, everyone),
        "in_team": _standing(points, team),
    }


@app.get("/api/v1/quiz/periods/{period}/summary")
def period_quiz_summary(
    period: int,
    fan: dict[str, Any] = Depends(registered_fan),
    engine: Engine = Depends(get_engine),
) -> dict[str, Any]:
    """The fan's L1 result for one period, the team's place and how the other fans did.

    A fan who stopped halfway still gets a summary of the questions answered so far.
    """
    params = {"period": period, "level": fan["level"], "fan_id": fan["fan_id"]}
    with engine.connect() as connection:
        questions = connection.execute(text("""
            SELECT COUNT(*) FROM rounds
            WHERE game_code = 'L1' AND period = :period AND level = :level
        """), params).scalar_one()
        if not questions:
            raise HTTPException(status_code=404, detail="No period quiz for this period")
        # Everyone who answered at least one question of this quiz, on the same level.
        scores = connection.execute(text("""
            SELECT a.fan_id, SUM(a.points) AS points, COUNT(*) AS answered,
                   SUM(CASE WHEN a.points > 0 THEN 1 ELSE 0 END) AS right_answers
            FROM answers a JOIN rounds r USING (round_id)
            WHERE r.game_code = 'L1' AND r.period = :period AND r.level = :level
            GROUP BY a.fan_id
        """), params).mappings().all()
    standings = team_leaderboard(engine)

    mine = next((row for row in scores if row["fan_id"] == fan["fan_id"]), None)
    points = int(mine["points"]) if mine else 0
    others = [int(row["points"]) for row in scores if row["fan_id"] != fan["fan_id"]]
    team_place = next((row["place"] for row in standings if row["team"] == fan["team"]), None)
    return {
        "period": period,
        "level": fan["level"],
        "questions": questions,
        "answered": int(mine["answered"]) if mine else 0,
        "right_answers": int(mine["right_answers"]) if mine else 0,
        "points": points,
        "max_points": questions * QUIZ_HIT_POINTS,
        "team": fan["team"],
        "team_place": team_place,
        "teams": len(standings),
        "other_fans": len(others),
        # None while nobody else has played: there is no one to compare with yet.
        "others_avg_points": round(statistics.fmean(others), 1) if others else None,
        "better_than_share": (
            round(sum(other < points for other in others) / len(others), 2) if others else None
        ),
    }


def _top_fans(engine: Engine, team: str | None = None) -> list[dict[str, Any]]:
    """The ten best fans with their place and how many challenges they played; within a shared
    place the order is only by name. Played counts answers, daily tasks and scored predictions;
    the demo seed's top-up row (task 'demo') is not a challenge."""
    with engine.connect() as connection:
        rows = connection.execute(text(f"""
            SELECT nickname, team, points, place, ties > 1 AS tied, COALESCE(p.played, 0) AS played FROM (
                SELECT fan_id, nickname, team, points,
                       RANK() OVER (ORDER BY points DESC) AS place,
                       COUNT(*) OVER (PARTITION BY points) AS ties
                FROM ({FAN_TOTALS}) totals
                WHERE CAST(:team AS TEXT) IS NULL OR team = :team
            ) ranked
            LEFT JOIN (
                SELECT fan_id, COUNT(*) AS played FROM (
                    SELECT fan_id FROM answers
                    UNION ALL SELECT fan_id FROM daily_tasks WHERE task <> 'demo'
                    UNION ALL SELECT fan_id FROM predictions WHERE points IS NOT NULL
                ) games GROUP BY fan_id
            ) p USING (fan_id)
            ORDER BY place, nickname, fan_id LIMIT 10
        """), {"team": team}).mappings().all()
    return [{**dict(row), "tied": bool(row["tied"]), "played": int(row["played"])} for row in rows]


# CURRENT_TIMESTAMP instead of now(): the same SQL then also runs in the SQLite tests.
DUEL_COLUMNS = """
    session_id, team_left, team_right, opens_at, closes_at,
    opens_at <= CURRENT_TIMESTAMP AS started, closes_at > CURRENT_TIMESTAMP AS is_open
"""


def _duel(connection: Any, session_id: int) -> dict[str, Any]:
    row = connection.execute(
        text(f"SELECT {DUEL_COLUMNS} FROM duel_sessions WHERE session_id = :session_id"),
        {"session_id": session_id},
    ).mappings().first()
    if row is None or not row["started"]:
        raise HTTPException(status_code=404, detail="Duel not found")
    return {**row, "started": True, "is_open": bool(row["is_open"])}


def _open_duel_for_round(connection: Any, round_id: int) -> int:
    session_id = connection.execute(
        text("SELECT session_id FROM duel_rounds WHERE round_id = :round_id"),
        {"round_id": round_id},
    ).scalar()
    if session_id is None:
        raise HTTPException(status_code=404, detail="Round is not part of a duel")
    duel = connection.execute(
        text(f"SELECT {DUEL_COLUMNS} FROM duel_sessions WHERE session_id = :session_id"),
        {"session_id": session_id},
    ).mappings().one()
    if not duel["started"]:
        raise HTTPException(status_code=409, detail="The duel has not started yet")
    if not duel["is_open"]:
        raise HTTPException(status_code=409, detail="The duel is over")
    return session_id


def _duel_fans(connection: Any, duel: dict[str, Any]) -> list[dict[str, Any]]:
    """Duel points per fan of the two teams, best first; ties go to whoever got there first."""
    rows = connection.execute(text("""
        SELECT f.fan_id, f.nickname, f.team, SUM(a.points) AS points, COUNT(*) AS answered,
               SUM(CASE WHEN a.points = :hit THEN 1 ELSE 0 END) AS hits,
               MAX(a.answered_at) AS reached_at
        FROM answers a JOIN fans f ON f.fan_id = a.fan_id
        WHERE a.session_id = :session_id AND f.team IN (:left, :right)
        GROUP BY f.fan_id, f.nickname, f.team
        ORDER BY points DESC, reached_at, f.fan_id
    """), {
        "session_id": duel["session_id"], "hit": K1_HIT_POINTS,
        "left": duel["team_left"], "right": duel["team_right"],
    }).mappings().all()
    return [dict(row) for row in rows]


def _team_standing(team: str, side: str, fans: list[dict[str, Any]]) -> dict[str, Any]:
    enough = len(fans) >= MIN_DUEL_PLAYERS
    standing: dict[str, Any] = {
        "team": team, "side": side, "participants": len(fans), "enough_players": enough,
        "avg_points": None, "spread": None, "hit_rate": None, "hits_distribution": None,
    }
    # Below the minimum the numbers would expose single fans and swing wildly, so they stay hidden.
    if not enough:
        return standing
    points = [fan["points"] for fan in fans]
    distribution = [0] * (DUEL_SCENES + 1)
    for fan in fans:
        distribution[fan["hits"]] += 1
    standing.update(
        avg_points=round(statistics.fmean(points), 1),
        spread=round(statistics.pstdev(points), 1),
        hit_rate=round(sum(fan["hits"] for fan in fans) / sum(fan["answered"] for fan in fans), 2),
        # Index = number of right calls (0 to 5), value = how many fans got that many.
        hits_distribution=distribution,
    )
    return standing


def _duel_standings(connection: Any, duel: dict[str, Any]) -> tuple[list[dict], list[dict]]:
    fans = _duel_fans(connection, duel)
    teams = [
        _team_standing(team, side, [fan for fan in fans if fan["team"] == team])
        for team, side in ((duel["team_left"], "left"), (duel["team_right"], "right"))
    ]
    return fans, teams


def _duel_info(duel: dict[str, Any]) -> dict[str, Any]:
    return {
        "session_id": duel["session_id"], "team_left": duel["team_left"],
        "team_right": duel["team_right"], "opens_at": duel["opens_at"],
        "closes_at": duel["closes_at"], "open": duel["is_open"],
    }


@app.get("/api/v1/duels/current")
def current_duel(
    fan: dict[str, Any] | None = Depends(optional_fan),
    engine: Engine = Depends(get_engine),
) -> dict[str, Any]:
    """The latest duel that has started, open or just finished, with the fan's progress."""
    with engine.connect() as connection:
        row = connection.execute(text(f"""
            SELECT {DUEL_COLUMNS} FROM duel_sessions
            WHERE opens_at <= CURRENT_TIMESTAMP ORDER BY opens_at DESC LIMIT 1
        """)).mappings().first()
        if row is None:
            raise HTTPException(status_code=404, detail="No duel available")
        duel = {**row, "is_open": bool(row["is_open"])}
        progress = connection.execute(text("""
            SELECT COUNT(*) AS answered, COALESCE(SUM(points), 0) AS points
            FROM answers WHERE session_id = :session_id AND fan_id = :fan_id
        """), {"session_id": duel["session_id"], "fan_id": fan["fan_id"] if fan else None},
        ).mappings().one()
    return {**_duel_info(duel), "scenes": DUEL_SCENES, **progress}


@app.get("/api/v1/duels/{session_id}/next")
def next_duel_round(
    session_id: int,
    skip: int = Query(default=0, ge=0),
    level: str = Query(default="beginner", pattern="^(beginner|expert)$"),
    fan: dict[str, Any] | None = Depends(optional_fan),
    engine: Engine = Depends(get_engine),
) -> dict[str, Any]:
    with engine.connect() as connection:
        duel = _duel(connection, session_id)
        if not duel["is_open"]:
            raise HTTPException(status_code=409, detail="The duel is over")
        # Everyone plays the scenes in the same order, so the teams compare like for like.
        row = connection.execute(text("""
            SELECT r.round_id, r.game_code, r.level, r.question, d.position
            FROM duel_rounds d JOIN rounds r ON r.round_id = d.round_id
            WHERE d.session_id = :session_id AND r.level = :level
              AND NOT EXISTS (
                  SELECT 1 FROM answers a WHERE a.fan_id = :fan_id AND a.round_id = r.round_id
              )
            ORDER BY d.position LIMIT 1 OFFSET :skip
        """), {
            "session_id": session_id,
            "level": fan["level"] if fan else level,
            "fan_id": fan["fan_id"] if fan else None,
            # As in K1: guests page through the scenes, fans must answer to move on.
            "skip": skip if fan is None or not fan.get("registered") else 0,
        }).mappings().first()
    if row is None:
        raise HTTPException(status_code=404, detail="All duel scenes played")
    result = dict(row)
    if isinstance(result["question"], str):
        result["question"] = json.loads(result["question"])
    return result


@app.get("/api/v1/duels/{session_id}/standings")
def duel_standings(session_id: int, engine: Engine = Depends(get_engine)) -> dict[str, Any]:
    with engine.connect() as connection:
        duel = _duel(connection, session_id)
        _, teams = _duel_standings(connection, duel)
    return {**_duel_info(duel), "min_players": MIN_DUEL_PLAYERS, "teams": teams}


@app.get("/api/v1/duels/{session_id}/result")
def duel_result(session_id: int, engine: Engine = Depends(get_engine)) -> dict[str, Any]:
    with engine.connect() as connection:
        duel = _duel(connection, session_id)
        if duel["is_open"]:
            raise HTTPException(status_code=409, detail="The duel is still running")
        fans, teams = _duel_standings(connection, duel)

    for standing in teams:
        top = [fan for fan in fans if fan["team"] == standing["team"]][:DUEL_TOP_FANS]
        standing["top_fans"] = [
            {"rank": rank, "nickname": fan["nickname"], "points": fan["points"]}
            for rank, fan in enumerate(top, start=1)
        ]
    left, right = teams
    # A winner needs both teams at the minimum; the same average is a draw.
    decided = left["enough_players"] and right["enough_players"]
    draw = decided and left["avg_points"] == right["avg_points"]
    winner = None
    if decided and not draw:
        winner = max(teams, key=lambda standing: standing["avg_points"])["team"]
    top_player = (
        {"nickname": fans[0]["nickname"], "team": fans[0]["team"], "points": fans[0]["points"]}
        if fans else None
    )
    return {
        **_duel_info(duel), "min_players": MIN_DUEL_PLAYERS, "winner": winner, "draw": draw,
        "top_player": top_player, "teams": teams,
    }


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
        # Always revalidated, so a deploy reaches browsers at once instead of an old bundle
        # calling endpoints that no longer exist. The hashed /assets files may stay cached.
        return FileResponse(STATIC_DIR / "index.html", headers={"Cache-Control": "no-cache"})

else:

    @app.get("/", include_in_schema=False)
    def service_info() -> dict[str, str]:
        return {"service": "Hitsch Fan Quest API", "docs": "/docs", "frontend": "../frontend"}
