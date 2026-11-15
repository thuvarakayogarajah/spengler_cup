"""Opt-in PostgreSQL regression tests; only synthetic rows in an isolated schema.

Set TEST_STARTUP_DATABASE_URL to a disposable PostgreSQL instance.
No data files or existing application tables are accessed.
"""

from __future__ import annotations

import os
from uuid import uuid4

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, text

from backend.app.auth import optional_fan, registered_fan
from backend.app.auth_schema import ensure_auth_schema
from backend.app.database import get_engine
from backend.app.main import app


@pytest.fixture
def startup_database():
    url = os.getenv("TEST_STARTUP_DATABASE_URL")
    if not url:
        pytest.skip("Requires a disposable TEST_STARTUP_DATABASE_URL")
    schema = f"prediction_test_{uuid4().hex}"
    admin = create_engine(url)
    with admin.begin() as connection:
        connection.execute(text(f'CREATE SCHEMA "{schema}"'))
    engine = create_engine(url, connect_args={"options": f"-csearch_path={schema}"})
    overrides = app.dependency_overrides.copy()
    try:
        with engine.begin() as connection:
            connection.execute(
                text("CREATE TABLE fans (fan_id INTEGER PRIMARY KEY, nickname TEXT, team TEXT)")
            )
            connection.execute(text("INSERT INTO fans VALUES (1, 'Synthetic fan', 'SCL Tigers')"))
        ensure_auth_schema(engine)
        fan = {"fan_id": 1, "registered": True, "email_verified": True}
        app.dependency_overrides[get_engine] = lambda: engine
        app.dependency_overrides[optional_fan] = lambda: fan
        app.dependency_overrides[registered_fan] = lambda: fan
        yield engine, TestClient(app)
    finally:
        app.dependency_overrides.clear()
        app.dependency_overrides.update(overrides)
        engine.dispose()
        with admin.begin() as connection:
            connection.execute(text(f'DROP SCHEMA "{schema}" CASCADE'))
        admin.dispose()


def test_startup_opens_known_fixtures_and_serves_leaderboard(startup_database):
    _, client = startup_database
    response = client.get("/api/v1/predictions/matches")
    assert response.status_code == 200
    games = response.json()
    assert len(games) == 11
    assert (games[0]["home_team"], games[0]["away_team"]) == ("SCL Tigers", "Adler Mannheim")
    assert (games[1]["home_team"], games[1]["away_team"]) == (
        "Frölunda HC",
        "U.S. Collegiate Selects",
    )
    # The real schedule remains future-facing independently of the test execution date.
    for game in games[:2]:
        assert game["teams_known"] is True
        assert game["open"] is (not game["started"])
    assert all(not game["open"] for game in games[2:])
    assert client.get("/api/v1/predictions/leaderboard").status_code == 200


def test_restart_and_untracked_existing_tables_preserve_tips_and_results(startup_database):
    engine, client = startup_database
    game = client.get("/api/v1/predictions/matches").json()[0]
    with engine.begin() as connection:
        # Synthetic future time keeps the save test independent of tournament date.
        connection.execute(
            text("UPDATE matches SET starts_at = '2999-01-01' WHERE match_id = :id"),
            {"id": game["match_id"]},
        )
    path = f"/api/v1/predictions/{game['match_id']}"
    assert client.put(path, json={"home_score": 3, "away_score": 1}).status_code == 200
    assert client.put(path, json={"home_score": 4, "away_score": 2}).status_code == 200
    with engine.begin() as connection:
        connection.execute(
            text("UPDATE matches SET home_score = 4, away_score = 2 WHERE match_id = :id"),
            {"id": game["match_id"]},
        )
        connection.execute(text("UPDATE predictions SET points = 10"))
        # Models a DB originally initialized manually, without the startup ledger entry.
        connection.execute(
            text("DELETE FROM fanquest_schema_migrations WHERE version = '012_predictions'")
        )
    ensure_auth_schema(engine)
    ensure_auth_schema(engine)
    games = client.get("/api/v1/predictions/matches").json()
    assert len(games) == 11
    saved = next(item for item in games if item["match_id"] == game["match_id"])
    assert saved["result"] == {"home_score": 4, "away_score": 2}
    assert saved["prediction"] == {"home_score": 4, "away_score": 2, "points": 10}
    assert saved["open"] is False
