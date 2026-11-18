"""Supabase sign-in swapped for the app's session, with an isolated in-memory database.

Supabase is never contacted: the user lookup is replaced in every test.
"""

from __future__ import annotations

from collections.abc import Iterator
from typing import Any

import pytest
from fastapi import HTTPException
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, text
from sqlalchemy.engine import Engine
from sqlalchemy.pool import StaticPool

from backend.app import auth, supabase_auth
from backend.app.auth import registered_fan
from backend.app.main import app, get_engine

GUEST_TOKEN = "guest-token"
USER = {
    "id": "8f0c2b4e-0000-4000-8000-000000000042",
    "email": "Fan@Example.com",
    "email_confirmed_at": "2026-11-18T10:00:00Z",
    "user_metadata": {},
}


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
                email_verified_at TEXT, google_sub TEXT, supabase_user_id TEXT UNIQUE,
                team_chosen BOOLEAN NOT NULL DEFAULT 1
            )
        """))
        connection.execute(text("""
            CREATE UNIQUE INDEX fans_account_nickname_uq
                ON fans (lower(nickname)) WHERE email_normalized IS NOT NULL
        """))
        connection.execute(text("""
            CREATE TABLE fan_sessions (
                session_id INTEGER PRIMARY KEY, fan_id INTEGER, token_hash TEXT, expires_at TEXT
            )
        """))
        connection.execute(
            text("INSERT INTO fans (fan_id, nickname, team, level, session_token_hash) "
                 "VALUES (1, 'Puckfan', 'SCL Tigers', 'expert', :hash)"),
            {"hash": auth._hash_token(GUEST_TOKEN)},
        )
    app.dependency_overrides[get_engine] = lambda: engine
    monkeypatch.setenv("SUPABASE_URL", "https://project.supabase.co/")
    monkeypatch.setenv("SUPABASE_ANON_KEY", "public-anon-key")
    yield engine
    app.dependency_overrides.clear()


def _as_supabase_user(monkeypatch: pytest.MonkeyPatch, **overrides: Any) -> None:
    user = USER | overrides

    def fetch(token: str) -> dict[str, Any]:
        if token != "valid-token":
            raise ValueError("Supabase rejected the token (401)")
        return user

    monkeypatch.setattr(supabase_auth, "_fetch_user", fetch)


def _sign_in(token: str = "valid-token", guest: bool = False, **profile: str) -> Any:
    headers = {"X-Fan-Token": GUEST_TOKEN} if guest else {}
    return TestClient(app).post(
        "/api/v1/auth/session", headers=headers, json={"access_token": token, **profile}
    )


def _accounts(engine: Engine) -> list[dict[str, Any]]:
    with engine.connect() as connection:
        rows = connection.execute(text("""
            SELECT fan_id, nickname, team, level, email_normalized, supabase_user_id,
                   email_verified_at, team_chosen, session_token_hash
            FROM fans WHERE email_normalized IS NOT NULL
        """)).mappings()
        return [dict(row) for row in rows]


def _add_account(engine: Engine, nickname: str, email: str, verified: bool = True) -> None:
    with engine.begin() as connection:
        fan_id = connection.execute(
            text("INSERT INTO fans (nickname, team, level, session_token_hash, email_normalized, "
                 "email_verified_at) VALUES (:nickname, 'HC Davos', 'beginner', :token, :email, "
                 ":verified) RETURNING fan_id"),
            {"nickname": nickname, "email": email, "token": email,
             "verified": "2026-01-01" if verified else None},
        ).scalar_one()
        connection.execute(
            text("INSERT INTO fan_sessions (fan_id, token_hash, expires_at) "
                 "VALUES (:fan_id, 'old-session', '2999-01-01')"),
            {"fan_id": fan_id},
        )


def test_config_exposes_only_the_public_key(engine: Engine) -> None:
    reply = TestClient(app).get("/api/v1/auth/config").json()
    assert reply == {
        "enabled": True, "url": "https://project.supabase.co", "anon_key": "public-anon-key"
    }


def test_config_is_disabled_without_supabase(
    engine: Engine, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.delenv("SUPABASE_URL")
    assert TestClient(app).get("/api/v1/auth/config").json()["enabled"] is False


def test_sign_in_creates_a_verified_account_with_a_session_cookie(
    engine: Engine, monkeypatch: pytest.MonkeyPatch
) -> None:
    _as_supabase_user(monkeypatch)
    response = _sign_in(nickname="Gianna", team="Adler Mannheim", level="expert")
    assert response.status_code == 200
    assert response.json() == {"ok": True, "team_chosen": True}
    assert "httponly" in response.headers["set-cookie"].lower()
    [account] = _accounts(engine)
    assert (account["nickname"], account["team"], account["level"]) == (
        "Gianna", "Adler Mannheim", "expert"
    )
    assert account["email_normalized"] == "fan@example.com"
    assert account["supabase_user_id"] == USER["id"]
    assert account["email_verified_at"] is not None


def test_metadata_from_sign_up_wins_over_this_browser(
    engine: Engine, monkeypatch: pytest.MonkeyPatch
) -> None:
    # The confirmation link may be opened on another device with a different local profile.
    metadata = {"nickname": "Gianna", "team": "Ilves Tampere", "level": "expert"}
    _as_supabase_user(monkeypatch, user_metadata=metadata)
    _sign_in(nickname="Other", team="HC Davos", level="beginner")
    [account] = _accounts(engine)
    assert (account["nickname"], account["team"], account["level"]) == (
        "Gianna", "Ilves Tampere", "expert"
    )


def test_sign_in_without_a_team_asks_for_one(
    engine: Engine, monkeypatch: pytest.MonkeyPatch
) -> None:
    _as_supabase_user(monkeypatch, user_metadata={"full_name": "Gianna Muster"})
    assert _sign_in().json()["team_chosen"] is False
    [account] = _accounts(engine)
    assert account["nickname"] == "Gianna" and account["team"] == supabase_auth.DEFAULT_TEAM


def test_unknown_teams_and_levels_are_ignored(
    engine: Engine, monkeypatch: pytest.MonkeyPatch
) -> None:
    _as_supabase_user(monkeypatch, user_metadata={"team": "Evil FC", "level": "pro"})
    _sign_in(nickname="Gianna")
    [account] = _accounts(engine)
    assert (account["team"], account["level"]) == (supabase_auth.DEFAULT_TEAM, "beginner")


def test_a_guest_becomes_the_account_and_keeps_its_points(
    engine: Engine, monkeypatch: pytest.MonkeyPatch
) -> None:
    _as_supabase_user(monkeypatch)
    _sign_in(guest=True)
    [account] = _accounts(engine)
    assert account["fan_id"] == 1
    assert (account["nickname"], account["team"], account["level"]) == (
        "Puckfan", "SCL Tigers", "expert"
    )
    # The guest token stops working once the session cookie takes over.
    assert account["session_token_hash"] != auth._hash_token(GUEST_TOKEN)


def test_signing_in_again_reuses_the_account(
    engine: Engine, monkeypatch: pytest.MonkeyPatch
) -> None:
    _as_supabase_user(monkeypatch)
    _sign_in(nickname="Gianna")
    _as_supabase_user(monkeypatch, email="renamed@example.com")
    _sign_in(nickname="Gianna")
    assert len(_accounts(engine)) == 1


def test_an_older_account_is_linked_by_its_email(
    engine: Engine, monkeypatch: pytest.MonkeyPatch
) -> None:
    _add_account(engine, "Oldtimer", "fan@example.com")
    _as_supabase_user(monkeypatch)
    _sign_in(nickname="Someone new")
    [account] = _accounts(engine)
    assert account["nickname"] == "Oldtimer" and account["supabase_user_id"] == USER["id"]
    with engine.connect() as connection:
        assert connection.execute(text("SELECT count(*) FROM fan_sessions")).scalar() == 2


def test_linking_an_unverified_account_ends_its_old_sessions(
    engine: Engine, monkeypatch: pytest.MonkeyPatch
) -> None:
    # Someone registered this address before without proving they own it.
    _add_account(engine, "Squatter", "fan@example.com", verified=False)
    _as_supabase_user(monkeypatch)
    _sign_in()
    [account] = _accounts(engine)
    assert account["email_verified_at"] is not None
    with engine.connect() as connection:
        tokens = connection.execute(text("SELECT token_hash FROM fan_sessions")).scalars().all()
    assert "old-session" not in tokens and len(tokens) == 1


def test_a_taken_nickname_gets_a_number(engine: Engine, monkeypatch: pytest.MonkeyPatch) -> None:
    _add_account(engine, "Gianna", "first@example.com")
    _as_supabase_user(monkeypatch)
    _sign_in(nickname="GIANNA")
    assert {account["nickname"] for account in _accounts(engine)} == {"Gianna", "GIANNA 2"}


def test_nickname_availability(engine: Engine) -> None:
    _add_account(engine, "Gianna", "first@example.com")
    client = TestClient(app)
    assert client.get("/api/v1/auth/nickname-available?nickname=gianna").json() == {
        "available": False
    }
    # Guests may share a nickname; only accounts reserve one.
    assert client.get("/api/v1/auth/nickname-available?nickname=Puckfan").json() == {
        "available": True
    }


def test_a_rejected_token_signs_nobody_in(
    engine: Engine, monkeypatch: pytest.MonkeyPatch
) -> None:
    _as_supabase_user(monkeypatch)
    response = _sign_in(token="forged")
    assert response.status_code == 401
    assert "set-cookie" not in response.headers
    assert _accounts(engine) == []


def test_an_unconfirmed_email_signs_nobody_in(
    engine: Engine, monkeypatch: pytest.MonkeyPatch
) -> None:
    _as_supabase_user(monkeypatch, email_confirmed_at=None)
    assert _sign_in().status_code == 403
    assert _accounts(engine) == []


def test_without_supabase_nobody_signs_in(engine: Engine, monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.delenv("SUPABASE_URL")
    assert _sign_in().status_code == 404


def test_only_verified_accounts_may_answer() -> None:
    base = {"fan_id": 1, "registered": True}
    with pytest.raises(HTTPException) as unverified:
        registered_fan({**base, "email_verified": False})
    assert unverified.value.status_code == 403
    with pytest.raises(HTTPException):
        registered_fan({"fan_id": 1, "registered": False, "email_verified": False})
    assert registered_fan({**base, "email_verified": True})["fan_id"] == 1
