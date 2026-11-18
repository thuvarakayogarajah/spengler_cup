"""Sign-up, login and Google sign-in through Supabase Auth; the app keeps its own session cookie.

The browser signs in with supabase-js and posts the Supabase access token here once. The token
is checked by asking Supabase for its user, then swapped for the usual session cookie, so every
other endpoint stays unchanged. Supabase only hands out a session once the email address is
confirmed (or Google vouches for it), so every account signed in here counts as verified.

Needs SUPABASE_URL and SUPABASE_ANON_KEY (the public anon / publishable key, safe for browsers).
"""

from __future__ import annotations

import json
import logging
import os
import secrets
import urllib.error
import urllib.request
from datetime import datetime, timezone
from typing import Any

from fastapi import APIRouter, Depends, HTTPException, Response, status
from pydantic import BaseModel, Field
from sqlalchemy import text
from sqlalchemy.engine import Connection, Engine

from .auth import _hash_token, _start_session, optional_fan
from .database import get_engine

router = APIRouter(prefix="/auth", tags=["auth"])
logger = logging.getLogger(__name__)

# Team of a new account when the visitor skipped choosing one; matches DEFAULT_TEAM in the frontend.
DEFAULT_TEAM = "HC Davos"
TEAMS = {
    "HC Davos", "SCL Tigers", "Adler Mannheim", "U.S. Collegiate Selects", "Frölunda HC",
    "Ilves Tampere",
}
LEVELS = {"beginner", "expert"}


def _config() -> tuple[str, str] | None:
    url = os.getenv("SUPABASE_URL")
    key = os.getenv("SUPABASE_ANON_KEY") or os.getenv("SUPABASE_PUBLISHABLE_KEY")
    return (url.rstrip("/"), key) if url and key else None


@router.get("/config")
def config() -> dict[str, Any]:
    """What the browser needs to start supabase-js; without it the login forms stay disabled."""
    settings = _config()
    if settings is None:
        return {"enabled": False, "url": None, "anon_key": None}
    return {"enabled": True, "url": settings[0], "anon_key": settings[1]}


def _fetch_user(access_token: str) -> dict[str, Any]:
    """Supabase's user for this access token; raises ValueError when Supabase rejects it."""
    settings = _config()
    if settings is None:
        raise HTTPException(status_code=404, detail="Supabase login is not configured")
    request = urllib.request.Request(
        f"{settings[0]}/auth/v1/user",
        headers={"apikey": settings[1], "Authorization": f"Bearer {access_token}"},
    )
    try:
        with urllib.request.urlopen(request, timeout=10) as reply:
            return json.loads(reply.read())
    except urllib.error.HTTPError as exc:
        raise ValueError(f"Supabase rejected the token ({exc.code})") from exc
    except (urllib.error.URLError, TimeoutError) as exc:
        logger.error("Supabase is unreachable: %s", exc)
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY, detail="Login service is unreachable"
        ) from exc


def _nickname_taken(connection: Connection, nickname: str, except_fan: int | None = None) -> bool:
    return connection.execute(
        text("""
            SELECT 1 FROM fans
            WHERE lower(nickname) = lower(:nickname) AND email_normalized IS NOT NULL
              AND fan_id != :except_fan
        """),
        {"nickname": nickname, "except_fan": except_fan or 0},
    ).first() is not None


def _unique_nickname(connection: Connection, wanted: str, except_fan: int | None = None) -> str:
    base = wanted.strip()[:36] or "Fan"
    for number in range(1, 1000):
        candidate = base if number == 1 else f"{base} {number}"
        if not _nickname_taken(connection, candidate, except_fan):
            return candidate
    return f"{base} {secrets.token_hex(3)}"


@router.get("/nickname-available")
def nickname_available(
    nickname: str, engine: Engine = Depends(get_engine)
) -> dict[str, bool]:
    """Checked before sign-up, so the confirmation email is not sent for a taken nickname."""
    with engine.connect() as connection:
        return {"available": not _nickname_taken(connection, nickname.strip())}


class SessionExchange(BaseModel):
    access_token: str = Field(min_length=1, max_length=8192)
    # The onboarding profile of this browser; sign-ups also carry it in Supabase's user metadata.
    nickname: str | None = Field(default=None, max_length=40)
    team: str | None = Field(default=None, max_length=80)
    level: str | None = Field(default=None, max_length=20)


def _profile(user: dict[str, Any], payload: SessionExchange) -> dict[str, str | None]:
    # Metadata travels with the confirmation link, so a link opened on another device still
    # names the account; this browser's profile fills the gaps (Google has no metadata of ours).
    metadata = user.get("user_metadata") or {}
    nickname = str(metadata.get("nickname") or payload.nickname or "").strip()[:40] or None
    team = metadata.get("team") or payload.team
    level = metadata.get("level") or payload.level
    full_name = str(metadata.get("full_name") or metadata.get("name") or "").strip()
    return {
        "nickname": nickname,
        "team": team if team in TEAMS else None,
        "level": level if level in LEVELS else None,
        "name": full_name.split(" ")[0] if full_name else None,
    }


def _account_for(
    connection: Connection,
    user: dict[str, Any],
    profile: dict[str, str | None],
    guest: dict[str, Any] | None,
) -> int:
    """The fan for this Supabase user: linked, matched by email, an upgraded guest, or new."""
    now = datetime.now(timezone.utc)
    user_id = str(user["id"])
    email = str(user["email"]).strip().lower()
    fan_id = connection.execute(
        text("SELECT fan_id FROM fans WHERE supabase_user_id = :uid"), {"uid": user_id}
    ).scalar()
    if fan_id is not None:
        return int(fan_id)

    # Supabase has confirmed the address, so an older account with it is the same person.
    existing = connection.execute(
        text("""
            SELECT fan_id, email_verified_at IS NOT NULL AS verified
            FROM fans WHERE email_normalized = :email
        """),
        {"email": email},
    ).mappings().first()
    if existing is not None:
        if not existing["verified"]:
            # Whoever registered this address before never proved owning it; their sessions
            # must not stay inside the real owner's account.
            connection.execute(
                text("DELETE FROM fan_sessions WHERE fan_id = :fan_id"),
                {"fan_id": existing["fan_id"]},
            )
        connection.execute(
            text("""
                UPDATE fans SET supabase_user_id = :uid,
                    email_verified_at = COALESCE(email_verified_at, :now)
                WHERE fan_id = :fan_id
            """),
            {"uid": user_id, "now": now, "fan_id": existing["fan_id"]},
        )
        return int(existing["fan_id"])

    if guest is not None:
        # The guest becomes the account, so the points collected so far carry over.
        wanted = profile["nickname"] or guest["nickname"]
        connection.execute(
            text("""
                UPDATE fans
                SET email_normalized = :email, supabase_user_id = :uid, email_verified_at = :now,
                    nickname = :nickname, team = COALESCE(:team, team),
                    level = COALESCE(:level, level),
                    -- The guest token is replaced by an unknown hash and is worthless afterwards.
                    session_token_hash = :retired
                WHERE fan_id = :fan_id AND email_normalized IS NULL
            """),
            {
                "email": email, "uid": user_id, "now": now,
                "nickname": _unique_nickname(connection, wanted, guest["fan_id"]),
                "team": profile["team"], "level": profile["level"],
                "retired": _hash_token(secrets.token_urlsafe(32)), "fan_id": guest["fan_id"],
            },
        )
        return int(guest["fan_id"])

    wanted = profile["nickname"] or profile["name"] or email.split("@")[0]
    return int(connection.execute(
        text("""
            INSERT INTO fans (nickname, team, level, session_token_hash,
                              email_normalized, supabase_user_id, email_verified_at, team_chosen)
            VALUES (:nickname, :team, :level, :token_hash, :email, :uid, :now, :team_chosen)
            RETURNING fan_id
        """),
        {
            "nickname": _unique_nickname(connection, wanted),
            "team": profile["team"] or DEFAULT_TEAM,
            # Without a team from onboarding, the default is only a placeholder the fan replaces.
            "team_chosen": profile["team"] is not None,
            "level": profile["level"] or "beginner",
            # Account fans use the session cookie; the guest token is never handed out.
            "token_hash": _hash_token(secrets.token_urlsafe(32)),
            "email": email,
            "uid": user_id,
            "now": now,
        },
    ).scalar_one())


@router.post("/session")
def start_session(
    payload: SessionExchange,
    response: Response,
    fan: dict[str, Any] | None = Depends(optional_fan),
    engine: Engine = Depends(get_engine),
) -> dict[str, bool]:
    """Swaps a Supabase access token for the app's session cookie."""
    try:
        user = _fetch_user(payload.access_token)
    except ValueError as exc:
        logger.warning("Supabase sign-in failed: %s", exc)
        raise HTTPException(
            status_code=401, detail="Sign-in expired. Please log in again."
        ) from exc
    if not user.get("id") or not user.get("email") or not user.get("email_confirmed_at"):
        raise HTTPException(status_code=403, detail="Confirm your email address first")

    guest = fan if fan and not fan.get("registered") else None
    with engine.begin() as connection:
        fan_id = _account_for(connection, user, _profile(user, payload), guest)
        team_chosen = connection.execute(
            text("SELECT team_chosen FROM fans WHERE fan_id = :fan_id"), {"fan_id": fan_id}
        ).scalar()
        _start_session(connection, response, fan_id)
    return {"ok": True, "team_chosen": team_chosen is None or bool(team_chosen)}
