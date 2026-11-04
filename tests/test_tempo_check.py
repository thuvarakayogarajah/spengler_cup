"""K2 round building and scoring with synthetic scenes; no match data or database is accessed."""

from __future__ import annotations

import pandas as pd
import pytest
from fastapi import HTTPException

from backend.app.main import _tempo_guess, tempo_points
from spengler_pipeline.games.tempo_check import (
    build_question,
    build_solution,
    fastest_shot,
    select_scenes,
)


def _scenes(*overrides: dict) -> pd.DataFrame:
    base = {
        "event_index": 7, "period": 1, "game_clock_s": 674, "shot_result": "Goal",
        "shot_speed_kmh": 110.0, "primary_player": "Example A", "primary_team": "Home",
        "scene": "p1_0674_goal",
    }
    return pd.DataFrame([base | row for row in (overrides or ({},))])


def test_scenes_without_speed_or_outside_the_scale_are_dropped() -> None:
    scenes, log = select_scenes(_scenes(
        {}, {"shot_speed_kmh": None}, {"shot_speed_kmh": 59.9}, {"shot_speed_kmh": 180.0},
    ))
    assert scenes["shot_speed_kmh"].tolist() == [110.0, 180.0]
    assert log["with speed"] == 3


def test_fastest_shot_of_the_game() -> None:
    fastest = fastest_shot(_scenes({}, {"shot_speed_kmh": 151.26, "primary_player": "Example B"}))
    assert fastest == {"speed_kmh": 151.3, "shooter": "Example B"}


def test_question_hides_the_speed() -> None:
    row = _scenes().iloc[0]
    for level in ("beginner", "expert"):
        serialized = str(build_question(row, level))
        assert "110" not in serialized
        assert "p1_0674_goal" not in serialized


def test_levels_differ_in_scale_hint_and_comparison() -> None:
    row = _scenes().iloc[0]
    fastest = {"speed_kmh": 150.0, "shooter": "Example B"}
    beginner, expert = build_question(row, "beginner"), build_question(row, "expert")
    assert beginner["scale"] == {"min": 60, "max": 180, "step": 10}
    assert expert["scale"]["step"] == 0.1
    assert "80 km/h" in beginner["hint"]
    assert beginner["reference"]["speed_kmh"] == 80
    assert "hint" not in expert and "reference" not in expert
    assert "fastest_shot" not in build_solution(row, "beginner", fastest)
    assert build_solution(row, "expert", fastest)["fastest_shot"] == fastest


@pytest.mark.parametrize(
    ("deviation", "points"), [(0, 10), (5, 10), (5.1, 7), (10, 7), (20, 4), (20.1, 0), (120, 0)]
)
def test_points_depend_on_deviation(deviation: float, points: int) -> None:
    assert tempo_points(deviation) == points


QUESTION = {"scale": {"min": 60, "max": 180, "step": 10}}


@pytest.mark.parametrize("guess", [60, 120.5, 180])
def test_valid_guess(guess: float) -> None:
    assert _tempo_guess({"speed_kmh": guess}, QUESTION) == guess


@pytest.mark.parametrize(
    "answer",
    [{"speed_kmh": 59}, {"speed_kmh": 181}, {"speed_kmh": True}, {"speed_kmh": "100"},
     {"is_goal": True}, {"speed_kmh": 100, "is_goal": True}],
)
def test_invalid_guess_is_rejected(answer: dict) -> None:
    with pytest.raises(HTTPException) as error:
        _tempo_guess(answer, QUESTION)
    assert error.value.status_code == 422
