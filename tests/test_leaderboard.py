"""Leaderboard: shared places on equal points, team ties, and the signed-in fan's own standing.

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
SCL = "SCL Tigers"
current: dict[str, Any] = {}

# fan_id, nickname, team, points
FANS = [
    (1, "Zoe", HCD, 120),
    (2, "Bea", HCD, 100),
    (3, "Aaron", SCL, 100),
    (4, "Mia", SCL, 90),
    (5, "Noah", SCL, 0),
]


@pytest.fixture
def engine() -> Iterator[Engine]:
    engine = create_engine(
        "sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool
    )
    with engine.begin() as connection:
        connection.execute(text(
            "CREATE TABLE fans (fan_id INTEGER PRIMARY KEY, nickname TEXT, team TEXT)"
        ))
        connection.execute(text("CREATE TABLE answers (fan_id INTEGER, points INTEGER)"))
        connection.execute(text(
            "CREATE TABLE daily_tasks (fan_id INTEGER, task TEXT, points INTEGER)"
        ))
        connection.execute(text("CREATE TABLE predictions (fan_id INTEGER, points INTEGER)"))
        connection.execute(text("INSERT INTO fans VALUES (:id, :nick, :team)"),
                           [{"id": i, "nick": n, "team": t} for i, n, t, _ in FANS])
        # Points come from more than one source, as in the app.
        connection.execute(text("INSERT INTO answers VALUES (:id, :points)"),
                           [{"id": i, "points": p - 10} for i, _, _, p in FANS if p])
        connection.execute(text("INSERT INTO daily_tasks VALUES (:id, 'learn', 10)"),
                           [{"id": i} for i, _, _, p in FANS if p])
    current.clear()
    current.update(fan_id=4, nickname="Mia", team=SCL, level="beginner",
                   registered=True, email_verified=True)
    app.dependency_overrides[get_engine] = lambda: engine
    app.dependency_overrides[registered_fan] = lambda: current
    yield engine
    app.dependency_overrides.clear()


def client() -> TestClient:
    return TestClient(app)


def test_equal_points_share_a_place_and_the_next_place_is_skipped(engine: Engine) -> None:
    top = client().get("/api/v1/leaderboard/fans/top").json()
    assert [(row["nickname"], row["place"], row["tied"]) for row in top] == [
        ("Zoe", 1, False), ("Aaron", 2, True), ("Bea", 2, True),
        ("Mia", 4, False), ("Noah", 5, False),
    ]


def test_team_top_ranks_within_the_team(engine: Engine) -> None:
    top = client().get(f"/api/v1/leaderboard/teams/{SCL}/top").json()
    assert [(row["nickname"], row["place"]) for row in top] == [
        ("Aaron", 1), ("Mia", 2), ("Noah", 3),
    ]


def test_team_averages_are_numbers(engine: Engine) -> None:
    # PostgreSQL returns ROUND() as a decimal; the page needs a JSON number, not text.
    teams = client().get("/api/v1/leaderboard/teams").json()
    assert all(isinstance(row["avg_points"], float) for row in teams)


def test_teams_with_the_same_average_share_a_place(engine: Engine) -> None:
    with engine.begin() as connection:
        # A third team with the same average as HC Davos (110) but more fans: listed first.
        connection.execute(text(
            "INSERT INTO fans VALUES (6, 'Ola', 'Frölunda HC'), (7, 'Per', 'Frölunda HC'),"
            " (8, 'Liv', 'Frölunda HC')"
        ))
        connection.execute(text("INSERT INTO answers VALUES (6, 110), (7, 110), (8, 110)"))
    teams = client().get("/api/v1/leaderboard/teams").json()
    assert [(row["team"], row["avg_points"], row["place"], row["tied"]) for row in teams] == [
        ("Frölunda HC", 110, 1, True), (HCD, 110, 1, True), (SCL, 63.3, 3, False),
    ]


def test_my_standing_overall_and_in_my_team_with_the_gap_upwards(engine: Engine) -> None:
    me = client().get("/api/v1/leaderboard/me").json()
    assert me["points"] == 90 and me["team"] == SCL
    # Overall 4th of 5; 10 more points tie Aaron and Bea on the shared 2nd place.
    assert me["overall"] == {"place": 4, "tied": False, "of": 5,
                             "ahead": {"place": 2, "points_needed": 10}}
    assert me["in_team"] == {"place": 2, "tied": False, "of": 3,
                             "ahead": {"place": 1, "points_needed": 10}}


def test_the_leader_has_no_one_ahead_and_a_shared_place_is_marked(engine: Engine) -> None:
    current.update(fan_id=1, nickname="Zoe", team=HCD)
    assert client().get("/api/v1/leaderboard/me").json()["overall"]["ahead"] is None
    current.update(fan_id=3, nickname="Aaron", team=SCL)
    overall = client().get("/api/v1/leaderboard/me").json()["overall"]
    assert overall["place"] == 2 and overall["tied"] is True


def test_a_fan_without_points_is_last(engine: Engine) -> None:
    current.update(fan_id=5, nickname="Noah", team=SCL)
    me = client().get("/api/v1/leaderboard/me").json()
    assert me["points"] == 0 and me["overall"]["place"] == 5
    assert me["overall"]["ahead"] == {"place": 4, "points_needed": 90}


def test_top_fans_say_how_many_challenges_they_played(engine: Engine) -> None:
    with engine.begin() as connection:
        # The demo seed's top-up row is points, not a challenge.
        connection.execute(text("INSERT INTO daily_tasks VALUES (1, 'demo', 5)"))
    rows = client().get("/api/v1/leaderboard/fans/top").json()
    top = {row["nickname"]: row["played"] for row in rows}
    assert top["Zoe"] == 2 and top["Noah"] == 0


def test_guests_get_no_standing(engine: Engine) -> None:
    # Without a session the real sign-in check runs and turns the visitor away.
    del app.dependency_overrides[registered_fan]
    assert client().get("/api/v1/leaderboard/me").status_code == 401
