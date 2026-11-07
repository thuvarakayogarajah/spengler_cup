"""Verification codes: generating, storing (hashed) and emailing them through Resend.

Without RESEND_API_KEY (local development) the code is written to the log instead.
"""

from __future__ import annotations

import hashlib
import json
import logging
import os
import secrets
import urllib.error
import urllib.request
from datetime import datetime, timedelta, timezone

from sqlalchemy import text
from sqlalchemy.engine import Connection

logger = logging.getLogger(__name__)

CODE_TTL = timedelta(minutes=15)
RESEND_URL = "https://api.resend.com/emails"
# Resend's test sender needs no verified domain, but only delivers to the account's own address.
DEFAULT_SENDER = "Hitsch Fan Quest <onboarding@resend.dev>"


def hash_code(fan_id: int, code: str) -> str:
    return hashlib.sha256(f"{fan_id}:{code}".encode()).hexdigest()


def as_utc(value: datetime | str) -> datetime:
    # PostgreSQL returns aware datetimes, SQLite (tests) ISO strings.
    moment = datetime.fromisoformat(value) if isinstance(value, str) else value
    return moment if moment.tzinfo else moment.replace(tzinfo=timezone.utc)


def issue_code(connection: Connection, fan_id: int) -> str:
    """Stores a fresh code for the fan, replacing any earlier one, and returns it."""
    code = f"{secrets.randbelow(10**6):06d}"
    now = datetime.now(timezone.utc)
    connection.execute(
        text("""
            INSERT INTO email_codes (fan_id, code_hash, expires_at, attempts, sent_at)
            VALUES (:fan_id, :code_hash, :expires_at, 0, :sent_at)
            ON CONFLICT (fan_id) DO UPDATE
            SET code_hash = excluded.code_hash, expires_at = excluded.expires_at,
                attempts = 0, sent_at = excluded.sent_at
        """),
        {
            "fan_id": fan_id,
            "code_hash": hash_code(fan_id, code),
            "expires_at": now + CODE_TTL,
            "sent_at": now,
        },
    )
    return code


def send_code(email: str, code: str) -> None:
    """Emails the code; raises RuntimeError when Resend refuses or is unreachable."""
    api_key = os.getenv("RESEND_API_KEY")
    if not api_key:
        logger.warning("RESEND_API_KEY is not set; verification code for %s: %s", email, code)
        return
    minutes = int(CODE_TTL.total_seconds() // 60)
    body = json.dumps({
        "from": os.getenv("EMAIL_FROM") or DEFAULT_SENDER,
        "to": [email],
        "subject": f"{code} is your Hitsch Fan Quest code",
        "text": f"Your verification code is {code}. It is valid for {minutes} minutes.",
        "html": (
            f"<p>Your verification code is</p><p style=\"font-size:28px;font-weight:700;"
            f"letter-spacing:4px\">{code}</p><p>It is valid for {minutes} minutes.</p>"
        ),
    }).encode()
    request = urllib.request.Request(
        RESEND_URL,
        data=body,
        method="POST",
        headers={"Authorization": f"Bearer {api_key}", "Content-Type": "application/json"},
    )
    try:
        with urllib.request.urlopen(request, timeout=10):
            pass
    except (urllib.error.URLError, TimeoutError) as exc:
        logger.error("Sending the verification email failed: %s", exc)
        raise RuntimeError("Could not send the verification email") from exc
