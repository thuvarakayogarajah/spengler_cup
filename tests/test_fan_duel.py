"""L2 fan duel: duel rounds, standings and result with an in-memory database.

No match files, notebooks or running PostgreSQL databases are accessed.
"""

from __future__ import annotations

import json
from collections.abc import Iterator

import pytest
from fastapi import HTTPException
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, text
from sqlalchemy.engine import Engine
from sqlalchemy.pool import StaticPool

from backend.app.auth import optional_fan
from backend.app.main import _open_duel_for_round, app, get_engine

EARLIER, PAST, FUTURE = "1999-01-01 00:00:00", "2000-01-01 00:00:00", "2999-01-01 00:00:00"
LEFT, RIGHT = "HC Davos", "Team Canada"
OPEN, CLOSED, LATER = 1, 2, 3


@pytest.fixture
def engine() -> Iterator[Engine]:
    engine = create_engine(
        "sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool
    )
    with engine.begin() as connection:
        connection.execute(text("""
            CREATE TABLE duel_sessions (
                session_id INTEGER PRIMARY KEY, team_left TEXT, team_right TEXT,
                opens_at TEXT, closes_at TEXT
            )
        """))
        connection.execute(text(
            "CREATE TABLE duel_rounds (session_id INTEGER, round_id INTEGER, position INTEGER)"
        ))
        connection.execute(text("""
            CREATE TABLE rounds (
                round_id INTEGER PRIMARY KEY, game_code TEXT, level TEXT, question TEXT
            )
        """))
        connection.execute(text("""
            CREATE TABLE fans (
                fan_id INTEGER PRIMARY KEY, nickname TEXT, team TEXT, level TEXT,
                session_token_hash TEXT, email_normalized TEXT
            )
        """))
        connection.execute(text("""
            CREATE TABLE answers (
                fan_id INTEGER, round_id INTEGER, session_id INTEGER, points INTEGER,
                answered_at TEXT
            )
        """))
        connection.execute(text("INSERT INTO duel_sessions VALUES (:id, :l, :r, :o, :c)"), [
            {"id": OPEN, "l": LEFT, "r": RIGHT, "o": PAST, "c": FUTURE},
            {"id": CLOSED, "l": LEFT, "r": RIGHT, "o": EARLIER, "c": PAST},
            {"id": LATER, "l": LEFT, "r": RIGHT, "o": FUTURE, "c": FUTURE},
        ])
        # Open duel: rounds 1-5 for beginners, 11-15 for experts; position runs backwards
        # to the id so the test sees the order comes from the position.
        rounds = [
            {"id": base + i, "level": level, "session": OPEN, "position": 5 - i}
            for base, level in ((1, "beginner"), (11, "expert")) for i in range(5)
        ]
        rounds += [{"id": 21, "level": "beginner", "session": CLOSED, "position": 1},
                   {"id": 31, "level": "beginner", "session": LATER, "position": 1}]
        connection.execute(
            text("INSERT INTO rounds VALUES (:id, 'L2', :level, :question)"),
            [{**r, "question": json.dumps({"scene": r["id"]})} for r in rounds],
        )
        connection.execute(
            text("INSERT INTO duel_rounds VALUES (:session, :id, :position)"), rounds
        )
        connection.execute(text("INSERT INTO rounds VALUES (99, 'K1', 'beginner', '{}')"))
    app.dependency_overrides[get_engine] = lambda: engine
    yield engine
    app.dependency_overrides.clear()


def add_fans(engine: Engine, team: str, scores: list[list[int]], session: int = OPEN) -> None:
    """One fan per entry; each entry lists the fan's points per scene (10 = right, 0 = wrong)."""
    with engine.begin() as connection:
        first = connection.execute(text("SELECT COALESCE(MAX(fan_id), 0) FROM fans")).scalar()
        for offset, points in enumerate(scores, start=1):
            fan_id = first + offset
            connection.execute(
                text("INSERT INTO fans VALUES (:id, :nick, :team, 'beginner', NULL, NULL)"),
                {"id": fan_id, "nick": f"fan{fan_id}", "team": team},
            )
            connection.execute(
                text("INSERT INTO answers VALUES (:fan, :round, :session, :points, :at)"),
                [
                    {"fan": fan_id, "round": scene, "session": session, "points": p,
                     "at": f"2026-12-30 20:00:{fan_id:02d}"}
                    for scene, p in enumerate(points, start=1)
                ],
            )


def client() -> TestClient:
    return TestClient(app)


def team(body: dict, name: str) -> dict:
    return next(entry for entry in body["teams"] if entry["team"] == name)


def test_too_few_players_hide_the_numbers(engine) -> None:
    add_fans(engine, LEFT, [[10, 10, 10, 10, 10]] * 4)
    add_fans(engine, RIGHT, [[0, 0, 0, 0, 0]] * 5)
    body = client().get(f"/api/v1/duels/{OPEN}/standings").json()
    left = team(body, LEFT)
    assert body["min_players"] == 5
    assert left["participants"] == 4
    assert left["enough_players"] is False
    assert left["avg_points"] is None and left["hits_distribution"] is None
    assert team(body, RIGHT)["avg_points"] == 0.0


def test_average_per_player_beats_more_fans(engine) -> None:
    add_fans(engine, LEFT, [[10, 0, 0, 0, 0]] * 10)  # 10 points each, twice as many fans
    add_fans(engine, RIGHT, [[10, 10, 0, 0, 0]] * 5)  # 20 points each
    body = client().get(f"/api/v1/duels/{OPEN}/standings").json()
    assert team(body, LEFT)["avg_points"] == 10.0
    assert team(body, RIGHT)["avg_points"] == 20.0


def test_expert_numbers(engine) -> None:
    add_fans(engine, LEFT, [
        [10, 10, 10, 10, 10], [10, 10, 10, 0, 0], [0, 0, 0, 0, 0], [0, 0, 0, 0, 0],
        [10, 0, 0, 0, 0],
    ])
    left = team(client().get(f"/api/v1/duels/{OPEN}/standings").json(), LEFT)
    assert left["hits_distribution"] == [2, 1, 0, 1, 0, 1]
    assert left["hit_rate"] == 0.36  # 9 right calls in 25 answers
    assert left["avg_points"] == 18.0
    assert left["spread"] == 19.4


def test_fans_of_other_teams_do_not_count(engine) -> None:
    add_fans(engine, "SC Bern", [[10, 10, 10, 10, 10]] * 5)
    body = client().get(f"/api/v1/duels/{OPEN}/standings").json()
    assert [entry["participants"] for entry in body["teams"]] == [0, 0]


def test_answers_from_another_duel_do_not_count(engine) -> None:
    add_fans(engine, LEFT, [[10, 10, 10, 10, 10]] * 5, session=CLOSED)
    body = client().get(f"/api/v1/duels/{OPEN}/standings").json()
    assert team(body, LEFT)["participants"] == 0


def test_result_only_after_the_break(engine) -> None:
    assert client().get(f"/api/v1/duels/{OPEN}/result").status_code == 409


def test_duel_that_has_not_started_is_hidden(engine) -> None:
    assert client().get(f"/api/v1/duels/{LATER}/standings").status_code == 404
    assert client().get("/api/v1/duels/404/standings").status_code == 404


def test_result_names_winner_top_player_and_top_20(engine) -> None:
    add_fans(engine, LEFT, [[10, 0, 0, 0, 0]] * 25, session=CLOSED)
    add_fans(engine, RIGHT, [[10, 10, 0, 0, 0]] * 5 + [[10, 10, 10, 10, 10]], session=CLOSED)
    body = client().get(f"/api/v1/duels/{CLOSED}/result").json()
    assert body["winner"] == RIGHT and body["draw"] is False
    assert body["top_player"] == {"nickname": "fan31", "team": RIGHT, "points": 50}
    left = team(body, LEFT)
    assert len(left["top_fans"]) == 20
    # Same points everywhere: whoever reached them first ranks first.
    assert [fan["nickname"] for fan in left["top_fans"][:3]] == ["fan1", "fan2", "fan3"]


def test_no_winner_when_a_team_has_too_few_players(engine) -> None:
    add_fans(engine, LEFT, [[10, 10, 10, 10, 10]] * 3, session=CLOSED)
    add_fans(engine, RIGHT, [[0, 0, 0, 0, 0]] * 5, session=CLOSED)
    body = client().get(f"/api/v1/duels/{CLOSED}/result").json()
    assert body["winner"] is None and body["draw"] is False


def test_equal_averages_are_a_draw(engine) -> None:
    add_fans(engine, LEFT, [[10, 0, 0, 0, 0]] * 5, session=CLOSED)
    add_fans(engine, RIGHT, [[10, 0, 0, 0, 0]] * 6, session=CLOSED)
    body = client().get(f"/api/v1/duels/{CLOSED}/result").json()
    assert body["winner"] is None and body["draw"] is True


def as_fan(level: str = "beginner") -> None:
    app.dependency_overrides[optional_fan] = lambda: {
        "fan_id": 1, "nickname": "fan1", "team": LEFT, "level": level, "registered": True,
    }


def test_scenes_come_in_position_order_and_skip_answered_ones(engine) -> None:
    as_fan()
    first = client().get(f"/api/v1/duels/{OPEN}/next").json()
    assert (first["round_id"], first["position"]) == (5, 1)
    assert first["question"] == {"scene": 5}
    with engine.begin() as connection:
        connection.execute(text("INSERT INTO answers VALUES (1, 5, 1, 10, :at)"), {"at": PAST})
    assert client().get(f"/api/v1/duels/{OPEN}/next").json()["round_id"] == 4


def test_experts_get_their_own_scenes(engine) -> None:
    as_fan("expert")
    assert client().get(f"/api/v1/duels/{OPEN}/next").json()["round_id"] == 15


def test_all_scenes_played(engine) -> None:
    as_fan()
    with engine.begin() as connection:
        connection.execute(
            text("INSERT INTO answers VALUES (1, :round, 1, 10, :at)"),
            [{"round": r, "at": PAST} for r in range(1, 6)],
        )
    assert client().get(f"/api/v1/duels/{OPEN}/next").status_code == 404
    progress = client().get("/api/v1/duels/current").json()
    assert (progress["answered"], progress["points"], progress["scenes"]) == (5, 50, 5)


def test_no_scenes_after_the_break(engine) -> None:
    assert client().get(f"/api/v1/duels/{CLOSED}/next").status_code == 409


def test_current_duel_for_a_visitor(engine) -> None:
    body = client().get("/api/v1/duels/current").json()
    assert body["session_id"] == OPEN  # latest that started
    assert (body["team_left"], body["team_right"]) == (LEFT, RIGHT)
    assert (body["answered"], body["points"]) == (0, 0)


@pytest.mark.parametrize(
    ("round_id", "status"), [(21, 409), (31, 409), (99, 404)],
    ids=["duel over", "not started", "not a duel round"],
)
def test_answers_only_while_the_duel_is_open(engine, round_id: int, status: int) -> None:
    with engine.connect() as connection:
        assert _open_duel_for_round(connection, 1) == OPEN
        with pytest.raises(HTTPException) as error:
            _open_duel_for_round(connection, round_id)
    assert error.value.status_code == status
