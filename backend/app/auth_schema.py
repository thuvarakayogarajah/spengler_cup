"""Apply only additive auth schema repairs to existing local/deployed databases."""
from pathlib import Path

from sqlalchemy import text
from sqlalchemy.engine import Engine

from .database import get_engine


def ensure_auth_schema(engine: Engine) -> None:
    if engine.dialect.name != "postgresql":
        return
    migration = Path(__file__).resolve().parents[1] / "migrations" / "010_auth_bootstrap.sql"
    with engine.begin() as connection:
        connection.execute(text("SELECT pg_advisory_xact_lock(7456010)"))
        connection.execute(text("""CREATE TABLE IF NOT EXISTS fanquest_schema_migrations (
            version TEXT PRIMARY KEY, applied_at TIMESTAMPTZ NOT NULL DEFAULT now())"""))
        if connection.execute(text("SELECT 1 FROM fanquest_schema_migrations WHERE version = '010_auth_bootstrap'")).first():
            return
        # The SQL has no data-file reads and never changes match or answer rows.
        for statement in migration.read_text().split(";"):
            if statement.strip():
                connection.execute(text(statement))
        connection.execute(text("INSERT INTO fanquest_schema_migrations (version) VALUES ('010_auth_bootstrap')"))


if __name__ == "__main__":
    ensure_auth_schema(get_engine())
    print("Auth schema is up to date.")
