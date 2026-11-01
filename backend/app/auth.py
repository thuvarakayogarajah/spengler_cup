import hashlib
import os
import secrets
from datetime import datetime, timedelta


from fastapi import APIRouter, Depends, HTTPException, Response
from pydantic import BaseModel, SecretStr
from pwdlib import PasswordHash
from sqlalchemy import text
from sqlalchemy.engine import Engine

from .database import get_engine

password_hash = PasswordHash.recommended()
router = APIRouter(prefix="/auth", tags=["auth"])

class LoginRequest(BaseModel):
    email: str
    password: SecretStr


@router.post("/login")
def login(
    payload: LoginRequest,
    response: Response,
    engine: Engine = Depends(get_engine),)
    -> dict[str, bool]:
    """Login a fan and return a session token."""
    email = payload.email.strip().lower()
    password = payload.password.get_secret_value()

    with engine.connect() as connection: 
        fan = connection.execute(
            text(""""
            SELECT fan_id, password_hash
            FROM fans
            WHERE email = :email
            """),
            {"email": email},
        ).mappings().first()

# Dieselbe Antwort für unbekannte Email und falsches Passwort.

    if fan is None or not password_hash.verify(password, fan["password_hash"]):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password",
            headers={"WWW-Authenticate": "Bearer"},
        )

    # generate random token 

    token = secrets.token_urlsafe(32)
    token_digest = hashlib.sha256(token.encode()).hexdigest()
    expires_at = datetime.utcnow() + timedelta(days=7)

    with engine.begin() as connection:
        connection.execute(
            text("""
            INSERT INTO fan_sessions (fan_id, token_hash, expires_at)
            VALUES (:fan_id, :token_hash, :expires_at)
            """),
            {
                "fan_id": fan["fan_id"],
                "token_hash": token_digest,
                "expires_at": expires_at,
            },
        )

    response.set_cookie(
        key="session_token",
        value=token,
        httponly=True,
        secure= os.getenv("COOKIE_SECURE", "true").lower() == "true",
        samesite="lax",
        path="/",
        max_age=12 * 60 * 60, 
    )

    return {"ok": True}
