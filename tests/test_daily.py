"""Today on the home page: the Learn task once per day, today's games and the shared points.

Runs against an in-memory database; no match files or running PostgreSQL databases are accessed.
"""

from __future__ import annotations

from collections.abc import Iterator
from datetime import date
from typing import Any

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, text
from sqlalchemy.engine import Engine
from sqlalchemy.pool import StaticPool

from backend.app import daily
from backend.app.auth import optional_fan, registered_fan
from backend.app.main import app, get_engine

DAY = date(2026, 12, 27)
TOPIC = daily.topic_for(DAY)
WRONG = next(key for key, _ in TOPIC["options"] if key != TOPIC["answer"])
current: dict[str, Any] = {}


@pytest.fixture
def engine(monkeypatch: pytest.MonkeyPatch) -> Iterator[Engine]:
    engine = create_engine(
        "sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool
    )
    with engine.begin() as connection:
        connection.execute(text("""
            CREATE TABLE matches (
                match_id INTEGER PRIMARY KEY, game_number INTEGER, starts_at TEXT,
                home_placeholder TEXT, away_placeholder TEXT, home_team TEXT, away_team TEXT,
                home_score INTEGER, away_score INTEGER
            )
        """))
        connection.execute(text("""
            CREATE TABLE predictions (
                fan_id INTEGER, match_id INTEGER, home_score INTEGER, away_score INTEGER,
                points INTEGER, updated_at TEXT, PRIMARY KEY (fan_id, match_id)
            )
        """))
        connection.execute(text("""
            CREATE TABLE daily_tasks (
                fan_id INTEGER, task TEXT, day TEXT, topic TEXT, answer TEXT, points INTEGER,
                PRIMARY KEY (fan_id, task, day)
            )
        """))
        connection.execute(text("CREATE TABLE answers (fan_id INTEGER, points INTEGER)"))
        connection.execute(text(
            "CREATE TABLE fans (fan_id INTEGER PRIMARY KEY, nickname TEXT, team TEXT)"
        ))
        connection.execute(text("""
            INSERT INTO matches (match_id, game_number, starts_at, home_placeholder,
                                 away_placeholder, home_team, away_team, home_score, away_score)
            VALUES (:id, :id, :at, :h, :a, :h, :a, :hs, :as_)
        """), [
            # 27 Dec, 15:10 in Davos (14:10 UTC): today, already played and scored.
            {"id": 1, "at": "2026-12-27 14:10:00", "h": "HC Davos", "a": "Team Canada",
             "hs": 3, "as_": 2},
            # 27 Dec, 23:30 UTC is already 28 Dec in Davos: not today.
            {"id": 2, "at": "2026-12-27 23:30:00", "h": "SCL Tigers", "a": "Adler Mannheim",
             "hs": None, "as_": None},
        ])
        connection.execute(text("INSERT INTO fans VALUES (:id, :nick, :team)"), [
            {"id": 1, "nick": "fan1", "team": "HC Davos"},
            {"id": 2, "nick": "fan2", "team": "Team Canada"},
        ])
        connection.execute(text(
            "INSERT INTO predictions (fan_id, match_id, home_score, away_score, points) "
            "VALUES (1, 1, 3, 2, 10)"
        ))
        connection.execute(text("INSERT INTO answers VALUES (2, 10)"))
    current.clear()
    current.update(fan_id=1, team="HC Davos", level="beginner", registered=True,
                   email_verified=True)
    monkeypatch.setattr(daily, "davos_today", lambda: DAY)
    app.dependency_overrides[get_engine] = lambda: engine
    app.dependency_overrides[optional_fan] = lambda: current
    app.dependency_overrides[registered_fan] = lambda: current
    yield engine
    app.dependency_overrides.clear()


def client() -> TestClient:
    return TestClient(app)


def answer(choice: str) -> Any:
    return client().post("/api/v1/daily/learn", json={"topic_id": TOPIC["id"], "answer": choice})


def test_today_hides_the_answer_until_the_fan_answered(engine: Engine) -> None:
    learn = client().get("/api/v1/daily").json()["learn"]
    assert learn["done"] is False and learn["topic"]["id"] == TOPIC["id"]
    assert "answer" not in learn and "explanation" not in learn


def test_right_answer_earns_read_and_right_points_once_per_day(engine: Engine) -> None:
    first = answer(TOPIC["answer"])
    assert first.status_code == 200
    assert first.json()["points"] == daily.LEARN_READ_POINTS + daily.LEARN_RIGHT_POINTS
    assert answer(WRONG).status_code == 409
    learn = client().get("/api/v1/daily").json()["learn"]
    assert learn["done"] is True and learn["correct"] is True


def test_wrong_answer_still_earns_the_read_points(engine: Engine) -> None:
    body = answer(WRONG).json()
    assert body["points"] == daily.LEARN_READ_POINTS and body["correct"] is False
    assert body["answer"] == TOPIC["answer"]


def test_stale_topic_and_unknown_option_are_rejected(engine: Engine) -> None:
    stale = client().post("/api/v1/daily/learn", json={"topic_id": "old", "answer": "a"})
    assert stale.status_code == 409
    assert answer("z").status_code == 422


def test_only_games_on_the_davos_day_are_today(engine: Engine) -> None:
    games = client().get("/api/v1/daily").json()["prediction"]["games"]
    assert [game["match_id"] for game in games] == [1]
    assert games[0]["predicted"] is True and games[0]["points"] == 10


def test_daily_and_prediction_points_count_for_fan_and_team_rankings(engine: Engine) -> None:
    answer(TOPIC["answer"])
    top = client().get("/api/v1/leaderboard/fans/top").json()
    assert top[0] == {"nickname": "fan1", "team": "HC Davos", "points": 25, "place": 1, "tied": False,
                      "played": top[0]["played"]}
    teams = {row["team"]: row["avg_points"] for row in
             client().get("/api/v1/leaderboard/teams").json()}
    assert teams == {"HC Davos": 25, "Team Canada": 10}
