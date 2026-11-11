"""Email codes and Google sign-in, with an isolated in-memory database.

No real emails are sent and Google is never contacted: sending and the token exchange are
replaced in every test.
"""

from __future__ import annotations

import base64
import json
import time
from collections.abc import Iterator
from datetime import datetime, timedelta, timezone
from typing import Any
from urllib.parse import parse_qs, urlsplit

import pytest
from fastapi import HTTPException
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, text
from sqlalchemy.engine import Engine
from sqlalchemy.pool import StaticPool

from backend.app import auth, email_verification, google_sso
from backend.app.auth import current_fan, registered_fan
from backend.app.main import app, get_engine

GUEST_TOKEN = "guest-token"
CLIENT_ID = "client-123.apps.googleusercontent.com"
PASSWORD = "richtiges-passwort"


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
                email_verified_at TEXT, google_sub TEXT UNIQUE,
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
        connection.execute(text("""
            CREATE TABLE email_codes (
                fan_id INTEGER PRIMARY KEY, code_hash TEXT, expires_at TEXT,
                attempts INTEGER, sent_at TEXT
            )
        """))
        connection.execute(
            text("INSERT INTO fans (fan_id, nickname, team, level, session_token_hash) "
                 "VALUES (1, 'Puckfan', 'HC Davos', 'beginner', :hash)"),
            {"hash": auth._hash_token(GUEST_TOKEN)},
        )
    app.dependency_overrides[get_engine] = lambda: engine
    monkeypatch.delenv("RESEND_API_KEY", raising=False)
    monkeypatch.setenv("GOOGLE_CLIENT_ID", CLIENT_ID)
    monkeypatch.setenv("GOOGLE_CLIENT_SECRET", "secret")
    yield engine
    app.dependency_overrides.clear()


@pytest.fixture
def sent_codes(monkeypatch: pytest.MonkeyPatch) -> list[str]:
    codes: list[str] = []
    monkeypatch.setattr(auth, "send_code", lambda _email, code: codes.append(code))
    monkeypatch.setattr(email_verification, "send_code", lambda _email, code: codes.append(code))
    return codes


def _register(email: str = "fan@example.com") -> int:
    response = TestClient(app).post(
        "/api/v1/auth/register",
        headers={"X-Fan-Token": GUEST_TOKEN},
        json={"email": email, "password": PASSWORD},
    )
    return response.status_code


def _as_unverified_account() -> None:
    # The cookie session lookup needs PostgreSQL; stand in the fan it would return.
    app.dependency_overrides[current_fan] = lambda: {
        "fan_id": 1, "nickname": "Puckfan", "team": "HC Davos", "level": "beginner",
        "registered": True, "email_verified": False,
    }


def _verify(code: str) -> Any:
    return TestClient(app).post("/api/v1/auth/verify-email", json={"code": code})


def _verified(engine: Engine, fan_id: int = 1) -> bool:
    with engine.connect() as connection:
        query = text("SELECT email_verified_at FROM fans WHERE fan_id = :fan_id")
        return connection.execute(query, {"fan_id": fan_id}).scalar() is not None


def test_register_sends_a_six_digit_code(engine: Engine, sent_codes: list[str]) -> None:
    assert _register() == 200
    assert len(sent_codes) == 1 and len(sent_codes[0]) == 6 and sent_codes[0].isdigit()
    assert not _verified(engine)


def test_the_right_code_verifies_the_email(engine: Engine, sent_codes: list[str]) -> None:
    _register()
    _as_unverified_account()
    assert _verify(sent_codes[0]).status_code == 200
    assert _verified(engine)


def test_a_wrong_code_is_rejected_and_attempts_are_limited(
    engine: Engine, sent_codes: list[str]
) -> None:
    _register()
    _as_unverified_account()
    wrong = "000000" if sent_codes[0] != "000000" else "111111"
    for _ in range(email_verification.MAX_CODE_ATTEMPTS):
        assert _verify(wrong).status_code == 400
    # Even the right code no longer works once the attempts are used up.
    assert _verify(sent_codes[0]).status_code == 429
    assert not _verified(engine)


def test_an_expired_code_is_rejected(engine: Engine, sent_codes: list[str]) -> None:
    _register()
    with engine.begin() as connection:
        past = datetime.now(timezone.utc) - timedelta(minutes=1)
        connection.execute(text("UPDATE email_codes SET expires_at = :past"), {"past": past})
    _as_unverified_account()
    assert _verify(sent_codes[0]).status_code == 400
    assert not _verified(engine)


def test_a_new_code_needs_a_minute_and_replaces_the_old_one(
    engine: Engine, sent_codes: list[str]
) -> None:
    _register()
    _as_unverified_account()
    client = TestClient(app)
    assert client.post("/api/v1/auth/verify-email/resend").status_code == 429
    with engine.begin() as connection:
        earlier = datetime.now(timezone.utc) - timedelta(minutes=2)
        connection.execute(text("UPDATE email_codes SET sent_at = :earlier"), {"earlier": earlier})
    assert client.post("/api/v1/auth/verify-email/resend").status_code == 200
    assert len(sent_codes) == 2
    if sent_codes[0] != sent_codes[1]:
        assert _verify(sent_codes[0]).status_code == 400
    assert _verify(sent_codes[1]).status_code == 200


def test_guests_cannot_verify(engine: Engine) -> None:
    response = TestClient(app).post(
        "/api/v1/auth/verify-email", headers={"X-Fan-Token": GUEST_TOKEN}, json={"code": "123456"}
    )
    assert response.status_code == 403


def test_only_verified_accounts_may_answer() -> None:
    base = {"fan_id": 1, "registered": True}
    with pytest.raises(HTTPException) as unverified:
        registered_fan({**base, "email_verified": False})
    assert unverified.value.status_code == 403
    with pytest.raises(HTTPException):
        registered_fan({"fan_id": 1, "registered": False, "email_verified": False})
    assert registered_fan({**base, "email_verified": True})["fan_id"] == 1


# Google sign-in


def _id_token(**overrides: Any) -> str:
    claims = {
        "iss": "https://accounts.google.com", "aud": CLIENT_ID, "exp": time.time() + 600,
        "sub": "google-42", "email": "Fan@Gmail.com", "email_verified": True,
        "given_name": "Gianna",
    } | overrides
    payload = base64.urlsafe_b64encode(json.dumps(claims).encode()).decode().rstrip("=")
    return f"header.{payload}.signature"


def _sign_in_with_google(monkeypatch: pytest.MonkeyPatch, id_token: str, **profile: str) -> Any:
    client = TestClient(app, follow_redirects=False)
    start = client.get("/api/v1/auth/google/start", params={"next": "/challenges", **profile})
    state = parse_qs(urlsplit(start.headers["location"]).query)["state"][0]
    monkeypatch.setattr(google_sso, "_exchange_code", lambda *_args: {"id_token": id_token})
    return client.get(
        "/api/v1/auth/google/callback",
        params={"code": "auth-code", "state": state},
        cookies={google_sso.STATE_COOKIE: start.cookies[google_sso.STATE_COOKIE]},
    )


def _accounts(engine: Engine) -> list[dict[str, Any]]:
    with engine.connect() as connection:
        rows = connection.execute(text("""
            SELECT fan_id, nickname, team, level, email_normalized, password_hash,
                   google_sub, email_verified_at, team_chosen
            FROM fans WHERE email_normalized IS NOT NULL
        """)).mappings()
        return [dict(row) for row in rows]


def test_google_start_redirects_to_google(engine: Engine) -> None:
    response = TestClient(app, follow_redirects=False).get("/api/v1/auth/google/start")
    assert response.status_code == 303
    target = urlsplit(response.headers["location"])
    assert target.netloc == "accounts.google.com"
    query = parse_qs(target.query)
    assert query["client_id"] == [CLIENT_ID]
    assert query["redirect_uri"][0].endswith("/api/v1/auth/google/callback")
    assert google_sso.STATE_COOKIE in response.cookies


def test_google_is_hidden_without_a_client(engine: Engine, monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.delenv("GOOGLE_CLIENT_ID")
    client = TestClient(app, follow_redirects=False)
    assert client.get("/api/v1/auth/google/enabled").json() == {"enabled": False}
    assert client.get("/api/v1/auth/google/start").status_code == 404


def test_google_creates_a_verified_account_with_the_profile(
    engine: Engine, monkeypatch: pytest.MonkeyPatch
) -> None:
    response = _sign_in_with_google(
        monkeypatch, _id_token(), nickname="Gianna", team="SCL Tigers", level="expert"
    )
    assert response.status_code == 303
    assert response.headers["location"] == "/signed-in?next=%2Fchallenges"
    [account] = _accounts(engine)
    assert account["email_normalized"] == "fan@gmail.com"
    assert (account["nickname"], account["team"], account["level"]) == (
        "Gianna", "SCL Tigers", "expert"
    )
    assert account["password_hash"] is None and account["email_verified_at"] is not None


def test_google_without_a_profile_asks_for_nickname_and_team(
    engine: Engine, monkeypatch: pytest.MonkeyPatch
) -> None:
    # Straight from the login page: no onboarding profile rides along.
    response = _sign_in_with_google(monkeypatch, _id_token())
    assert response.headers["location"] == "/signed-in?next=%2Fwelcome"
    [account] = _accounts(engine)
    assert account["team"] == google_sso.DEFAULT_TEAM and not account["team_chosen"]
    # Signing in again before choosing still leads to the profile.
    again = _sign_in_with_google(monkeypatch, _id_token())
    assert again.headers["location"] == "/signed-in?next=%2Fwelcome"


def test_google_with_a_profile_counts_the_team_as_chosen(
    engine: Engine, monkeypatch: pytest.MonkeyPatch
) -> None:
    _sign_in_with_google(monkeypatch, _id_token(), nickname="Gianna", team="SCL Tigers")
    [account] = _accounts(engine)
    assert account["team_chosen"]


def test_google_picks_a_free_nickname(engine: Engine, monkeypatch: pytest.MonkeyPatch) -> None:
    with engine.begin() as connection:
        connection.execute(text(
            "INSERT INTO fans (nickname, team, level, session_token_hash, email_normalized, "
            "password_hash, email_verified_at) VALUES ('Gianna', 'HC Davos', 'beginner', 'x', "
            "'other@example.com', 'hash', '2026-11-01')"
        ))
    _sign_in_with_google(monkeypatch, _id_token())
    assert {account["nickname"] for account in _accounts(engine)} == {"Gianna", "Gianna 2"}


def test_google_signs_in_the_same_account_again(
    engine: Engine, monkeypatch: pytest.MonkeyPatch
) -> None:
    _sign_in_with_google(monkeypatch, _id_token())
    _sign_in_with_google(monkeypatch, _id_token(email="renamed@gmail.com"))
    assert len(_accounts(engine)) == 1


def test_google_links_an_unverified_account_and_drops_its_password(
    engine: Engine, monkeypatch: pytest.MonkeyPatch, sent_codes: list[str]
) -> None:
    # Someone registered this address without proving they own it.
    _register("fan@gmail.com")
    _sign_in_with_google(monkeypatch, _id_token())
    [account] = _accounts(engine)
    assert account["fan_id"] == 1 and account["google_sub"] == "google-42"
    assert account["password_hash"] is None and account["email_verified_at"] is not None
    with engine.connect() as connection:
        assert connection.execute(text("SELECT count(*) FROM fan_sessions")).scalar() == 1


@pytest.mark.parametrize(
    "token",
    [
        _id_token(aud="someone-else"),
        _id_token(iss="https://evil.example"),
        _id_token(exp=time.time() - 1),
        _id_token(email_verified=False),
    ],
)
def test_google_rejects_untrusted_tokens(
    engine: Engine, monkeypatch: pytest.MonkeyPatch, token: str
) -> None:
    response = _sign_in_with_google(monkeypatch, token)
    assert response.headers["location"].startswith("/register?mode=login&google=failed")
    assert _accounts(engine) == []


def test_google_rejects_a_forged_state(engine: Engine, monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(google_sso, "_exchange_code", lambda *_args: {"id_token": _id_token()})
    response = TestClient(app, follow_redirects=False).get(
        "/api/v1/auth/google/callback", params={"code": "auth-code", "state": "forged"}
    )
    assert response.headers["location"].startswith("/register?mode=login&google=failed")
    assert _accounts(engine) == []


def test_next_path_stays_on_this_site() -> None:
    assert google_sso._same_site_path("https://evil.example") == "/home"
    assert google_sso._same_site_path("//evil.example") == "/home"
    assert google_sso._same_site_path("/challenges/tempo-check") == "/challenges/tempo-check"
