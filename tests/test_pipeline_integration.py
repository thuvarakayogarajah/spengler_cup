"""Integrationstests der kompletten Pipeline.

1. Mit In-Memory-Datenquellen (laeuft immer, auch in CI ohne Daten).
2. Mit dem echten Wisehockey-Export, falls er lokal in data/tier1_data liegt.
   Die Ergebnisse werden gegen die offizielle Wisehockey-Spielerstatistik
   geprueft – so faellt sofort auf, wenn das Einlesen etwas verfaelscht.
"""

from __future__ import annotations

from pathlib import Path

import pandas as pd
import pytest

from spengler_pipeline.adapters.wisehockey_source import (
    WisehockeyEventSource,
    WisehockeyPlayerSource,
)
from spengler_pipeline.config import PipelineConfig
from spengler_pipeline.domain.models import Player, RawEvent
from spengler_pipeline.pipeline import run_pipeline

from .conftest import MAPPING_PATH, REPO_ROOT

DATA_DIR = REPO_ROOT / "data" / "tier1_data"
_PREFIX = "U.S. Collegiate Selects_HC Davos_Wisehockey_Match"
EVENTS_FILE = DATA_DIR / f"{_PREFIX}_Events_31_12_2025.csv"
STATS_FILE = DATA_DIR / f"{_PREFIX}_Statistics_31_12_2025 All.csv"


class InMemoryEventSource:
    def __init__(self, events: list[RawEvent]):
        self._events = events

    def load_events(self) -> list[RawEvent]:
        return self._events


class InMemoryPlayerSource:
    def __init__(self, players: list[Player]):
        self._players = players

    def load_players(self) -> list[Player]:
        return self._players


def test_run_pipeline_end_to_end(sample_events, sample_players, config, tmp_path: Path):
    result = run_pipeline(
        InMemoryEventSource(sample_events), InMemoryPlayerSource(sample_players), config, tmp_path
    )
    assert len(result.scenes) == 3
    assert result.scenes_path.exists()
    assert result.player_stats_path.exists()


@pytest.mark.skipif(not EVENTS_FILE.exists(), reason="Echte Wisehockey-Daten nicht vorhanden")
def test_real_match_matches_official_stats(tmp_path: Path):
    config = PipelineConfig.from_yaml(MAPPING_PATH)
    result = run_pipeline(
        WisehockeyEventSource(EVENTS_FILE, config),
        WisehockeyPlayerSource(EVENTS_FILE, config),
        config,
        tmp_path,
    )

    assert len(result.scenes) == 112
    assert sum(s.is_goal for s in result.scenes) == 9
    assert all(s.xg is not None or s.empty_net for s in result.scenes if s.is_goal)

    official = pd.read_csv(STATS_FILE, encoding="utf-8-sig")
    official_ga = {
        (row.Team, int(row.Jersey)): (int(row.G), int(row.A)) for row in official.itertuples()
    }
    ours = {(s.team_name, s.jersey_number): (s.goals, s.assists) for s in result.player_stats}

    for key, (goals, assists) in official_ga.items():
        assert ours.get(key, (0, 0)) == (goals, assists), f"Abweichung bei {key}"
