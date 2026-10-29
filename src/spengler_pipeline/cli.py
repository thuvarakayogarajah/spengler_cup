"""CLI-Einstiegspunkt. Aus dem Repo-Ordner aufrufen:

    spengler-pipeline
    spengler-pipeline --events-path "data/tier1_data/<datei>.csv"
    spengler-pipeline --save-to-db   # Spielerstatistik zusaetzlich nach $DATABASE_URL

Oder ohne Installation:

    PYTHONPATH=src python -m spengler_pipeline.cli
"""

from __future__ import annotations

import logging
import os
import sys
from pathlib import Path

import click
from sqlalchemy import create_engine

from spengler_pipeline.adapters.wisehockey_source import (
    WisehockeyEventSource,
    WisehockeyPlayerSource,
)
from spengler_pipeline.config import PipelineConfig
from spengler_pipeline.exceptions import PipelineError
from spengler_pipeline.export.player_stats_db import save_player_stats
from spengler_pipeline.pipeline import run_pipeline

# Pfade relativ zum aktuellen Ordner (= Repo-Root bzw. /app im Docker-Container)
DEFAULT_EVENTS = Path(
    "data/tier1_data/U.S. Collegiate Selects_HC Davos_Wisehockey_Match_Events_31_12_2025.csv"
)


def _configure_logging(level: str) -> None:
    logging.basicConfig(
        level=level,
        format="%(asctime)s %(levelname)-8s %(name)s: %(message)s",
        datefmt="%H:%M:%S",
    )


def _fmt_clock(sec: int) -> str:
    return f"{sec // 60:02d}:{sec % 60:02d}"


@click.command()
@click.option(
    "--events-path",
    type=click.Path(exists=True, dir_okay=False, path_type=Path),
    default=DEFAULT_EVENTS,
    show_default=True,
    help="Wisehockey-CSV mit allen Match-Events (enthaelt auch die Spieler).",
)
@click.option(
    "--mapping-path",
    type=click.Path(exists=True, dir_okay=False, path_type=Path),
    default=Path("config/column_mapping.yaml"),
    show_default=True,
    help="Column-Mapping-Konfiguration.",
)
@click.option(
    "--output-dir",
    type=click.Path(file_okay=False, path_type=Path),
    default=Path("data/processed"),
    show_default=True,
    help="Zielordner fuer scenes.json / player_stats.json.",
)
@click.option(
    "--log-level",
    type=click.Choice(["DEBUG", "INFO", "WARNING", "ERROR"], case_sensitive=False),
    default="INFO",
    show_default=True,
)
@click.option(
    "--save-to-db",
    is_flag=True,
    help="Spielerstatistik zusaetzlich in die Datenbank ($DATABASE_URL) schreiben.",
)
def main(
    events_path: Path, mapping_path: Path, output_dir: Path, log_level: str, save_to_db: bool
) -> None:
    """Fuehrt die Spengler-Cup-Datenpipeline einmal aus."""
    _configure_logging(log_level.upper())
    logger = logging.getLogger("spengler_pipeline.cli")

    try:
        config = PipelineConfig.from_yaml(mapping_path)
        result = run_pipeline(
            WisehockeyEventSource(events_path, config),
            WisehockeyPlayerSource(events_path, config),
            config,
            output_dir,
        )
    except PipelineError as exc:
        logger.error("Pipeline abgebrochen: %s", exc)
        sys.exit(1)

    goals = [s for s in result.scenes if s.is_goal]
    click.echo(f"{len(result.scenes)} Szenen ({len(goals)} Tore) -> {result.scenes_path}")
    click.echo(f"{len(result.player_stats)} Spieler-Statistiken -> {result.player_stats_path}")
    if save_to_db:
        database_url = os.getenv("DATABASE_URL")
        if not database_url:
            logger.error("--save-to-db braucht die Umgebungsvariable DATABASE_URL")
            sys.exit(1)
        # Wie im Backend: "postgresql://…" braucht für SQLAlchemy den psycopg-Treiber.
        if database_url.startswith(("postgres://", "postgresql://")):
            database_url = "postgresql+psycopg://" + database_url.split("://", 1)[1]
        saved =save_player_stats(create_engine(database_url), result.player_stats)
        click.echo(f"{saved} Spieler-Statistiken -> Datenbank (player_stats)")
    click.echo("Tore:")
    for g in goals:
        assists = f" (Assists: {', '.join(g.assists)})" if g.assists else ""
        xg = f"xG {g.xg:.3f}" if g.xg is not None else "kein xG"
        extra = ", leeres Tor" if g.empty_net else ""
        click.echo(
            f"  {g.period}. Drittel {_fmt_clock(g.game_time_sec)}  {g.team_name}: "
            f"#{g.jersey_number} {g.full_name}{assists} – {xg}{extra}"
        )


if __name__ == "__main__":
    main()
