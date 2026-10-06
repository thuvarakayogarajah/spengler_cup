from __future__ import annotations

from pathlib import Path

import pytest

from spengler_pipeline.config import PipelineConfig
from spengler_pipeline.domain.models import (
    EventType,
    MatchInfo,
    Player,
    RawEvent,
    RinkConfig,
    ShotResult,
    TeamSide,
    ZoneLabel,
)

REPO_ROOT = Path(__file__).resolve().parent.parent
MAPPING_PATH = REPO_ROOT / "config" / "column_mapping.yaml"


@pytest.fixture
def config() -> PipelineConfig:
    return PipelineConfig.from_yaml(MAPPING_PATH)


@pytest.fixture
def rink() -> RinkConfig:
    return RinkConfig(length=60, width=30, goal_line_x=26)


@pytest.fixture
def match() -> MatchInfo:
    return MatchInfo(match_id="M1", home_team="Home Team", away_team="Away Team")


@pytest.fixture
def sample_players() -> list[Player]:
    return [
        Player(player_id="10", full_name="Hugo Home", jersey_number=10,
               team_side=TeamSide.HOME, team_name="Home Team"),
        Player(player_id="11", full_name="Hanna Helper", jersey_number=11,
               team_side=TeamSide.HOME, team_name="Home Team"),
        Player(player_id="20", full_name="Anton Away", jersey_number=20,
               team_side=TeamSide.AWAY, team_name="Away Team"),
    ]


def _event(**kwargs: object) -> RawEvent:
    base: dict[str, object] = {"match_id": "M1", "period": 1, "timestamp_ms": 1_000_000}
    base.update(kwargs)
    return RawEvent(**base)  # type: ignore[arg-type]


@pytest.fixture
def sample_events() -> list[RawEvent]:
    """Ein Home-Tor mit Assist, ein gehaltener Away-Schuss ohne Wisehockey-xG,
    ein Away-Schuss aufs leere Tor und ein PuckControl ohne Spieler."""
    return [
        _event(game_time_sec=100, timestamp_ms=1_100_000, event_type=EventType.PUCK_CONTROL,
               x=0.0, y=0.0, zone_label=ZoneLabel.NEUTRAL_ZONE),
        _event(game_time_sec=200, timestamp_ms=1_200_000, event_type=EventType.SHOT,
               team_side=TeamSide.HOME, player_id="10", x=22.0, y=1.0,
               zone_label=ZoneLabel.AWAY_TEAM_ZONE, shot_result=ShotResult.GOAL,
               shot_xg=0.3, home_goalie_on_ice=True, away_goalie_on_ice=True),
        _event(game_time_sec=201, timestamp_ms=1_201_000, event_type=EventType.GOAL,
               team_side=TeamSide.HOME, player_id="10", assist1_id="11"),
        _event(game_time_sec=300, timestamp_ms=1_300_000, event_type=EventType.SHOT,
               team_side=TeamSide.AWAY, player_id="20", x=-20.0, y=0.0,
               zone_label=ZoneLabel.HOME_TEAM_ZONE, shot_result=ShotResult.SAVED,
               home_goalie_on_ice=True, away_goalie_on_ice=True),
        _event(game_time_sec=400, timestamp_ms=1_400_000, event_type=EventType.SHOT,
               team_side=TeamSide.AWAY, player_id="20", x=10.0, y=5.0,
               zone_label=ZoneLabel.AWAY_TEAM_ZONE, shot_result=ShotResult.MISSED,
               home_goalie_on_ice=False, away_goalie_on_ice=True),
    ]
