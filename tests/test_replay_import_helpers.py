"""Test pure import helpers with invented in-memory values, without CSV files or DB access."""

from __future__ import annotations

import csv
import io
import sys

import pytest

from spengler_pipeline.export import replay_players
from spengler_pipeline.export.replay_players import as_copy_rows, optional_float, optional_int
from spengler_pipeline.games.goal_or_not_goal import TEAM_NAMES


def test_integer_ids_keep_precision() -> None:
    assert optional_int("9007199254740993") == 9007199254740993
    assert optional_int("123.0") == 123
    assert optional_int("") is None


@pytest.mark.parametrize("value", ["not-a-number", "1.5", "NaN", "Infinity"])
def test_invalid_integer_does_not_echo_input(value: str) -> None:
    if value == "NaN":
        assert optional_int(value) is None
    else:
        with pytest.raises(ValueError, match="^Ungueltiger ganzzahliger Wert$"):
            optional_int(value)


def test_invalid_float_does_not_echo_input() -> None:
    with pytest.raises(ValueError, match="^Ungueltige Kommazahl$"):
        optional_float("invented-confidential-value")


def test_copy_distinguishes_null_literal_marker_and_empty_text() -> None:
    encoded = as_copy_rows([(None, r"\N", "", 'Example, "quoted"', "two\nlines")])
    assert encoded.startswith('\\N,"\\N","",')
    assert next(csv.reader(io.StringIO(encoded))) == [
        r"\N",
        r"\N",
        "",
        'Example, "quoted"',
        "two\nlines",
    ]


@pytest.mark.parametrize("value", [r"\.", "first\n\\.\nlast", "first\r\n\\.\r\nlast"])
def test_copy_rejects_embedded_psql_terminators(value: str) -> None:
    with pytest.raises(ValueError, match="COPY-Endmarker"):
        as_copy_rows([(value,)])


def test_import_pipeline_and_k1_use_same_confirmed_team_names(monkeypatch, config) -> None:
    captured = []
    # Replace the verification function: this test must never contact a real DB.
    monkeypatch.setattr(replay_players, "verify_db", captured.append)
    monkeypatch.setattr(sys, "argv", ["replay_players.py", "--verify-db"])
    replay_players.main()
    args = captured[0]
    assert args.home_team == config.match.home_team == TEAM_NAMES["Home"] == "HC Davos"
    assert (
        args.away_team == config.match.away_team == TEAM_NAMES["Away"] == "U.S. Collegiate Selects"
    )
