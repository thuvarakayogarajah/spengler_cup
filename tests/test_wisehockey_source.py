from __future__ import annotations

import csv
from pathlib import Path

import pytest

from spengler_pipeline.adapters.wisehockey_source import (
    WisehockeyEventSource,
    WisehockeyPlayerSource,
    parse_coordinate,
    parse_player_name,
)
from spengler_pipeline.domain.models import EventType, TeamSide
from spengler_pipeline.exceptions import DataValidationError

COLUMNS = [
    "Period", "MatchClock", "Timestamp", "EventType", "TeamStrengthType", "HomeGoalieOnIce",
    "AwayGoalieOnIce", "EventPosition", "EventStartCoordinate", "EventPrimaryPlayerId",
    "EventPrimaryPlayerName", "EventPrimaryTeam", "EventSecondaryPlayerId",
    "EventSecondaryPlayerName", "EventSecondaryTeam", "ShotResult", "ShotSpeed", "ShotXG",
    "GoalAssist1Id", "GoalAssist2Id",
]

ROWS = [
    # PuckControl ohne Spieler (kommt in echten Daten oft vor)
    ["1", "10", "1767180000000", "PuckControl", "FullStrength", "TRUE", "TRUE", "NeutralZone",
     "-1.5,0.2", "", "", "", "", "", "", "", "", "", "", ""],
    # Pass mit Sender und Empfaenger
    ["1", "12", "1767180002000", "Pass", "FullStrength", "TRUE", "TRUE", "AwayTeamZone",
     "-7.6,3", "888057609", "#9 Jack Musa", "Home", "888057610", "#18 Aiden Fink", "Home",
     "", "", "", "", ""],
    # Schuss mit Wisehockey-xG
    ["1", "14", "1767180004000", "Shot", "FullStrength", "TRUE", "TRUE", "HomeTeamZone",
     "-19.6,-0.6", "345038", "#19 Adam Tambellini", "Away", "", "", "", "Goal", "120.5",
     "0.122", "", ""],
    # Goal-Event mit Assist
    ["1", "15", "1767180005000", "Goal", "FullStrength", "TRUE", "TRUE", "", "",
     "345038", "#19 Adam Tambellini", "Away", "", "", "", "", "", "", "153736", ""],
]


def _write_csv(path: Path, rows: list[list[str]], columns: list[str] = COLUMNS) -> Path:
    # utf-8-sig wie im echten Export (mit BOM)
    with open(path, "w", newline="", encoding="utf-8-sig") as f:
        writer = csv.writer(f)
        writer.writerow(columns)
        writer.writerows(rows)
    return path


def test_parse_coordinate():
    assert parse_coordinate("-14.3,3.4") == (-14.3, 3.4)
    assert parse_coordinate(None) == (None, None)
    with pytest.raises(ValueError):
        parse_coordinate("kaputt")


def test_parse_player_name():
    assert parse_player_name("#19 Adam Tambellini") == (19, "Adam Tambellini")
    assert parse_player_name("#9 T.J. Hughes") == (9, "T.J. Hughes")
    assert parse_player_name("Ohne Nummer") == (None, "Ohne Nummer")


def test_load_events_parses_real_format(tmp_path, config):
    events = WisehockeyEventSource(_write_csv(tmp_path / "e.csv", ROWS), config).load_events()

    assert [e.event_type for e in events] == [
        EventType.PUCK_CONTROL, EventType.PASS, EventType.SHOT, EventType.GOAL
    ]
    shot = events[2]
    assert (shot.x, shot.y) == (-19.6, -0.6)
    assert shot.player_id == "345038"  # String, nicht 345038.0
    assert shot.team_side == TeamSide.AWAY
    assert shot.shot_xg == 0.122
    assert shot.home_goalie_on_ice is True
    assert events[3].assist1_id == "153736"
    assert events[0].player_id is None


def test_exact_duplicates_are_dropped(tmp_path, config):
    path = _write_csv(tmp_path / "e.csv", ROWS + [ROWS[1]])
    assert len(WisehockeyEventSource(path, config).load_events()) == len(ROWS)


def test_missing_column_gives_clear_error(tmp_path, config):
    columns = [c for c in COLUMNS if c != "ShotXG"]
    rows = [r[: COLUMNS.index("ShotXG")] + r[COLUMNS.index("ShotXG") + 1 :] for r in ROWS]
    path = _write_csv(tmp_path / "e.csv", rows, columns)
    with pytest.raises(DataValidationError, match="ShotXG"):
        WisehockeyEventSource(path, config).load_events()


def test_too_many_invalid_rows_abort(tmp_path, config):
    broken = [r.copy() for r in ROWS]
    for r in broken:
        r[COLUMNS.index("EventType")] = "Unbekannt"
    with pytest.raises(DataValidationError):
        WisehockeyEventSource(_write_csv(tmp_path / "e.csv", broken), config).load_events()


def test_load_players_from_primary_and_secondary_columns(tmp_path, config):
    players = WisehockeyPlayerSource(_write_csv(tmp_path / "e.csv", ROWS), config).load_players()
    by_id = {p.player_id: p for p in players}

    assert set(by_id) == {"888057609", "888057610", "345038"}
    assert by_id["888057610"].full_name == "Aiden Fink"  # nur als Pass-Empfaenger vorhanden
    assert by_id["345038"].jersey_number == 19
    assert by_id["345038"].team_name == "U.S. Collegiate Selects"  # Away laut column_mapping.yaml
