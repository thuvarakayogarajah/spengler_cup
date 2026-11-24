"""L2 Fan Duel player battles: votes checked against player stats, the team bar and key moments.

Runs against an in-memory database; no match files or running PostgreSQL databases are accessed.
"""

from __future__ import annotations

from collections.abc import Iterator
from typing import Any

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, text
from sqlalchemy.engine import Engine
from sqlalchemy.pool import StaticPool

from backend.app.auth import registered_fan
from backend.app.main import app, get_engine

HCD = "HC Davos"
USC = "U.S. Collegiate Selects"
current: dict[str, Any] = {}


@pytest.fixture
def engine() -> Iterator[Engine]:
    engine = create_engine(
        "sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool
    )
    with engine.begin() as connection:
        connection.execute(text("""
            CREATE TABLE player_stats (
                player_id TEXT PRIMARY KEY, full_name TEXT, team_name TEXT, goals INTEGER,
                assists INTEGER, points INTEGER, shots_on_goal INTEGER, shot_attempts INTEGER,
                xg_total REAL
            )
        """))
        connection.execute(text("""
            CREATE TABLE fan_duel_votes (
                fan_id INTEGER, battle_key TEXT, pick_player_id TEXT, matched BOOLEAN, team TEXT,
                PRIMARY KEY (fan_id, battle_key)
            )
        """))
        connection.execute(text(
            "CREATE TABLE replay_players (player_id TEXT, team TEXT, stats_player_id TEXT)"
        ))
        connection.execute(text("""
            CREATE TABLE replay_timeline (
                event_index INTEGER, timestamp_ms INTEGER, period INTEGER, game_clock_s REAL,
                event_type TEXT, shot_result TEXT, shot_xg REAL, primary_player_id TEXT,
                secondary_player_id TEXT
            )
        """))
        connection.execute(text("""
            INSERT INTO player_stats VALUES (:id, :name, :team, :g, :a, :g + :a, 2, 4, :xg)
        """), [
            {"id": "ca", "name": "Calle Andersson", "team": HCD, "g": 0, "a": 3, "xg": 0.3},
            {"id": "fz", "name": "Filip Zadina", "team": HCD, "g": 1, "a": 1, "xg": 1.1},
            {"id": "gm", "name": "Gavin McCarthy", "team": USC, "g": 0, "a": 2, "xg": 0.2},
            {"id": "rl", "name": "Ryan Leonard", "team": USC, "g": 1, "a": 0, "xg": 0.8},
        ])
        connection.execute(text("INSERT INTO replay_players VALUES (:id, :side, :stats)"), [
            {"id": "h19", "side": "Home", "stats": "fz"},
            {"id": "h7", "side": "Home", "stats": "ca"},
        ])
        def event(i: int, t: int, kind: str, result: str | None, xg: float | None,
                  primary: str, secondary: str | None = None) -> dict[str, Any]:
            return {"i": i, "t": t, "type": kind, "result": result, "xg": xg,
                    "p": primary, "s": secondary}

        connection.execute(text("""
            INSERT INTO replay_timeline VALUES (:i, :t, 1, 600, :type, :result, :xg, :p, :s)
        """), [
            # Zadina: a low-xG shot, a better shot, and a goal recorded as Shot + Goal 1 s apart.
            event(1, 10_000, "Shot", "Saved", 0.05, "h19"),
            event(2, 50_000, "Shot", "Missed", 0.30, "h19"),
            event(3, 90_000, "Shot", "Goal", 0.40, "h19"),
            event(4, 91_000, "Goal", None, None, "h19", "h7"),
            # A pass by Andersson that is no goal does not count as a moment.
            event(5, 120_000, "Pass", None, None, "h7", "h19"),
        ])
    current.clear()
    current.update(fan_id=1, team=HCD, level="beginner", registered=True, email_verified=True)
    app.dependency_overrides[get_engine] = lambda: engine
    app.dependency_overrides[registered_fan] = lambda: current
    yield engine
    app.dependency_overrides.clear()


def client() -> TestClient:
    return TestClient(app)


def vote(battle: str, pick: str, players: tuple[str, str] = ("ca", "gm")) -> Any:
    return client().post(
        "/api/v1/fan-duel/votes", json={"battle": battle, "players": list(players), "pick": pick}
    )


def test_the_server_checks_the_pick_against_the_stats(engine: Engine) -> None:
    right = vote("teamplayer", "ca")
    assert right.status_code == 201 and right.json()["matched"] is True
    wrong = vote("finisher", "ca", ("ca", "rl"))
    assert wrong.status_code == 201 and wrong.json()["matched"] is False


def test_a_tie_is_no_battle(engine: Engine) -> None:
    # Both have 2 shots on goal.
    assert vote("goalie", "gm").status_code == 422


def test_one_vote_per_battle_and_pair(engine: Engine) -> None:
    assert vote("teamplayer", "ca").status_code == 201
    assert vote("teamplayer", "gm", ("gm", "ca")).status_code == 409
    # The same battle with another pair is a new vote.
    assert vote("teamplayer", "fz", ("fz", "rl")).status_code == 201


@pytest.mark.parametrize(("players", "pick"), [
    (("ca", "fz"), "ca"),      # both from HC Davos
    (("ca", "nobody"), "ca"),  # unknown player
    (("ca", "gm"), "rl"),      # pick is not in the battle
    (("ca", "ca"), "ca"),      # the same player twice
])
def test_invalid_battles_are_rejected(engine: Engine, players: tuple[str, str], pick: str) -> None:
    assert vote("teamplayer", pick, players).status_code == 422


def test_unknown_battle_is_rejected(engine: Engine) -> None:
    assert vote("bogus", "ca").status_code == 422


def test_team_bar_ranks_teams_by_match_rate(engine: Engine) -> None:
    vote("teamplayer", "ca")                 # HCD fan, matched
    vote("finisher", "ca", ("ca", "rl"))     # HCD fan, not matched
    current.update(fan_id=2, team=USC)
    vote("teamplayer", "ca")                 # USC fan, matched
    teams = client().get("/api/v1/fan-duel/teams").json()
    assert [team["team"] for team in teams] == [USC, HCD]
    assert teams[0] == {"team": USC, "fans": 1, "votes": 1, "match_rate": 1.0}
    assert teams[1]["match_rate"] == 0.5 and teams[1]["votes"] == 2


def test_broad_battles_combine_stats(engine: Engine) -> None:
    # Danger score = xG + 0.1 per shot on goal (both 2): Andersson 0.5 against McCarthy 0.4.
    assert vote("danger", "ca").json()["matched"] is True
    # Impact score = points + xG. Level on points (2 each), so xG decides: 3.1 against 2.2.
    assert vote("impact", "gm", ("fz", "gm")).json()["matched"] is False


def test_split_counts_every_fan_vote_on_the_pair(engine: Engine) -> None:
    def split() -> Any:
        return client().get(
            "/api/v1/fan-duel/split", params={"battle": "teamplayer", "players": ["gm", "ca"]}
        ).json()

    assert split() == {"votes": 0, "picks": {"gm": 0, "ca": 0}}
    vote("teamplayer", "ca")
    current.update(fan_id=2, team=USC)
    vote("teamplayer", "gm")
    current.update(fan_id=3)
    vote("teamplayer", "ca")
    vote("finisher", "ca")  # another battle does not count
    assert split() == {"votes": 3, "picks": {"gm": 1, "ca": 2}}


def test_moments_put_goals_first_and_drop_duplicates(engine: Engine) -> None:
    body = client().get("/api/v1/fan-duel/moments", params={"player_id": "fz"}).json()
    assert body["replay_player_id"] == "h19" and body["side"] == "Home"
    found = [(item["event_index"], item["role"]) for item in body["moments"]]
    assert found == [(3, "goal"), (2, "shot")]


def test_moments_of_a_player_involved_in_a_goal(engine: Engine) -> None:
    body = client().get("/api/v1/fan-duel/moments", params={"player_id": "ca"}).json()
    assert [(item["event_index"], item["role"]) for item in body["moments"]] == [(4, "involved")]


def test_moments_of_a_player_without_replay_data(engine: Engine) -> None:
    body = client().get("/api/v1/fan-duel/moments", params={"player_id": "gm"}).json()
    assert body == {"replay_player_id": None, "side": None, "moments": []}
