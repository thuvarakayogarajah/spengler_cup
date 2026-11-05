"""Registering and logging in by nickname, with an isolated in-memory database."""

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
def engine(monkeypatch: pytest.MonkeyPatch) -> Iterator[Engine]:
    engine = create_engine(
        "sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool
    )
    with engine.begin() as connection:
        connection.execute(text("""
            CREATE TABLE fans (
                fan_id INTEGER PRIMARY KEY, nickname TEXT, team TEXT, level TEXT,
                session_token_hash TEXT, email_normalized TEXT UNIQUE, password_hash TEXT,
                email_verified_at TEXT, google_sub TEXT UNIQUE
            )
        """))
        connection.execute(text("""
            CREATE TABLE email_codes (
                fan_id INTEGER PRIMARY KEY, code_hash TEXT, expires_at TEXT,
                attempts INTEGER, sent_at TEXT
            )
        """))
        connection.execute(text("""
            CREATE TABLE fan_sessions (
                session_id INTEGER PRIMARY KEY, fan_id INTEGER, token_hash TEXT, expires_at TEXT
            )
        """))
        connection.execute(text("""
            CREATE UNIQUE INDEX fans_account_nickname_uq
                ON fans (lower(nickname)) WHERE email_normalized IS NOT NULL
        """))
        connection.execute(
            text("INSERT INTO fans (fan_id, nickname, team, level, session_token_hash) "
                 "VALUES (1, 'Guest fan', 'HC Davos', 'beginner', :hash)"),
            {"hash": auth._hash_token(GUEST_TOKEN)},
        )
    app.dependency_overrides[get_engine] = lambda: engine
    auth.failed_logins = auth.FailedLogins(auth.LOGIN_WINDOW_SECONDS)
    # Codes go to the log, never to a real mailbox.
    monkeypatch.delenv("RESEND_API_KEY", raising=False)
    yield engine
    app.dependency_overrides.clear()


def _profile(engine: Engine) -> tuple[str, str, str]:
    with engine.connect() as connection:
        query = text("SELECT nickname, team, level FROM fans WHERE fan_id = 1")
        return tuple(connection.execute(query).one())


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


def _add_account(engine: Engine, nickname: str, email: str) -> None:
    with engine.begin() as connection:
        connection.execute(
            text("INSERT INTO fans (nickname, team, level, session_token_hash, "
                 "email_normalized, password_hash) VALUES (:nickname, 'HC Davos', 'beginner', "
                 ":token, :email, :hash)"),
            {"nickname": nickname, "email": email, "token": email,
             "hash": auth.password_hash.hash(CREDENTIALS["password"])},
        )


def _login(identifier: str, password: str = CREDENTIALS["password"]) -> int:
    response = TestClient(app).post(
        "/api/v1/auth/login", json={"email": identifier, "password": password}
    )
    return response.status_code


@pytest.mark.parametrize(
    "identifier", ["testuser 1", "TestUser 1", " testuser 1 ", "t1@example.com"]
)
def test_login_with_nickname_or_email(engine: Engine, identifier: str) -> None:
    _add_account(engine, "testuser 1", "t1@example.com")
    assert _login(identifier) == 200


def test_login_with_nickname_needs_the_right_password(engine: Engine) -> None:
    _add_account(engine, "testuser 1", "t1@example.com")
    assert _login("testuser 1", "falsches-passwort") == 401


def test_guest_nickname_cannot_log_in(engine: Engine) -> None:
    assert _login("Guest fan") == 401


def test_register_rejects_a_taken_nickname(engine: Engine) -> None:
    _add_account(engine, "testuser 1", "t1@example.com")
    response = TestClient(app).post(
        "/api/v1/auth/register",
        headers={"X-Fan-Token": GUEST_TOKEN},
        json={**CREDENTIALS, "nickname": "TESTUSER 1"},
    )
    assert response.status_code == 409
    assert "nickname" in response.json()["detail"]
    assert _profile(engine) == ("Guest fan", "HC Davos", "beginner")


def _fan_count(engine: Engine) -> int:
    with engine.connect() as connection:
        return connection.execute(text("SELECT count(*) FROM fans")).scalar_one()


def test_register_without_a_guest_creates_the_account(engine: Engine) -> None:
    response = TestClient(app).post(
        "/api/v1/auth/register", json={**CREDENTIALS, "nickname": "newfan", "team": "SCL Tigers"}
    )
    assert response.status_code == 200
    with engine.connect() as connection:
        row = connection.execute(text(
            "SELECT nickname, team, level, email_normalized FROM fans WHERE nickname = 'newfan'"
        )).one()
    assert tuple(row) == ("newfan", "SCL Tigers", "beginner", "fan@example.com")


def test_register_without_a_guest_needs_a_nickname(engine: Engine) -> None:
    response = TestClient(app).post("/api/v1/auth/register", json=CREDENTIALS)
    assert response.status_code == 422
    assert _fan_count(engine) == 1


def test_failed_register_without_a_guest_leaves_no_fan(engine: Engine) -> None:
    _add_account(engine, "taken", "t1@example.com")
    before = _fan_count(engine)
    response = TestClient(app).post(
        "/api/v1/auth/register",
        json={**CREDENTIALS, "email": "t1@example.com", "nickname": "other"},
    )
    assert response.status_code == 409
    assert _fan_count(engine) == before
