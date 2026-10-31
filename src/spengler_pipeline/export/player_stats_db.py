"""Schreibt die Spielerstatistik in PostgreSQL, damit die API sie für die
Spielerkarten ausliefern kann. Die API selbst liest keine Pipeline-Dateien."""

from __future__ import annotations

import logging
from collections.abc import Sequence

from sqlalchemy import text
from sqlalchemy.engine import Engine

from spengler_pipeline.domain.models import PlayerStats

logger = logging.getLogger(__name__)


def save_player_stats(engine: Engine, stats: Sequence[PlayerStats]) -> int:
    """Ersetzt den kompletten Inhalt von player_stats (aktuell ein Spiel)."""
    rows = [s.model_dump(mode="json") for s in stats]
    with engine.begin() as con:
        con.execute(text("DELETE FROM player_stats"))
        if rows:
            con.execute(
                text("""
                    INSERT INTO player_stats (
                        player_id, full_name, jersey_number, team_name, shot_attempts,
                        shots_on_goal, goals, assists, points, xg_total
                    ) VALUES (
                        :player_id, :full_name, :jersey_number, :team_name, :shot_attempts,
                        :shots_on_goal, :goals, :assists, :points, :xg_total
                    )
                """),
                rows,
            )
    logger.info("%d Spieler-Statistiken in die Datenbank geschrieben", len(rows))
    return len(rows)
