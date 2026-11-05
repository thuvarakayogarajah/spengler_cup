"""Email verification: accounts can log in before verifying, but only verified ones may answer."""

from __future__ import annotations

import hmac
from datetime import datetime, timedelta, timezone
from typing import Any

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, Field
from sqlalchemy import text
from sqlalchemy.engine import Engine

from .auth import current_fan
from .database import get_engine
from .email_codes import as_utc, hash_code, issue_code, send_code

router = APIRouter(prefix="/auth/verify-email", tags=["auth"])

RESEND_INTERVAL = timedelta(seconds=60)
MAX_CODE_ATTEMPTS = 5


class CodeSubmission(BaseModel):
    code: str = Field(min_length=6, max_length=6, pattern=r"^\d{6}$")


def _account(fan: dict[str, Any]) -> dict[str, Any]:
    if not fan.get("registered"):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Create an account first")
    return fan


@router.post("")
def verify_email(
    payload: CodeSubmission,
    fan: dict[str, Any] = Depends(current_fan),
    engine: Engine = Depends(get_engine),
) -> dict[str, bool]:
    _account(fan)
    if fan.get("email_verified"):
        return {"ok": True}
    now = datetime.now(timezone.utc)
    with engine.begin() as connection:
        row = connection.execute(
            text("SELECT code_hash, expires_at, attempts FROM email_codes WHERE fan_id = :fan_id"),
            {"fan_id": fan["fan_id"]},
        ).mappings().first()
        if row is None or as_utc(row["expires_at"]) <= now:
            raise HTTPException(status_code=400, detail="This code has expired. Request a new one.")
        if row["attempts"] >= MAX_CODE_ATTEMPTS:
            raise HTTPException(
                status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                detail="Too many wrong codes. Request a new one.",
            )
        correct = hmac.compare_digest(row["code_hash"], hash_code(fan["fan_id"], payload.code))
        if correct:
            connection.execute(
                text("UPDATE fans SET email_verified_at = :now WHERE fan_id = :fan_id"),
                {"now": now, "fan_id": fan["fan_id"]},
            )
            connection.execute(
                text("DELETE FROM email_codes WHERE fan_id = :fan_id"), {"fan_id": fan["fan_id"]}
            )
        else:
            connection.execute(
                text("UPDATE email_codes SET attempts = attempts + 1 WHERE fan_id = :fan_id"),
                {"fan_id": fan["fan_id"]},
            )
    # Raised only after the commit: inside the block it would roll back the counted attempt.
    if not correct:
        raise HTTPException(status_code=400, detail="Wrong code. Please check the email.")
    return {"ok": True}


@router.post("/resend")
def resend_code(
    fan: dict[str, Any] = Depends(current_fan),
    engine: Engine = Depends(get_engine),
) -> dict[str, bool]:
    _account(fan)
    if fan.get("email_verified"):
        return {"ok": True}
    with engine.begin() as connection:
        sent_at = connection.execute(
            text("SELECT sent_at FROM email_codes WHERE fan_id = :fan_id"),
            {"fan_id": fan["fan_id"]},
        ).scalar()
        if sent_at is not None and as_utc(sent_at) > datetime.now(timezone.utc) - RESEND_INTERVAL:
            raise HTTPException(
                status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                detail="Please wait a minute before requesting a new code.",
            )
        email = connection.execute(
            text("SELECT email_normalized FROM fans WHERE fan_id = :fan_id"),
            {"fan_id": fan["fan_id"]},
        ).scalar_one()
        code = issue_code(connection, fan["fan_id"])
    try:
        send_code(email, code)
    except RuntimeError as exc:
        raise HTTPException(status_code=status.HTTP_502_BAD_GATEWAY, detail=str(exc)) from exc
    return {"ok": True}
