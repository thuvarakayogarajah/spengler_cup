"""Registering keeps the onboarding profile, with an isolated in-memory database."""

from __future__ import annotations

from collections.abc import Iterator

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, text
from sqlalchemy.engine import Engine
from sqlalchemy.pool import StaticPool

from backend.app import auth
from backend.app.main import app, get_engine

GUEST_TOKEN = "guest-token"
CREDENTIALS = {"email": "fan@example.com", "password": "richtiges-passwort"}


@pytest.fixture
def engine() -> Iterator[Engine]:
    engine = create_engine(
        "sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool
    )
    with engine.begin() as connection:
        connection.execute(text("""
            CREATE TABLE fans (
                fan_id INTEGER PRIMARY KEY, nickname TEXT, team TEXT, level TEXT,
                session_token_hash TEXT, email_normalized TEXT UNIQUE, password_hash TEXT
            )
        """))
        connection.execute(text("""
            CREATE TABLE fan_sessions (
                session_id INTEGER PRIMARY KEY, fan_id INTEGER, token_hash TEXT, expires_at TEXT
            )
        """))
        connection.execute(
            text("INSERT INTO fans (fan_id, nickname, team, level, session_token_hash) "
                 "VALUES (1, 'Guest fan', 'HC Davos', 'beginner', :hash)"),
            {"hash": auth._hash_token(GUEST_TOKEN)},
        )
    app.dependency_overrides[get_engine] = lambda: engine
    yield engine
    app.dependency_overrides.clear()


def _profile(engine: Engine) -> tuple[str, str, str]:
    with engine.connect() as connection:
        return tuple(connection.execute(text("SELECT nickname, team, level FROM fans")).one())


def test_register_saves_the_onboarding_profile(engine: Engine) -> None:
    response = TestClient(app).post(
        "/api/v1/auth/register",
        headers={"X-Fan-Token": GUEST_TOKEN},
        json={**CREDENTIALS, "nickname": " testuser 1 ", "team": "SCL Tigers", "level": "expert"},
    )
    assert response.status_code == 200
    assert _profile(engine) == ("testuser 1", "SCL Tigers", "expert")


def test_register_without_profile_keeps_the_guest_profile(engine: Engine) -> None:
    response = TestClient(app).post(
        "/api/v1/auth/register", headers={"X-Fan-Token": GUEST_TOKEN}, json=CREDENTIALS
    )
    assert response.status_code == 200
    assert _profile(engine) == ("Guest fan", "HC Davos", "beginner")


def test_register_rejects_an_unknown_level(engine: Engine) -> None:
    response = TestClient(app).post(
        "/api/v1/auth/register",
        headers={"X-Fan-Token": GUEST_TOKEN},
        json={**CREDENTIALS, "level": "pro"},
    )
    assert response.status_code == 422
