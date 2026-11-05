"""K1 clip endpoint checks with an in-memory database and dummy clip files.

No match files, notebooks or running PostgreSQL databases are accessed.
"""

from __future__ import annotations

import hashlib
import json
from collections.abc import Iterator
from pathlib import Path

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, text
from sqlalchemy.pool import StaticPool

from backend.app import main
from backend.app.auth import current_fan
from backend.app.main import app, get_engine

TOKEN = "guest-token"
QUESTION_BYTES = b"question-clip"
REVEAL_BYTES = b"reveal-clip-with-outcome"


@pytest.fixture
def setup(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> Iterator[tuple[TestClient, object]]:
    (tmp_path / "p1_0674_goal_frage.mp4").write_bytes(QUESTION_BYTES)
    (tmp_path / "p1_0674_goal_aufloesung.mp4").write_bytes(REVEAL_BYTES)
    monkeypatch.setattr(main, "CLIPS_DIR", tmp_path)

    engine = create_engine(
        "sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool
    )
    with engine.begin() as connection:
        connection.execute(text("""
            CREATE TABLE fans (
                fan_id INTEGER PRIMARY KEY, nickname TEXT, team TEXT, level TEXT,
                session_token_hash TEXT, email_normalized TEXT, password_hash TEXT
            )
        """))
        connection.execute(
            text("CREATE TABLE rounds (round_id INTEGER PRIMARY KEY, level TEXT, solution TEXT)")
        )
        connection.execute(text("CREATE TABLE answers (fan_id INTEGER, round_id INTEGER)"))
        connection.execute(
            text("INSERT INTO fans VALUES (1, 'Fan', 'HC Davos', 'beginner', :hash, NULL, NULL)"),
            {"hash": hashlib.sha256(TOKEN.encode()).hexdigest()},
        )
        clip = {"clip_scene": "p1_0674_goal"}
        connection.execute(
            text("INSERT INTO rounds VALUES (:id, :level, :solution)"),
            [
                {"id": 1, "level": "beginner", "solution": json.dumps(clip)},
                {"id": 2, "level": "expert", "solution": json.dumps(clip)},
                {"id": 3, "level": "beginner", "solution": json.dumps({"is_goal": True})},
                {"id": 4, "level": "beginner", "solution": json.dumps({"clip_scene": "../secret"})},
                {"id": 5, "level": "beginner",
                 "solution": json.dumps(clip | {"question_clip": "aufloesung"})},
            ],
        )
    app.dependency_overrides[get_engine] = lambda: engine
    client = TestClient(app, headers={"X-Fan-Token": TOKEN})
    yield client, engine
    app.dependency_overrides.clear()


def test_question_clip_is_served_without_file_name(setup) -> None:
    client, _ = setup
    response = client.get("/api/v1/rounds/1/clip")
    assert response.status_code == 200
    assert response.content == QUESTION_BYTES
    assert response.headers["content-type"] == "video/mp4"
    assert "goal" not in str(response.headers).lower()


def test_question_clip_supports_range_requests(setup) -> None:
    client, _ = setup
    response = client.get("/api/v1/rounds/1/clip", headers={"Range": "bytes=0-3"})
    assert response.status_code == 206
    assert response.content == QUESTION_BYTES[:4]


def as_registered_fan() -> None:
    # The cookie session lookup needs PostgreSQL; stand in the fan it would return.
    app.dependency_overrides[current_fan] = lambda: {
        "fan_id": 1, "nickname": "Fan", "team": "HC Davos", "level": "beginner",
        "registered": True, "email_verified": True,
    }


def test_reveal_requires_an_answer(setup) -> None:
    client, engine = setup
    as_registered_fan()
    assert client.get("/api/v1/rounds/1/reveal").status_code == 403
    with engine.begin() as connection:
        connection.execute(text("INSERT INTO answers VALUES (1, 1)"))
    response = client.get("/api/v1/rounds/1/reveal")
    assert response.status_code == 200
    assert response.content == REVEAL_BYTES


def test_k2_question_clip_shows_the_whole_shot(setup) -> None:
    client, _ = setup
    response = client.get("/api/v1/rounds/5/clip")
    assert response.status_code == 200
    assert response.content == REVEAL_BYTES


def test_guest_never_gets_the_reveal(setup) -> None:
    client, engine = setup
    with engine.begin() as connection:
        connection.execute(text("INSERT INTO answers VALUES (1, 1)"))
    assert client.get("/api/v1/rounds/1/reveal").status_code == 403


def test_guest_cannot_answer(setup) -> None:
    client, _ = setup
    response = client.post("/api/v1/rounds/1/answers", json={"answer": {"is_goal": True}})
    assert response.status_code == 403


def test_visitors_watch_question_clips_without_a_fan(setup) -> None:
    response = TestClient(app).get("/api/v1/rounds/1/clip?level=beginner")
    assert response.status_code == 200
    assert response.content == QUESTION_BYTES
    assert TestClient(app).get("/api/v1/rounds/1/clip?level=expert").status_code == 404


def test_visitors_never_get_the_reveal(setup) -> None:
    assert TestClient(app).get("/api/v1/rounds/1/reveal").status_code == 401


@pytest.mark.parametrize("round_id", [2, 3, 4, 99])
def test_no_clip_for_other_level_missing_or_invalid_scene(setup, round_id: int) -> None:
    client, _ = setup
    assert client.get(f"/api/v1/rounds/{round_id}/clip").status_code == 404
