import hashlib
import os
import secrets
import threading
import time
from collections import deque
from datetime import datetime, timedelta, timezone
from typing import Any

from fastapi import APIRouter, Cookie, Depends, Header, HTTPException, Request, Response, status
from pwdlib import PasswordHash
from pydantic import BaseModel, Field, SecretStr
from sqlalchemy import text
from sqlalchemy.engine import Connection, Engine
from sqlalchemy.exc import IntegrityError

from .database import get_engine

router = APIRouter(prefix="/auth", tags=["auth"])
password_hash = PasswordHash.recommended()

SESSION_COOKIE = "session_token"
SESSION_TTL = timedelta(days=7)
MIN_PASSWORD_LENGTH = 10
# Wird geprüft, wenn die E-Mail unbekannt ist, damit die Antwortzeit nichts verrät.
DUMMY_HASH = password_hash.hash("dummy-password-for-timing")

LOGIN_WINDOW_SECONDS = 15 * 60
MAX_FAILURES_PER_EMAIL = 5
MAX_FAILURES_PER_IP = 20


class FailedLogins:
    """Fehlversuche pro Schlüssel in einem gleitenden Zeitfenster.

    Liegt im Speicher: gilt pro Prozess und ist nach einem Neustart leer.
    """

    def __init__(self, window_seconds: int) -> None:
        self._window = window_seconds
        self._attempts: dict[str, deque[float]] = {}
        self._lock = threading.Lock()

    def _prune(self, key: str, now: float) -> deque[float] | None:
        attempts = self._attempts.get(key)
        while attempts and attempts[0] <= now - self._window:
            attempts.popleft()
        if attempts is not None and not attempts:
            del self._attempts[key]
            return None
        return attempts

    def count(self, key: str) -> int:
        with self._lock:
            attempts = self._prune(key, time.monotonic())
            return len(attempts) if attempts else 0

    def add(self, key: str) -> None:
        now = time.monotonic()
        with self._lock:
            if len(self._attempts) > 10_000:  # Speicher begrenzen: alte Schlüssel wegräumen
                for stale in list(self._attempts):
                    self._prune(stale, now)
            self._attempts.setdefault(key, deque()).append(now)

    def clear(self, key: str) -> None:
        with self._lock:
            self._attempts.pop(key, None)


failed_logins = FailedLogins(LOGIN_WINDOW_SECONDS)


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
                    SELECT f.fan_id, f.nickname, f.team, f.level
                    FROM fan_sessions s JOIN fans f USING (fan_id)
                    WHERE s.token_hash = :hash AND s.expires_at > now()
                """),
                {"hash": _hash_token(session_token)},
            ).mappings().first()
            if fan:
                return {**dict(fan), "registered": True}
        if x_fan_token:
            fan = connection.execute(
                text("""
                    SELECT fan_id, nickname, team, level
                    FROM fans
                    WHERE session_token_hash = :hash AND password_hash IS NULL
                """),
                {"hash": _hash_token(x_fan_token)},
            ).mappings().first()
            if fan:
                return {**dict(fan), "registered": False}
    raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Not signed in")


def registered_fan(fan: dict[str, Any] = Depends(current_fan)) -> dict[str, Any]:
    """Fans with an account only. Guests may watch scenes but not answer or see results."""
    if not fan.get("registered"):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Create an account to answer")
    return fan


class Credentials(BaseModel):
    email: str = Field(min_length=3, max_length=254)
    password: SecretStr


class Registration(Credentials):
    """The onboarding profile replaces the guest's, which may still be the default "Guest fan"."""

    nickname: str | None = Field(default=None, min_length=1, max_length=40)
    team: str | None = Field(default=None, min_length=1, max_length=80)
    level: str | None = Field(default=None, pattern="^(beginner|expert)$")


@router.post("/register")
def register(
    payload: Registration,
    response: Response,
    fan: dict[str, Any] = Depends(current_fan),
    engine: Engine = Depends(get_engine),
) -> dict[str, bool]:
    """Stuft den aktuellen Gast-Fan zu einem Account hoch; Punkte bleiben erhalten."""
    email = payload.email.strip().lower()
    password = payload.password.get_secret_value()
    if "@" not in email:
        raise HTTPException(status_code=422, detail="Invalid email address")
    if len(password) < MIN_PASSWORD_LENGTH:
        raise HTTPException(status_code=422, detail=f"Password needs at least {MIN_PASSWORD_LENGTH} characters")

    try:
        with engine.begin() as connection:
            # Das Gast-Token wird durch einen unbekannten Hash ersetzt und ist danach wertlos.
            updated = connection.execute(
                text("""
                    UPDATE fans
                    SET email_normalized = :email, password_hash = :hash,
                        session_token_hash = :retired_token_hash,
                        nickname = COALESCE(:nickname, nickname),
                        team = COALESCE(:team, team),
                        level = COALESCE(:level, level)
                    WHERE fan_id = :fan_id AND password_hash IS NULL
                """),
                {
                    "email": email,
                    "hash": password_hash.hash(password),
                    "retired_token_hash": _hash_token(secrets.token_urlsafe(32)),
                    "fan_id": fan["fan_id"],
                    "nickname": payload.nickname.strip() if payload.nickname else None,
                    "team": payload.team,
                    "level": payload.level,
                },
            ).rowcount
            if updated == 0:
                raise HTTPException(status_code=409, detail="This fan already has an account")
            _start_session(connection, response, fan["fan_id"])
    except IntegrityError as exc:
        raise HTTPException(status_code=409, detail="Email address is already registered") from exc
    return {"ok": True}


@router.post("/login")
def login(
    payload: Credentials,
    request: Request,
    response: Response,
    engine: Engine = Depends(get_engine),
) -> dict[str, bool]:
    email = payload.email.strip().lower()
    password = payload.password.get_secret_value()

    # Vor der DB-Abfrage prüfen, damit gesperrte Versuche auch keine Rechenzeit kosten.
    email_key = f"email:{email}"
    ip_key = f"ip:{request.client.host if request.client else 'unknown'}"
    if (
        failed_logins.count(email_key) >= MAX_FAILURES_PER_EMAIL
        or failed_logins.count(ip_key) >= MAX_FAILURES_PER_IP
    ):
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="Too many failed attempts. Please try again later.",
            headers={"Retry-After": str(LOGIN_WINDOW_SECONDS)},
        )

    with engine.begin() as connection:
        fan = connection.execute(
            text("SELECT fan_id, password_hash FROM fans WHERE email_normalized = :email"),
            {"email": email},
        ).mappings().first()

        # Dieselbe Antwort und ähnliche Dauer für unbekannte E-Mail und falsches Passwort.
        stored_hash = fan["password_hash"] if fan else DUMMY_HASH
        if not password_hash.verify(password, stored_hash) or fan is None:
            failed_logins.add(email_key)
            failed_logins.add(ip_key)
            raise HTTPException(status_code=401, detail="Wrong email address or password")

        failed_logins.clear(email_key)
        _start_session(connection, response, fan["fan_id"])
    return {"ok": True}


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
def me(fan: dict[str, Any] = Depends(current_fan)) -> dict[str, Any]:
    return fan
