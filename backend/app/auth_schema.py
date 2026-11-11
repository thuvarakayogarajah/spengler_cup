"""Apply only additive auth schema repairs to existing local/deployed databases."""
from pathlib import Path

from sqlalchemy import text
from sqlalchemy.engine import Engine

from .database import get_engine

# Applied automatically on startup, in order, each at most once. Only additive changes belong
# here: the SQL has no data-file reads and never changes match or answer rows.
AUTO_MIGRATIONS = ("010_auth_bootstrap", "013_team_choice")
MIGRATIONS_DIR = Path(__file__).resolve().parents[1] / "migrations"


def ensure_auth_schema(engine: Engine) -> None:
    if engine.dialect.name != "postgresql":
        return
    with engine.begin() as connection:
        connection.execute(text("SELECT pg_advisory_xact_lock(7456010)"))
        connection.execute(text("""CREATE TABLE IF NOT EXISTS fanquest_schema_migrations (
            version TEXT PRIMARY KEY, applied_at TIMESTAMPTZ NOT NULL DEFAULT now())"""))
        for version in AUTO_MIGRATIONS:
            applied = connection.execute(
                text("SELECT 1 FROM fanquest_schema_migrations WHERE version = :version"),
                {"version": version},
            ).first()
            if applied:
                continue
            # Comment lines go first: a ";" inside a comment must not split a statement.
            sql = "\n".join(
                line for line in (MIGRATIONS_DIR / f"{version}.sql").read_text().splitlines()
                if not line.lstrip().startswith("--")
            )
            for statement in sql.split(";"):
                if statement.strip():
                    connection.execute(text(statement))
            connection.execute(
                text("INSERT INTO fanquest_schema_migrations (version) VALUES (:version)"),
                {"version": version},
            )


if __name__ == "__main__":
    ensure_auth_schema(get_engine())
    print("Auth schema is up to date.")
