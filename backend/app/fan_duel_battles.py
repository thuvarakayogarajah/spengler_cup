"""L2 Fan Duel as player battles: votes, the team bar and each player's key moments.

The fan picks one of two players by instinct; the server checks the pick against the real
player stats (player_stats), so a client cannot claim a match. One vote per fan and battle.
Votes earn no points: the team bar ranks teams by how often their fans matched the stats, and
the split shows how all fans voted on one pair.

Key moments come from the Match Center replay (replay_players, replay_timeline): the player's
goals first, then goals he was involved in, then his most dangerous shots.
"""

from __future__ import annotations

from typing import Any, Literal

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, Field
from sqlalchemy import text
from sqlalchemy.engine import Engine
from sqlalchemy.exc import IntegrityError

from .auth import registered_fan
from .database import get_engine

router = APIRouter(prefix="/fan-duel", tags=["fan-duel"])

# The score that decides each battle: stat columns and their weights
# (frontend/src/lib/fanDuel.ts, BATTLE_TYPES). Broad questions combine several stats.
BATTLE_SCORES: dict[str, dict[str, float]] = {
    "teamplayer": {"assists": 1},
    "finisher": {"goals": 1},
    "danger": {"xg_total": 1, "shots_on_goal": 0.1},
    "volume": {"shot_attempts": 1},
    "goalie": {"shots_on_goal": 1},
    "impact": {"points": 1, "xg_total": 1},
}
BattleId = Literal["teamplayer", "finisher", "danger", "volume", "goalie", "impact"]

MOMENTS = 2
# A goal often appears as a Shot and a Goal event close together; keep one of them.
MOMENT_GAP_MS = 4000


class VoteCreate(BaseModel):
    battle: BattleId
    players: list[str] = Field(min_length=2, max_length=2)
    pick: str = Field(min_length=1, max_length=64)


def _battle_key(battle: str, first: str, second: str) -> str:
    return f"{battle}:{min(first, second)}:{max(first, second)}"


def _team_bar(connection: Any) -> list[dict[str, Any]]:
    rows = connection.execute(text("""
        SELECT team, COUNT(DISTINCT fan_id) AS fans, COUNT(*) AS votes,
               SUM(CASE WHEN matched THEN 1 ELSE 0 END) AS matched
        FROM fan_duel_votes
        GROUP BY team
    """)).mappings().all()
    teams = [{
        "team": row["team"], "fans": int(row["fans"]), "votes": int(row["votes"]),
        "match_rate": round(int(row["matched"]) / int(row["votes"]), 3),
    } for row in rows]
    return sorted(teams, key=lambda team: (-team["match_rate"], -team["votes"], team["team"]))


@router.post("/votes", status_code=201)
def vote(
    payload: VoteCreate,
    fan: dict[str, Any] = Depends(registered_fan),
    engine: Engine = Depends(get_engine),
) -> dict[str, Any]:
    first, second = payload.players
    if first == second or payload.pick not in payload.players:
        raise HTTPException(status_code=422, detail="Pick one of two different players")
    weights = BATTLE_SCORES[payload.battle]
    # Column names come from BATTLE_SCORES only, never from the request.
    columns = ", ".join(weights)
    with engine.begin() as connection:
        rows = connection.execute(text(f"""
            SELECT player_id, team_name, {columns}
            FROM player_stats WHERE player_id IN (:first, :second)
        """), {"first": first, "second": second}).mappings().all()
        players = {row["player_id"]: row for row in rows}
        if len(players) != 2 or players[first]["team_name"] == players[second]["team_name"]:
            raise HTTPException(status_code=422, detail="A battle needs one player from each team")
        other = second if payload.pick == first else first

        def score(row: Any) -> float:
            # Rounded like the page, so float noise cannot split a tie.
            return round(sum(weight * (row[key] or 0) for key, weight in weights.items()), 2)

        # Same rule as the page: a battle needs a winner, so equal scores are no battle.
        if score(players[payload.pick]) == score(players[other]):
            raise HTTPException(status_code=422, detail="These players are level: no battle")
        matched = score(players[payload.pick]) > score(players[other])
        battle_key = _battle_key(payload.battle, first, second)
        try:
            connection.execute(text("""
                INSERT INTO fan_duel_votes (fan_id, battle_key, pick_player_id, matched, team)
                VALUES (:fan_id, :battle_key, :pick, :matched, :team)
            """), {
                "fan_id": fan["fan_id"], "battle_key": battle_key, "pick": payload.pick,
                "matched": matched, "team": fan["team"],
            })
        except IntegrityError as error:
            raise HTTPException(
                status_code=409, detail="You already voted in this battle"
            ) from error
    with engine.connect() as connection:
        return {"matched": matched, "teams": _team_bar(connection)}


@router.get("/teams")
def team_bar(engine: Engine = Depends(get_engine)) -> list[dict[str, Any]]:
    with engine.connect() as connection:
        return _team_bar(connection)


@router.get("/split")
def split(
    battle: BattleId,
    players: list[str] = Query(min_length=2, max_length=2),
    engine: Engine = Depends(get_engine),
) -> dict[str, Any]:
    """How all fans voted on one pair: votes per player, for the crowd bar on the result."""
    first, second = players
    if first == second:
        raise HTTPException(status_code=422, detail="Two different players")
    with engine.connect() as connection:
        rows = connection.execute(text("""
            SELECT pick_player_id, COUNT(*) AS votes FROM fan_duel_votes
            WHERE battle_key = :battle_key GROUP BY pick_player_id
        """), {"battle_key": _battle_key(battle, first, second)}).mappings().all()
    picks = {first: 0, second: 0}
    for row in rows:
        if row["pick_player_id"] in picks:
            picks[row["pick_player_id"]] = int(row["votes"])
    return {"votes": sum(picks.values()), "picks": picks}


@router.get("/moments")
def moments(
    player_id: str = Query(min_length=1, max_length=64),
    engine: Engine = Depends(get_engine),
) -> dict[str, Any]:
    with engine.connect() as connection:
        replay = connection.execute(text("""
            SELECT player_id, team FROM replay_players WHERE stats_player_id = :player_id
        """), {"player_id": player_id}).mappings().first()
        if replay is None:
            return {"replay_player_id": None, "side": None, "moments": []}
        rows = connection.execute(text("""
            SELECT event_index, timestamp_ms, period, game_clock_s, event_type, shot_result,
                   shot_xg, primary_player_id, secondary_player_id
            FROM replay_timeline
            WHERE (primary_player_id = :replay_id AND event_type IN ('Goal', 'Shot'))
               OR (secondary_player_id = :replay_id
                   AND (event_type = 'Goal' OR shot_result = 'Goal'))
        """), {"replay_id": replay["player_id"]}).mappings().all()

    def role(row: Any) -> str:
        goal = row["event_type"] == "Goal" or row["shot_result"] == "Goal"
        if goal and row["primary_player_id"] == replay["player_id"]:
            return "goal"
        return "involved" if goal else "shot"

    rank = {"goal": 0, "involved": 1, "shot": 2}
    candidates = sorted(rows, key=lambda row: (
        rank[role(row)], -(row["shot_xg"] or 0), row["timestamp_ms"],
    ))
    picked: list[dict[str, Any]] = []
    for row in candidates:
        if len(picked) >= MOMENTS:
            break
        if any(abs(row["timestamp_ms"] - item["timestamp_ms"]) < MOMENT_GAP_MS for item in picked):
            continue
        picked.append({
            "event_index": row["event_index"], "timestamp_ms": row["timestamp_ms"],
            "period": row["period"], "game_clock_s": row["game_clock_s"],
            "role": role(row), "shot_xg": row["shot_xg"],
        })
    return {"replay_player_id": replay["player_id"], "side": replay["team"], "moments": picked}
