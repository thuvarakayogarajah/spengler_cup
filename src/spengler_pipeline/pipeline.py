"""Orchestriert ingest -> enrich -> aggregate -> export.

Nimmt EventSource/PlayerSource als Parameter (Dependency Injection), damit
Tests In-Memory-Quellen verwenden koennen und spaeter eine API-Quelle
eingesetzt werden kann, ohne diese Funktion zu aendern.
"""

from __future__ import annotations

import logging
from dataclasses import dataclass
from pathlib import Path

from spengler_pipeline.adapters.base import EventSource, PlayerSource
from spengler_pipeline.config import PipelineConfig
from spengler_pipeline.domain.models import PlayerStats, Scene
from spengler_pipeline.export.json_exporter import export_models
from spengler_pipeline.services import aggregation, enrichment

logger = logging.getLogger(__name__)


@dataclass
class PipelineResult:
    scenes: list[Scene]
    player_stats: list[PlayerStats]
    scenes_path: Path
    player_stats_path: Path


def run_pipeline(
    event_source: EventSource,
    player_source: PlayerSource,
    config: PipelineConfig,
    output_dir: Path,
) -> PipelineResult:
    logger.info("Pipeline-Lauf gestartet")

    raw_events = event_source.load_events()
    players = player_source.load_players()

    enriched_events = enrichment.enrich_events(raw_events, config.rink)
    scenes = aggregation.build_scenes(enriched_events, players, config.match)
    player_stats = aggregation.build_player_stats(enriched_events, players)

    scenes_path = export_models(scenes, output_dir / "scenes.json")
    player_stats_path = export_models(player_stats, output_dir / "player_stats.json")

    logger.info(
        "Pipeline-Lauf abgeschlossen: %d Szenen, %d Spieler", len(scenes), len(player_stats)
    )
    return PipelineResult(
        scenes=scenes,
        player_stats=player_stats,
        scenes_path=scenes_path,
        player_stats_path=player_stats_path,
    )
