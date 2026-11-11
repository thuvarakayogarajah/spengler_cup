import hashlib
import os
import secrets
import threading
import time
from collections import deque
from datetime import datetime, timedelta, timezone
from typing import Any, Literal

from fastapi import APIRouter, Cookie, Depends, Header, HTTPException, Request, Response, status
from pwdlib import PasswordHash
from pydantic import BaseModel, Field, SecretStr
from sqlalchemy import text
from sqlalchemy.engine import Connection, Engine
from sqlalchemy.exc import IntegrityError

from .database import get_engine
from .email_codes import issue_code, send_code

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


class Credentials(BaseModel):
    # Registering needs an email address; logging in also accepts the account's nickname.
    email: str = Field(min_length=1, max_length=254)
    password: SecretStr


# Team of a new account when the visitor skipped choosing one; matches DEFAULT_TEAM in the frontend.
DEFAULT_TEAM = "HC Davos"


class Registration(Credentials):
    """The onboarding profile replaces the guest's, which may still be the default "Guest fan"."""

    nickname: str | None = Field(default=None, min_length=1, max_length=40)
    team: str | None = Field(default=None, min_length=1, max_length=80)
    level: str | None = Field(default=None, pattern="^(beginner|expert)$")


@router.post("/register")
def register(
    payload: Registration,
    response: Response,
    fan: dict[str, Any] | None = Depends(optional_fan),
    engine: Engine = Depends(get_engine),
) -> dict[str, bool]:
    """Creates the account, or upgrades the current guest fan so its points carry over."""
    email = payload.email.strip().lower()
    password = payload.password.get_secret_value()
    if "@" not in email:
        raise HTTPException(status_code=422, detail="Invalid email address")
    if len(password) < MIN_PASSWORD_LENGTH:
        raise HTTPException(status_code=422, detail=f"Password needs at least {MIN_PASSWORD_LENGTH} characters")
    nickname = payload.nickname.strip() if payload.nickname else fan["nickname"] if fan else ""
    if not nickname:
        raise HTTPException(status_code=422, detail="Choose a nickname")

    try:
        with engine.begin() as connection:
            # Fans log in with their nickname too, so no two accounts may share one.
            taken = connection.execute(
                text("""
                    SELECT 1 FROM fans
                    WHERE lower(nickname) = lower(:nickname) AND email_normalized IS NOT NULL
                """),
                {"nickname": nickname},
            ).first()
            if taken:
                raise HTTPException(
                    status_code=409,
                    detail="This nickname is already taken. Please choose another one.",
                )
            if fan is None:
                # Created in the same transaction as the session, so a failed sign-up leaves no row.
                fan = dict(connection.execute(
                    text("""
                        INSERT INTO fans (nickname, team, level, session_token_hash)
                        VALUES (:nickname, :team, :level, :token_hash)
                        RETURNING fan_id
                    """),
                    {
                        "nickname": nickname,
                        "team": payload.team or DEFAULT_TEAM,
                        "level": payload.level or "beginner",
                        "token_hash": _hash_token(secrets.token_urlsafe(32)),
                    },
                ).mappings().one())
            # Das Gast-Token wird durch einen unbekannten Hash ersetzt und ist danach wertlos.
            updated = connection.execute(
                text("""
                    UPDATE fans
                    SET email_normalized = :email, password_hash = :hash,
                        session_token_hash = :retired_token_hash,
                        nickname = :nickname,
                        team = COALESCE(:team, team),
                        level = COALESCE(:level, level)
                    WHERE fan_id = :fan_id AND email_normalized IS NULL
                """),
                {
                    "email": email,
                    "hash": password_hash.hash(password),
                    "retired_token_hash": _hash_token(secrets.token_urlsafe(32)),
                    "fan_id": fan["fan_id"],
                    "nickname": nickname,
                    "team": payload.team,
                    "level": payload.level,
                },
            ).rowcount
            if updated == 0:
                raise HTTPException(status_code=409, detail="This fan already has an account")
            _start_session(connection, response, fan["fan_id"])
            code = issue_code(connection, fan["fan_id"])
    except IntegrityError as exc:
        raise HTTPException(
            status_code=409, detail="Email address or nickname is already registered"
        ) from exc
    try:
        send_code(email, code)
    except RuntimeError:
        # The account exists; the verify page offers "Send a new code".
        pass
    return {"ok": True}


@router.post("/login")
def login(
    payload: Credentials,
    request: Request,
    response: Response,
    engine: Engine = Depends(get_engine),
) -> dict[str, bool]:
    identifier = payload.email.strip().lower()
    password = payload.password.get_secret_value()

    # Vor der DB-Abfrage prüfen, damit gesperrte Versuche auch keine Rechenzeit kosten.
    email_key = f"email:{identifier}"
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
        # An email address contains "@", which a nickname from onboarding never needs.
        column = "email_normalized" if "@" in identifier else "lower(nickname)"
        fan = connection.execute(
            text(f"""
                SELECT fan_id, password_hash FROM fans
                WHERE {column} = :identifier AND email_normalized IS NOT NULL
            """),
            {"identifier": identifier},
        ).mappings().first()

        # Dieselbe Antwort und ähnliche Dauer für unbekannte E-Mail und falsches Passwort.
        # Google accounts have no password; they are checked against the dummy hash too.
        stored_hash = fan["password_hash"] if fan and fan["password_hash"] else DUMMY_HASH
        valid = password_hash.verify(password, stored_hash)
        if fan is None or not fan["password_hash"] or not valid:
            failed_logins.add(email_key)
            failed_logins.add(ip_key)
            raise HTTPException(status_code=401, detail="Wrong email, nickname or password")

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
def me(
    fan: dict[str, Any] = Depends(current_fan), engine: Engine = Depends(get_engine)
) -> dict[str, Any]:
    if not fan.get("registered"):
        return fan
    # False only for a Google account that has not picked its team yet (see google_sso).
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

    The one exception is a Google account that has not chosen its team yet: it may pick one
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
        totals = connection.execute(text("""
            SELECT COALESCE(SUM(points), 0) AS total_points, COUNT(*) AS answered_challenges
            FROM answers WHERE fan_id = :id
        """), {"id": fan["fan_id"]}).mappings().one()
        moments = connection.execute(text("""
            SELECT a.round_id, r.game_code, r.period, a.points, a.answered_at
            FROM answers a JOIN rounds r ON r.round_id = a.round_id
            WHERE a.fan_id = :id ORDER BY a.answered_at DESC, a.round_id DESC LIMIT 10
        """), {"id": fan["fan_id"]}).mappings().all()
    return {**dict(totals), "moments": [dict(moment) for moment in moments]}
