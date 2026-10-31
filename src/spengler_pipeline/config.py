"""Laedt config/column_mapping.yaml und validiert sie."""

from __future__ import annotations

import logging
from pathlib import Path

import yaml
from pydantic import BaseModel, ValidationError

from spengler_pipeline.domain.models import MatchInfo, RinkConfig
from spengler_pipeline.exceptions import ConfigError

logger = logging.getLogger(__name__)


PROJECT_ROOT = Path(__file__).parent.parent.parent
DATA_DIR = PROJECT_ROOT / "data"
RAW_DIR = DATA_DIR / "raw"
PROCESSED_DIR = DATA_DIR / "processed"
DB_PATH = DATA_DIR / "spengler.db"




class PlayerColumns(BaseModel):
    """Eine Spalten-Gruppe im CSV, aus der Spieler gelesen werden."""

    player_id: str
    player_name: str
    team_side: str


class PipelineConfig(BaseModel):
    """Column-Mapping, Spielinfo und Rink-Geometrie fuer einen Lauf.

    Als pydantic-Modell, damit Tippfehler im YAML (fehlender Block,
    falscher Typ) beim Laden auffallen und nicht erst tief im Code.
    """

    match: MatchInfo
    event_mapping: dict[str, str]
    player_columns: list[PlayerColumns]
    rink: RinkConfig

    @classmethod
    def from_yaml(cls, path: Path) -> PipelineConfig:
        if not path.exists():
            raise ConfigError(f"Mapping-Datei nicht gefunden: {path}")

        with open(path, encoding="utf-8") as f:
            raw = yaml.safe_load(f) or {}

        for required_key in ("match", "events", "players", "rink"):
            if required_key not in raw:
                raise ConfigError(f"'{required_key}'-Block fehlt in {path}")

        try:
            config = cls(
                match=raw["match"],
                event_mapping=raw["events"],
                player_columns=raw["players"],
                rink=raw["rink"],
            )
        except ValidationError as exc:
            raise ConfigError(f"Ungueltige Konfiguration in {path}: {exc}") from exc

        logger.info("Konfiguration geladen aus %s", path)
        return config
