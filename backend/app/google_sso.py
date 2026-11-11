"""Sign in with Google (OpenID Connect, authorization code flow).

Needs GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET from a Google Cloud OAuth client whose
authorized redirect URI is <PUBLIC_BASE_URL>/api/v1/auth/google/callback.
"""

from __future__ import annotations

import base64
import json
import logging
import os
import secrets
import time
import urllib.error
import urllib.parse
import urllib.request
from datetime import datetime, timezone
from typing import Any

from fastapi import APIRouter, Cookie, Depends, HTTPException, Request
from fastapi.responses import RedirectResponse
from sqlalchemy import text
from sqlalchemy.engine import Connection, Engine

from .auth import _hash_token, _start_session
from .database import get_engine

router = APIRouter(prefix="/auth/google", tags=["auth"])
logger = logging.getLogger(__name__)

AUTH_URL = "https://accounts.google.com/o/oauth2/v2/auth"
TOKEN_URL = "https://oauth2.googleapis.com/token"
ISSUERS = {"accounts.google.com", "https://accounts.google.com"}
STATE_COOKIE = "google_oauth_state"
STATE_TTL_SECONDS = 10 * 60
DEFAULT_TEAM = "HC Davos"
# Two-step window (team, then nickname) where a new Google account sets up its profile once.
TEAM_SETUP_PATH = "/welcome"
SIGNED_IN_PATH = "/signed-in"
LEVELS = {"beginner", "expert"}


def _client() -> tuple[str, str] | None:
    client_id, secret = os.getenv("GOOGLE_CLIENT_ID"), os.getenv("GOOGLE_CLIENT_SECRET")
    return (client_id, secret) if client_id and secret else None


def _redirect_uri(request: Request) -> str:
    # Behind Render's proxy request.base_url is already https (uvicorn --forwarded-allow-ips).
    base = os.getenv("PUBLIC_BASE_URL") or str(request.base_url)
    return f"{base.rstrip('/')}/api/v1/auth/google/callback"


def _same_site_path(path: str | None) -> str:
    # Only paths on this site, so the login cannot send fans elsewhere afterwards.
    return path if path and path.startswith("/") and not path.startswith("//") else "/home"


def _secure_cookies() -> bool:
    return os.getenv("COOKIE_SECURE", "true").lower() == "true"


@router.get("/enabled")
def enabled() -> dict[str, bool]:
    """Lets the login page hide the Google button when no OAuth client is configured."""
    return {"enabled": _client() is not None}


@router.get("/start")
def start(
    request: Request,
    next: str | None = None,
    nickname: str | None = None,
    team: str | None = None,
    level: str | None = None,
) -> RedirectResponse:
    client = _client()
    if client is None:
        raise HTTPException(status_code=404, detail="Google sign-in is not configured")
    state = secrets.token_urlsafe(24)
    # The onboarding profile rides along in the state cookie for accounts created on return.
    saved = {
        "state": state,
        "next": _same_site_path(next),
        "nickname": (nickname or "").strip()[:40] or None,
        "team": (team or "").strip()[:80] or None,
        "level": level if level in LEVELS else None,
    }
    query = urllib.parse.urlencode({
        "client_id": client[0],
        "redirect_uri": _redirect_uri(request),
        "response_type": "code",
        "scope": "openid email profile",
        "state": state,
        "prompt": "select_account",
    })
    response = RedirectResponse(f"{AUTH_URL}?{query}", status_code=303)
    response.set_cookie(
        STATE_COOKIE,
        base64.urlsafe_b64encode(json.dumps(saved).encode()).decode(),
        max_age=STATE_TTL_SECONDS,
        httponly=True,
        secure=_secure_cookies(),
        samesite="lax",
        path="/api/v1/auth/google",
    )
    return response


def _exchange_code(code: str, request: Request, client: tuple[str, str]) -> dict[str, Any]:
    """Trades the authorization code for Google's tokens."""
    body = urllib.parse.urlencode({
        "code": code,
        "client_id": client[0],
        "client_secret": client[1],
        "redirect_uri": _redirect_uri(request),
        "grant_type": "authorization_code",
    }).encode()
    token_request = urllib.request.Request(TOKEN_URL, data=body, method="POST")
    with urllib.request.urlopen(token_request, timeout=10) as reply:
        return json.loads(reply.read())


def _id_token_claims(id_token: str, client_id: str) -> dict[str, Any]:
    # The token came straight from Google's token endpoint over TLS, so OpenID Connect allows
    # skipping the signature check; issuer, audience and expiry are still verified.
    payload = id_token.split(".")[1]
    claims = json.loads(base64.urlsafe_b64decode(payload + "=" * (-len(payload) % 4)))
    if claims.get("iss") not in ISSUERS or claims.get("aud") != client_id:
        raise ValueError("ID token is not for this app")
    if claims.get("exp", 0) < time.time():
        raise ValueError("ID token has expired")
    if not claims.get("email") or claims.get("email_verified") is not True:
        raise ValueError("Google account has no verified email address")
    return claims


def _unique_nickname(connection: Connection, wanted: str) -> str:
    base = wanted.strip()[:36] or "Fan"
    for number in range(1, 1000):
        candidate = base if number == 1 else f"{base} {number}"
        taken = connection.execute(
            text("""
                SELECT 1 FROM fans
                WHERE lower(nickname) = lower(:nickname) AND email_normalized IS NOT NULL
            """),
            {"nickname": candidate},
        ).first()
        if not taken:
            return candidate
    return f"{base} {secrets.token_hex(3)}"


def _account_for(connection: Connection, claims: dict[str, Any], saved: dict[str, Any]) -> int:
    """The fan for this Google account: linked before, matched by email, or newly created."""
    now = datetime.now(timezone.utc)
    email = claims["email"].strip().lower()
    fan_id = connection.execute(
        text("SELECT fan_id FROM fans WHERE google_sub = :sub"), {"sub": claims["sub"]}
    ).scalar()
    if fan_id is not None:
        return int(fan_id)
    # Google has verified the address, so an account registered with it is the same person.
    existing = connection.execute(
        text("""
            SELECT fan_id, email_verified_at IS NOT NULL AS verified
            FROM fans WHERE email_normalized = :email
        """),
        {"email": email},
    ).mappings().first()
    if existing is not None:
        fan_id = existing["fan_id"]
        if not existing["verified"]:
            # Whoever registered this address never proved owning it; their password and
            # sessions must not open the real owner's account.
            connection.execute(
                text("UPDATE fans SET password_hash = NULL WHERE fan_id = :fan_id"),
                {"fan_id": fan_id},
            )
            connection.execute(
                text("DELETE FROM fan_sessions WHERE fan_id = :fan_id"), {"fan_id": fan_id}
            )
        connection.execute(
            text("""
                UPDATE fans SET google_sub = :sub,
                    email_verified_at = COALESCE(email_verified_at, :now)
                WHERE fan_id = :fan_id
            """),
            {"sub": claims["sub"], "now": now, "fan_id": fan_id},
        )
        return int(fan_id)
    wanted = saved.get("nickname") or claims.get("given_name") or email.split("@")[0]
    return int(connection.execute(
        text("""
            INSERT INTO fans (nickname, team, level, session_token_hash,
                              email_normalized, google_sub, email_verified_at, team_chosen)
            VALUES (:nickname, :team, :level, :token_hash, :email, :sub, :now, :team_chosen)
            RETURNING fan_id
        """),
        {
            "nickname": _unique_nickname(connection, wanted),
            "team": saved.get("team") or DEFAULT_TEAM,
            # Without a team from onboarding, the default is only a placeholder the fan replaces.
            "team_chosen": bool(saved.get("team")),
            "level": saved.get("level") or "beginner",
            # Account fans use the session cookie; the guest token is never handed out.
            "token_hash": _hash_token(secrets.token_urlsafe(32)),
            "email": email,
            "sub": claims["sub"],
            "now": now,
        },
    ).scalar_one())


@router.get("/callback")
def callback(
    request: Request,
    code: str | None = None,
    state: str | None = None,
    google_oauth_state: str | None = Cookie(default=None),
    engine: Engine = Depends(get_engine),
) -> RedirectResponse:
    failed = RedirectResponse("/register?mode=login&google=failed", status_code=303)
    client = _client()
    try:
        saved = json.loads(base64.urlsafe_b64decode(google_oauth_state or ""))
    except ValueError:
        saved = {}
    if client is None or not code or not state or not secrets.compare_digest(
        state, str(saved.get("state", ""))
    ):
        return failed
    try:
        tokens = _exchange_code(code, request, client)
        claims = _id_token_claims(tokens["id_token"], client[0])
    except (urllib.error.URLError, TimeoutError, KeyError, ValueError) as exc:
        logger.warning("Google sign-in failed: %s", exc)
        return failed

    with engine.begin() as connection:
        fan_id = _account_for(connection, claims, saved)
        team_chosen = connection.execute(
            text("SELECT team_chosen FROM fans WHERE fan_id = :fan_id"), {"fan_id": fan_id}
        ).scalar()
        # A fan who came straight from the login page picks nickname and team before playing.
        target = _same_site_path(saved.get("next")) if team_chosen else TEAM_SETUP_PATH
        # The app's /signed-in page loads the account's profile before showing the target,
        # so the first page after Google shows the fan, not the guest profile of this browser.
        response = RedirectResponse(
            f"{SIGNED_IN_PATH}?{urllib.parse.urlencode({'next': target})}", status_code=303
        )
        _start_session(connection, response, fan_id)
    response.delete_cookie(STATE_COOKIE, path="/api/v1/auth/google")
    return response
