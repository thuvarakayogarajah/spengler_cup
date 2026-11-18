"""Login brute-force and CSRF checks with an isolated in-memory database.

No match files, notebooks or running PostgreSQL databases are accessed.
"""

from __future__ import annotations

from collections.abc import Iterator

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, text
from sqlalchemy.pool import StaticPool

from backend.app import auth
from backend.app.main import app, get_engine

EMAIL = "fan@example.com"
PASSWORD = "richtiges-passwort"


@pytest.fixture
def client() -> Iterator[TestClient]:
    engine = create_engine(
        "sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool
    )
    with engine.begin() as connection:
        connection.execute(text("""
            CREATE TABLE fans (
                fan_id INTEGER PRIMARY KEY, email_normalized TEXT, password_hash TEXT
            )
        """))
        connection.execute(text("""
            CREATE TABLE fan_sessions (
                session_id INTEGER PRIMARY KEY, fan_id INTEGER, token_hash TEXT, expires_at TEXT
            )
        """))
        connection.execute(
            text("INSERT INTO fans VALUES (1, :email, :hash)"),
            {"email": EMAIL, "hash": auth.password_hash.hash(PASSWORD)},
        )
    app.dependency_overrides[get_engine] = lambda: engine
    auth.failed_logins = auth.FailedLogins(auth.LOGIN_WINDOW_SECONDS)
    yield TestClient(app)
    app.dependency_overrides.clear()


def _login(client: TestClient, password: str, email: str = EMAIL) -> int:
    response = client.post("/api/v1/auth/login", json={"email": email, "password": password})
    return response.status_code


def test_login_sets_session_cookie(client: TestClient) -> None:
    response = client.post("/api/v1/auth/login", json={"email": EMAIL, "password": PASSWORD})
    assert response.status_code == 200
    assert "httponly" in response.headers["set-cookie"].lower()


def test_login_locks_email_after_repeated_failures(client: TestClient) -> None:
    for _ in range(auth.MAX_FAILURES_PER_EMAIL):
        assert _login(client, "falsch") == 401
    # Gesperrt, auch mit richtigem Passwort.
    assert _login(client, PASSWORD) == 429


def test_unknown_email_is_limited_like_known_email(client: TestClient) -> None:
    for _ in range(auth.MAX_FAILURES_PER_EMAIL):
        assert _login(client, "falsch", email="unbekannt@example.com") == 401
    assert _login(client, "falsch", email="unbekannt@example.com") == 429


def test_successful_login_resets_email_failures(client: TestClient) -> None:
    for _ in range(auth.MAX_FAILURES_PER_EMAIL - 1):
        assert _login(client, "falsch") == 401
    assert _login(client, PASSWORD) == 200
    assert _login(client, "falsch") == 401


def test_login_locks_ip_across_emails(client: TestClient) -> None:
    for number in range(auth.MAX_FAILURES_PER_IP):
        assert _login(client, "falsch", email=f"fan{number}@example.com") == 401
    assert _login(client, PASSWORD) == 429


def test_cross_site_write_is_rejected(client: TestClient) -> None:
    response = client.post(
        "/api/v1/auth/logout", headers={"Origin": "https://boese-seite.example"}
    )
    assert response.status_code == 403


def test_same_origin_write_is_allowed(client: TestClient) -> None:
    response = client.post("/api/v1/auth/logout", headers={"Origin": "http://testserver"})
    assert response.status_code == 204


def test_write_without_origin_is_allowed(client: TestClient) -> None:
    assert client.post("/api/v1/auth/logout").status_code == 204
