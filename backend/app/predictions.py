"""Prediction of the Day: fans predict the final score of each Spengler Cup game.

A prediction can be changed until puck drop. Knockout games open once an admin has set both
teams. After the game the admin enters the final score, including the deciding goal in
overtime or the shootout, and every prediction of that game is scored at once.
The points stay separate from the challenge answers, so the Fan Duel standings do not change.
"""

from __future__ import annotations

import os
import secrets
from typing import Any

from fastapi import APIRouter, Depends, Header, HTTPException
from pydantic import BaseModel, Field, model_validator
from sqlalchemy import text
from sqlalchemy.engine import Engine

from .auth import optional_fan, registered_fan
from .database import get_engine

router = APIRouter(prefix="/predictions", tags=["predictions"])
admin_router = APIRouter(prefix="/admin", tags=["admin"])

# Exact score, else the right goal difference, else at least the right winner.
EXACT_POINTS = 10
DIFFERENCE_POINTS = 6
WINNER_POINTS = 3
MAX_GOALS = 20
TOP_FANS = 10

# CURRENT_TIMESTAMP instead of now(): the same SQL then also runs in the SQLite tests.
MATCH_COLUMNS = """
    m.match_id, m.game_number, m.starts_at,
    COALESCE(m.home_team, m.home_placeholder) AS home_team,
    COALESCE(m.away_team, m.away_placeholder) AS away_team,
    m.home_team IS NOT NULL AND m.away_team IS NOT NULL AS teams_known,
    m.starts_at <= CURRENT_TIMESTAMP AS started,
    m.home_score, m.away_score
"""


def prediction_points(home: int, away: int, result_home: int, result_away: int) -> int:
    if (home, away) == (result_home, result_away):
        return EXACT_POINTS
    if home - away == result_home - result_away:
        return DIFFERENCE_POINTS
    if (home > away) == (result_home > result_away):
        return WINNER_POINTS
    return 0


class Score(BaseModel):
    home_score: int = Field(ge=0, le=MAX_GOALS)
    away_score: int = Field(ge=0, le=MAX_GOALS)

    @model_validator(mode="after")
    def has_a_winner(self) -> Score:
        # Overtime or the shootout always decides, so a final score is never a draw.
        if self.home_score == self.away_score:
            raise ValueError("A hockey game always has a winner: the scores cannot be equal")
        return self


class MatchUpdate(BaseModel):
    home_team: str | None = Field(default=None, min_length=1, max_length=80)
    away_team: str | None = Field(default=None, min_length=1, max_length=80)
    result: Score | None = None


def _match(row: Any) -> dict[str, Any]:
    match = dict(row)
    # SQLite returns 0/1 for the comparisons.
    for key in ("teams_known", "started"):
        match[key] = bool(match[key])
    finished = match["home_score"] is not None
    match["open"] = match["teams_known"] and not match["started"] and not finished
    match["result"] = (
        {"home_score": match["home_score"], "away_score": match["away_score"]} if finished else None
    )
    del match["home_score"], match["away_score"]
    return match


def _load_match(connection: Any, match_id: int) -> dict[str, Any]:
    row = connection.execute(
        text(f"SELECT {MATCH_COLUMNS} FROM matches m WHERE m.match_id = :match_id"),
        {"match_id": match_id},
    ).mappings().first()
    if row is None:
        raise HTTPException(status_code=404, detail="Game not found")
    return _match(row)


@router.get("/matches")
def matches(
    fan: dict[str, Any] | None = Depends(optional_fan),
    engine: Engine = Depends(get_engine),
) -> list[dict[str, Any]]:
    """Every game in order, with the fan's own prediction and its points once scored."""
    with engine.connect() as connection:
        rows = connection.execute(text(f"""
            SELECT {MATCH_COLUMNS},
                   p.home_score AS predicted_home, p.away_score AS predicted_away, p.points
            FROM matches m
            LEFT JOIN predictions p ON p.match_id = m.match_id AND p.fan_id = :fan_id
            ORDER BY m.starts_at, m.game_number
        """), {"fan_id": fan["fan_id"] if fan else None}).mappings().all()
    result = []
    for row in rows:
        values = dict(row)
        predicted = (values.pop("predicted_home"), values.pop("predicted_away"))
        points = values.pop("points")
        match = _match(values)
        match["prediction"] = None if predicted[0] is None else {
            "home_score": predicted[0], "away_score": predicted[1], "points": points,
        }
        result.append(match)
    return result


@router.put("/{match_id}")
def predict(
    match_id: int,
    payload: Score,
    fan: dict[str, Any] = Depends(registered_fan),
    engine: Engine = Depends(get_engine),
) -> dict[str, Any]:
    """Saves or changes the fan's prediction; locked at puck drop."""
    with engine.begin() as connection:
        match = _load_match(connection, match_id)
        if not match["teams_known"]:
            raise HTTPException(status_code=409, detail="The teams for this game are not set yet")
        if not match["open"]:
            raise HTTPException(status_code=409, detail="Predictions closed at puck drop")
        connection.execute(text("""
            INSERT INTO predictions (fan_id, match_id, home_score, away_score)
            VALUES (:fan_id, :match_id, :home_score, :away_score)
            ON CONFLICT (fan_id, match_id) DO UPDATE
            SET home_score = excluded.home_score, away_score = excluded.away_score,
                updated_at = CURRENT_TIMESTAMP
        """), {"fan_id": fan["fan_id"], "match_id": match_id, **payload.model_dump()})
    return {"match_id": match_id, **payload.model_dump(), "points": None}


@router.get("/leaderboard")
def leaderboard(
    fan: dict[str, Any] | None = Depends(optional_fan),
    engine: Engine = Depends(get_engine),
) -> dict[str, Any]:
    """Top fans by prediction points; ties go to more exact scores. Also the fan's own total."""
    query = """
        SELECT f.fan_id, f.nickname, f.team, SUM(p.points) AS points,
               SUM(CASE WHEN p.points = :exact THEN 1 ELSE 0 END) AS exact_scores,
               COUNT(*) AS scored
        FROM predictions p JOIN fans f USING (fan_id)
        WHERE p.points IS NOT NULL
        GROUP BY f.fan_id, f.nickname, f.team
    """
    with engine.connect() as connection:
        rows = connection.execute(
            text(query + " ORDER BY points DESC, exact_scores DESC, f.nickname, f.fan_id"),
            {"exact": EXACT_POINTS},
        ).mappings().all()
    ranked = [{**dict(row), "place": place} for place, row in enumerate(rows, start=1)]
    me = next((row for row in ranked if fan and row["fan_id"] == fan["fan_id"]), None)
    public = [{key: row[key] for key in row if key != "fan_id"} for row in ranked[:TOP_FANS]]
    return {"top": public, "me": me and {key: me[key] for key in me if key != "fan_id"}}


def require_admin(x_admin_key: str | None = Header(default=None)) -> None:
    expected = os.getenv("ADMIN_API_KEY")
    if not expected:
        raise HTTPException(status_code=503, detail="Admin access is not configured")
    if not x_admin_key or not secrets.compare_digest(x_admin_key, expected):
        raise HTTPException(status_code=403, detail="Invalid admin key")


@admin_router.patch("/matches/{match_id}", dependencies=[Depends(require_admin)])
def update_match(
    match_id: int, payload: MatchUpdate, engine: Engine = Depends(get_engine)
) -> dict[str, Any]:
    """Sets the teams of a knockout game, or enters the final score and scores all predictions.

    Entering a score again corrects it: every prediction is scored anew.
    """
    with engine.begin() as connection:
        _load_match(connection, match_id)
        teams = {key: value for key in ("home_team", "away_team")
                 if (value := getattr(payload, key)) is not None}
        if teams:
            predicted = connection.execute(
                text("SELECT COUNT(*) FROM predictions WHERE match_id = :match_id"),
                {"match_id": match_id},
            ).scalar_one()
            # Fans predicted for these two teams; swapping one would make the tips meaningless.
            if predicted:
                raise HTTPException(
                    status_code=409, detail="Fans have already predicted this game"
                )
            assignments = ", ".join(f"{key} = :{key}" for key in teams)
            connection.execute(
                text(f"UPDATE matches SET {assignments} WHERE match_id = :match_id"),
                {**teams, "match_id": match_id},
            )

        scored = 0
        if payload.result is not None:
            result = payload.result
            connection.execute(text("""
                UPDATE matches SET home_score = :home_score, away_score = :away_score
                WHERE match_id = :match_id
            """), {**result.model_dump(), "match_id": match_id})
            tips = connection.execute(text("""
                SELECT fan_id, home_score, away_score FROM predictions WHERE match_id = :match_id
            """), {"match_id": match_id}).mappings().all()
            if tips:
                connection.execute(text("""
                    UPDATE predictions SET points = :points
                    WHERE fan_id = :fan_id AND match_id = :match_id
                """), [{
                    "fan_id": tip["fan_id"],
                    "match_id": match_id,
                    "points": prediction_points(tip["home_score"], tip["away_score"],
                                                result.home_score, result.away_score),
                } for tip in tips])
            scored = len(tips)
        match = _load_match(connection, match_id)
    return {**match, "predictions_scored": scored}
