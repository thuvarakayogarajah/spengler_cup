"""CSRF checks (login brute-force limits now live in Supabase) with an isolated in-memory database.

No match files, notebooks or running PostgreSQL databases are accessed.
"""

from __future__ import annotations

from collections.abc import Iterator

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, text
from sqlalchemy.pool import StaticPool

from backend.app.main import app, get_engine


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
        connection.execute(text("INSERT INTO fans VALUES (1, 'fan@example.com', NULL)"))
    app.dependency_overrides[get_engine] = lambda: engine
    yield TestClient(app)
    app.dependency_overrides.clear()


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
