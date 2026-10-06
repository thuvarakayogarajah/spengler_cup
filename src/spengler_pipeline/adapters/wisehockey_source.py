"""Adapter fuer den Wisehockey-CSV-Export ("..._Match_Events_....csv").

Uebersetzt die Eigenheiten des Exports in unsere Domain-Modelle:

- Alles wird als Text eingelesen (dtype=str). Sonst macht pandas aus
  Spieler-IDs wegen leerer Zellen Floats ("888057609.0").
- keep_default_na=False: sonst wird der echte Wert "None" (z.B. in
  BluelineCrossingResult) zu NaN. Nur leere Zellen gelten als fehlend.
- Koordinaten kommen als String "x,y" und werden in zwei Zahlen zerlegt.
- Exakte Duplikat-Zeilen werden entfernt (im Spiel vom 31.12. gibt es eine
  doppelte Penalty-Zeile).
- Spielernamen kommen als "#19 Adam Tambellini" und werden in Nummer und
  Name zerlegt.

Einzelne kaputte Zeilen werden geloggt statt die Pipeline abzubrechen;
sind es zu viele, bricht sie kontrolliert ab.
"""

from __future__ import annotations

import logging
import re
from pathlib import Path
from typing import Any

import pandas as pd
from pydantic import BaseModel, ValidationError

from spengler_pipeline.config import PipelineConfig
from spengler_pipeline.domain.models import Player, RawEvent, TeamSide
from spengler_pipeline.exceptions import DataValidationError

logger = logging.getLogger(__name__)

MAX_INVALID_ROW_FRACTION = 0.1

_PLAYER_NAME_RE = re.compile(r"^#(\d{1,2})\s+(.+)$")
_BOOL_VALUES = {"TRUE": True, "FALSE": False}


def read_wisehockey_csv(path: Path) -> pd.DataFrame:
    df = pd.read_csv(
        path, encoding="utf-8-sig", dtype=str, keep_default_na=False, na_values=[""]
    )
    n_dupes = int(df.duplicated().sum())
    if n_dupes:
        logger.warning("%d exakte Duplikat-Zeilen in %s entfernt", n_dupes, path.name)
        df = df.drop_duplicates().reset_index(drop=True)
    return df


def parse_coordinate(value: Any) -> tuple[float | None, float | None]:
    """'-14.3,3.4' -> (-14.3, 3.4); leer -> (None, None)."""
    if value is None or pd.isna(value):
        return None, None
    try:
        x_str, y_str = str(value).split(",")
        return float(x_str), float(y_str)
    except ValueError as exc:
        raise ValueError(f"Koordinate nicht lesbar: {value!r}") from exc


def parse_player_name(value: str) -> tuple[int | None, str]:
    """'#19 Adam Tambellini' -> (19, 'Adam Tambellini')."""
    match = _PLAYER_NAME_RE.match(value.strip())
    if match is None:
        return None, value.strip()
    return int(match.group(1)), match.group(2)


def _require_columns(df: pd.DataFrame, columns: list[str], path: Path) -> None:
    missing = [c for c in columns if c not in df.columns]
    if missing:
        raise DataValidationError(
            f"Spalten fehlen in {path.name}: {missing} – stimmt column_mapping.yaml?",
            failed_rows=len(df),
            total_rows=len(df),
        )


def _validate_rows(records: list[dict[str, Any]], model: type[BaseModel]) -> tuple[list, int]:
    valid: list = []
    errors: list[str] = []
    for i, record in enumerate(records):
        try:
            valid.append(model(**record))
        except (ValidationError, ValueError) as exc:
            errors.append(f"Zeile {i}: {exc}".replace("\n", " ")[:200])

    if errors:
        logger.warning("%d von %d Zeilen fehlgeschlagen: %s", len(errors), len(records), errors[:5])
    return valid, len(errors)


class WisehockeyEventSource:
    def __init__(self, path: Path, config: PipelineConfig):
        self._path = path
        self._config = config

    def load_events(self) -> list[RawEvent]:
        mapping = self._config.event_mapping
        df = read_wisehockey_csv(self._path)
        _require_columns(df, list(mapping.values()), self._path)

        df = df[list(mapping.values())].rename(
            columns={raw: internal for internal, raw in mapping.items()}
        )

        records: list[dict[str, Any]] = []
        for row in df.to_dict(orient="records"):
            record = {k: (None if pd.isna(v) else v) for k, v in row.items()}
            try:
                record["x"], record["y"] = parse_coordinate(record.pop("start_coordinate"))
            except ValueError:
                record["x"] = record["y"] = "ungueltig"  # wird unten von pydantic abgelehnt
            for key in ("home_goalie_on_ice", "away_goalie_on_ice"):
                if record.get(key) is not None:
                    record[key] = _BOOL_VALUES.get(str(record[key]).upper(), record[key])
            record["match_id"] = self._config.match.match_id
            records.append(record)

        valid, n_errors = _validate_rows(records, RawEvent)
        if records and n_errors / len(records) > MAX_INVALID_ROW_FRACTION:
            raise DataValidationError(
                f"Zu viele ungueltige Event-Zeilen in {self._path.name} "
                f"({n_errors}/{len(records)} > {MAX_INVALID_ROW_FRACTION:.0%})",
                failed_rows=n_errors,
                total_rows=len(records),
            )
        logger.info("%d gueltige Events aus %s geladen", len(valid), self._path.name)
        return valid


class WisehockeyPlayerSource:
    """Baut die Spielerliste aus den Spieler-Spalten der Event-Datei."""

    def __init__(self, path: Path, config: PipelineConfig):
        self._path = path
        self._config = config

    def load_players(self) -> list[Player]:
        df = read_wisehockey_csv(self._path)
        players: dict[str, Player] = {}

        for cols in self._config.player_columns:
            _require_columns(df, [cols.player_id, cols.player_name, cols.team_side], self._path)
            subset = (
                df[[cols.player_id, cols.player_name, cols.team_side]].dropna().drop_duplicates()
            )

            for player_id, raw_name, side in subset.itertuples(index=False):
                if player_id in players:
                    if players[player_id].full_name != parse_player_name(raw_name)[1]:
                        logger.warning(
                            "Spieler-ID %s hat mehrere Namen (%s / %s) – erster wird verwendet",
                            player_id, players[player_id].full_name, raw_name,
                        )
                    continue
                jersey, full_name = parse_player_name(raw_name)
                team_side = TeamSide(side)
                players[player_id] = Player(
                    player_id=player_id,
                    full_name=full_name,
                    jersey_number=jersey,
                    team_side=team_side,
                    team_name=self._config.match.team_name(team_side),
                )

        logger.info("%d Spieler aus %s gelesen", len(players), self._path.name)
        return list(players.values())
