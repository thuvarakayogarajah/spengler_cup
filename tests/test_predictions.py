"""Prediction of the Day: predictions, locking at puck drop, admin results and the leaderboard.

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

from backend.app.auth import optional_fan, registered_fan
from backend.app.main import app, get_engine
from backend.app.predictions import prediction_points

PAST, FUTURE = "2000-01-01 00:00:00", "2999-01-01 00:00:00"
OPEN, STARTED, KNOCKOUT = 1, 2, 3
ADMIN = {"X-Admin-Key": "test-key"}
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
        connection.execute(text(
            "CREATE TABLE fans (fan_id INTEGER PRIMARY KEY, nickname TEXT, team TEXT)"
        ))
        connection.execute(text("""
            INSERT INTO matches (match_id, game_number, starts_at, home_placeholder,
                                 away_placeholder, home_team, away_team)
            VALUES (:id, :id, :at, :hp, :ap, :ht, :at_team)
        """), [
            {"id": OPEN, "at": FUTURE, "hp": "HC Davos", "ap": "Team Canada",
             "ht": "HC Davos", "at_team": "Team Canada"},
            {"id": STARTED, "at": PAST, "hp": "SCL Tigers", "ap": "Adler Mannheim",
             "ht": "SCL Tigers", "at_team": "Adler Mannheim"},
            {"id": KNOCKOUT, "at": FUTURE, "hp": "Winner Game 1", "ap": "HC Davos",
             "ht": None, "at_team": "HC Davos"},
        ])
        connection.execute(text("INSERT INTO fans VALUES (:id, :nick, :team)"), [
            {"id": i, "nick": f"fan{i}", "team": "HC Davos"} for i in range(1, 5)
        ])
    current.clear()
    current.update(fan_id=1, team="HC Davos", level="beginner", registered=True,
                   email_verified=True)
    monkeypatch.setenv("ADMIN_API_KEY", "test-key")
    app.dependency_overrides[get_engine] = lambda: engine
    app.dependency_overrides[optional_fan] = lambda: current
    app.dependency_overrides[registered_fan] = lambda: current
    yield engine
    app.dependency_overrides.clear()


def client() -> TestClient:
    return TestClient(app)


def predict(match_id: int, home: int, away: int, fan_id: int = 1) -> Any:
    current["fan_id"] = fan_id
    return client().put(f"/api/v1/predictions/{match_id}",
                        json={"home_score": home, "away_score": away})


def match(match_id: int) -> dict:
    return next(m for m in client().get("/api/v1/predictions/matches").json()
                if m["match_id"] == match_id)


@pytest.mark.parametrize(("tip", "result", "points"), [
    ((3, 1), (3, 1), 10),  # exact score
    ((4, 2), (3, 1), 6),   # right goal difference
    ((2, 1), (5, 1), 3),   # right winner only
    ((1, 3), (3, 1), 0),   # wrong winner
    ((2, 3), (1, 2), 6),   # an away win by one, a goal less each
])
def test_points(tip: tuple[int, int], result: tuple[int, int], points: int) -> None:
    assert prediction_points(*tip, *result) == points


def test_prediction_is_saved_and_can_be_changed_until_puck_drop(engine) -> None:
    assert predict(OPEN, 2, 1).status_code == 200
    assert predict(OPEN, 4, 3).status_code == 200
    body = match(OPEN)
    assert body["open"] is True
    assert body["prediction"] == {"home_score": 4, "away_score": 3, "points": None}


def test_a_draw_is_not_a_hockey_result(engine) -> None:
    assert predict(OPEN, 2, 2).status_code == 422


def test_scores_out_of_range_are_rejected(engine) -> None:
    assert predict(OPEN, -1, 2).status_code == 422
    assert predict(OPEN, 21, 2).status_code == 422


def test_no_predictions_after_puck_drop(engine) -> None:
    response = predict(STARTED, 2, 1)
    assert response.status_code == 409
    assert match(STARTED)["open"] is False


def test_knockout_game_opens_once_both_teams_are_set(engine) -> None:
    assert match(KNOCKOUT)["home_team"] == "Winner Game 1"
    assert predict(KNOCKOUT, 2, 1).status_code == 409
    response = client().patch(f"/api/v1/admin/matches/{KNOCKOUT}", headers=ADMIN,
                              json={"home_team": "SCL Tigers"})
    assert response.status_code == 200
    assert response.json()["home_team"] == "SCL Tigers" and response.json()["open"] is True
    assert predict(KNOCKOUT, 2, 1).status_code == 200


def test_teams_cannot_change_once_fans_have_predicted(engine) -> None:
    predict(OPEN, 2, 1)
    response = client().patch(f"/api/v1/admin/matches/{OPEN}", headers=ADMIN,
                              json={"away_team": "Frölunda HC"})
    assert response.status_code == 409


def test_result_scores_every_prediction_and_a_correction_rescores(engine) -> None:
    predict(OPEN, 3, 1, fan_id=1)
    predict(OPEN, 4, 2, fan_id=2)
    predict(OPEN, 1, 2, fan_id=3)
    response = client().patch(f"/api/v1/admin/matches/{OPEN}", headers=ADMIN,
                              json={"result": {"home_score": 3, "away_score": 1}})
    assert response.json()["predictions_scored"] == 3
    assert response.json()["result"] == {"home_score": 3, "away_score": 1}
    current["fan_id"] = 1
    assert match(OPEN)["prediction"]["points"] == 10
    assert match(OPEN)["open"] is False  # a game with a result takes no more predictions

    client().patch(f"/api/v1/admin/matches/{OPEN}", headers=ADMIN,
                   json={"result": {"home_score": 1, "away_score": 2}})
    board = client().get("/api/v1/predictions/leaderboard").json()
    assert [(row["nickname"], row["points"]) for row in board["top"]] == [
        ("fan3", 10), ("fan1", 0), ("fan2", 0),
    ]


def test_leaderboard_ties_go_to_more_exact_scores_and_shows_the_fan(engine) -> None:
    predict(OPEN, 3, 1, fan_id=1)   # exact: 10
    predict(OPEN, 2, 1, fan_id=2)   # winner: 3
    predict(KNOCKOUT, 1, 2, fan_id=2)
    client().patch(f"/api/v1/admin/matches/{OPEN}", headers=ADMIN,
                   json={"result": {"home_score": 3, "away_score": 1}})
    current["fan_id"] = 2
    board = client().get("/api/v1/predictions/leaderboard").json()
    assert board["top"][0]["nickname"] == "fan1" and board["top"][0]["exact_scores"] == 1
    # Fan 2's tip on the knockout game is not scored yet and does not count.
    assert board["me"] == {"nickname": "fan2", "team": "HC Davos", "points": 3,
                           "exact_scores": 0, "scored": 1, "place": 2}
    assert "fan_id" not in board["top"][0]


def test_admin_needs_the_key(engine, monkeypatch: pytest.MonkeyPatch) -> None:
    body = {"result": {"home_score": 3, "away_score": 1}}
    assert client().patch(f"/api/v1/admin/matches/{OPEN}", json=body).status_code == 403
    assert client().patch(f"/api/v1/admin/matches/{OPEN}", json=body,
                          headers={"X-Admin-Key": "wrong"}).status_code == 403
    monkeypatch.delenv("ADMIN_API_KEY")
    assert client().patch(f"/api/v1/admin/matches/{OPEN}", json=body,
                          headers=ADMIN).status_code == 503


def test_unknown_game_is_404(engine) -> None:
    assert predict(99, 2, 1).status_code == 404
