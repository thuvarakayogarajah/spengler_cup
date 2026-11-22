"""Sessions, the current fan and the account profile.

Sign-up, login and Google sign-in happen in Supabase (see supabase_auth); afterwards the
fan carries this app's own httpOnly session cookie, guests keep their X-Fan-Token.
"""

import hashlib
import os
import secrets
from datetime import datetime, timedelta, timezone
from typing import Any, Literal

from fastapi import APIRouter, Cookie, Depends, Header, HTTPException, Response, status
from pydantic import BaseModel, Field
from sqlalchemy import text
from sqlalchemy.engine import Connection, Engine
from sqlalchemy.exc import IntegrityError

from .database import get_engine
from .fan_points import FAN_POINTS

router = APIRouter(prefix="/auth", tags=["auth"])

SESSION_COOKIE = "session_token"
SESSION_TTL = timedelta(days=7)


def _hash_token(token: str) -> str:
    return hashlib.sha256(token.encode()).hexdigest()


def _start_session(connection: Connection, response: Response, fan_id: int) -> None:
    token = secrets.token_urlsafe(32)
    connection.execute(
        text("""
            INSERT INTO fan_sessions (fan_id, token_hash, expires_at)
            VALUES (:fan_id, :token_hash, :expires_at)
        """),
        {
            "fan_id": fan_id,
            "token_hash": _hash_token(token),
            "expires_at": datetime.now(timezone.utc) + SESSION_TTL,
        },
    )
    response.set_cookie(
        key=SESSION_COOKIE,
        value=token,
        httponly=True,
        secure=os.getenv("COOKIE_SECURE", "true").lower() == "true",
        samesite="lax",
        path="/",
        max_age=int(SESSION_TTL.total_seconds()),  # gleich lang wie in der DB
    )


def current_fan(
    session_token: str | None = Cookie(default=None),
    x_fan_token: str | None = Header(default=None),
    engine: Engine = Depends(get_engine),
) -> dict[str, Any]:
    """Eingeloggte Fans per Cookie, Gäste weiterhin per X-Fan-Token."""
    with engine.connect() as connection:
        if session_token:
            fan = connection.execute(
                text("""
                    SELECT f.fan_id, f.nickname, f.team, f.level,
                           f.email_verified_at IS NOT NULL AS email_verified
                    FROM fan_sessions s JOIN fans f USING (fan_id)
                    WHERE s.token_hash = :hash AND s.expires_at > now()
                """),
                {"hash": _hash_token(session_token)},
            ).mappings().first()
            if fan:
                verified = bool(fan["email_verified"])
                return {**dict(fan), "email_verified": verified, "registered": True}
        if x_fan_token:
            fan = connection.execute(
                text("""
                    SELECT fan_id, nickname, team, level
                    FROM fans
                    WHERE session_token_hash = :hash AND email_normalized IS NULL
                """),
                {"hash": _hash_token(x_fan_token)},
            ).mappings().first()
            if fan:
                return {**dict(fan), "email_verified": False, "registered": False}
    raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Not signed in")


def optional_fan(
    session_token: str | None = Cookie(default=None),
    x_fan_token: str | None = Header(default=None),
    engine: Engine = Depends(get_engine),
) -> dict[str, Any] | None:
    """The signed-in fan or guest, or None for a visitor who is only watching."""
    if not session_token and not x_fan_token:
        return None
    try:
        return current_fan(session_token, x_fan_token, engine)
    except HTTPException:
        return None


def registered_fan(fan: dict[str, Any] = Depends(current_fan)) -> dict[str, Any]:
    """Verified accounts only. Guests and unverified accounts may watch but not answer."""
    if not fan.get("registered"):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Create an account to answer")
    if not fan.get("email_verified"):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN, detail="Verify your email address to answer"
        )
    return fan


@router.post("/logout", status_code=204)
def logout(
    response: Response,
    session_token: str | None = Cookie(default=None),
    engine: Engine = Depends(get_engine),
) -> None:
    if session_token:
        with engine.begin() as connection:
            connection.execute(
                text("DELETE FROM fan_sessions WHERE token_hash = :hash"),
                {"hash": _hash_token(session_token)},
            )
    response.delete_cookie(SESSION_COOKIE, path="/")


@router.get("/me")
def me(
    fan: dict[str, Any] = Depends(current_fan), engine: Engine = Depends(get_engine)
) -> dict[str, Any]:
    if not fan.get("registered"):
        return fan
    # False only for an account created without a team (e.g. via Google, see supabase_auth).
    with engine.connect() as connection:
        chosen = connection.execute(
            text("SELECT team_chosen FROM fans WHERE fan_id = :id"), {"id": fan["fan_id"]}
        ).scalar()
    return {**fan, "team_chosen": chosen is None or bool(chosen)}


class ProfileUpdate(BaseModel):
    nickname: str = Field(min_length=1, max_length=40)
    team: str = Field(pattern=r"^(HC Davos|SCL Tigers|Adler Mannheim|U\.S\. Collegiate Selects|Frölunda HC|Ilves Tampere)$")


@router.patch("/me")
def update_profile(
    payload: ProfileUpdate,
    fan: dict[str, Any] = Depends(current_fan),
    engine: Engine = Depends(get_engine),
) -> dict[str, Any]:
    """Update account identity without changing the team fixed at registration.

    The one exception is an account created without a team (e.g. via Google): it may pick one
    here once, which then fixes the team like a registration does.
    """
    if not fan.get("registered"):
        raise HTTPException(status_code=403, detail="Log in to save your account profile")
    nickname = payload.nickname.strip()
    if not nickname:
        raise HTTPException(status_code=422, detail="Choose a nickname")
    try:
        with engine.begin() as connection:
            current = connection.execute(
                text("SELECT team, team_chosen FROM fans WHERE fan_id = :id"),
                {"id": fan["fan_id"]},
            ).mappings().one()
            if current["team"] != payload.team and current["team_chosen"]:
                raise HTTPException(
                    status_code=409,
                    detail="Your team is fixed after registration and cannot be changed",
                )
            duplicate = connection.execute(
                text("""SELECT 1 FROM fans WHERE lower(nickname) = lower(:nickname)
                        AND email_normalized IS NOT NULL AND fan_id != :id"""),
                {"nickname": nickname, "id": fan["fan_id"]},
            ).first()
            if duplicate:
                raise HTTPException(status_code=409, detail="This nickname is already taken")
            connection.execute(
                text("""UPDATE fans SET nickname = :nickname, team = :team, team_chosen = TRUE
                        WHERE fan_id = :id"""),
                {"nickname": nickname, "team": payload.team, "id": fan["fan_id"]},
            )
    except IntegrityError as exc:
        raise HTTPException(status_code=409, detail="This nickname is already taken") from exc
    return {**fan, "nickname": nickname, "team": payload.team, "team_chosen": True}


class KnowledgeLevelUpdate(BaseModel):
    level: Literal["beginner", "expert"]


@router.patch("/me/level")
def update_knowledge_level(
    payload: KnowledgeLevelUpdate,
    fan: dict[str, Any] = Depends(current_fan),
    engine: Engine = Depends(get_engine),
) -> dict[str, Any]:
    """Change explanation depth independently of account identity or scored answers."""
    if not fan.get("registered"):
        raise HTTPException(status_code=403, detail="Log in to save your account level")
    with engine.begin() as connection:
        saved = connection.execute(
            text("""UPDATE fans SET level = :level WHERE fan_id = :id
                    RETURNING nickname, team, level"""),
            {"level": payload.level, "id": fan["fan_id"]},
        ).mappings().one()
    return {**fan, **dict(saved)}


@router.get("/me/progress")
def personal_progress(
    fan: dict[str, Any] = Depends(current_fan),
    engine: Engine = Depends(get_engine),
) -> dict[str, Any]:
    """Only the current account's totals and recently answered moments."""
    if not fan.get("registered"):
        raise HTTPException(status_code=403, detail="Log in to view your personal results")
    with engine.connect() as connection:
        # The total also counts daily tasks and scored predictions, like the rankings.
        totals = connection.execute(text(f"""
            SELECT COALESCE((SELECT total_points FROM ({FAN_POINTS}) earned
                             WHERE fan_id = :id), 0) AS total_points,
                   (SELECT COUNT(*) FROM answers WHERE fan_id = :id) AS answered_challenges
        """), {"id": fan["fan_id"]}).mappings().one()
        moments = connection.execute(text("""
            SELECT a.round_id, r.game_code, r.period, a.points, a.answered_at
            FROM answers a JOIN rounds r ON r.round_id = a.round_id
            WHERE a.fan_id = :id ORDER BY a.answered_at DESC, a.round_id DESC LIMIT 10
        """), {"id": fan["fan_id"]}).mappings().all()
    return {**dict(totals), "moments": [dict(moment) for moment in moments]}
