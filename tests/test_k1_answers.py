"""K1 answer checking per level; no match data or database is accessed."""

from __future__ import annotations

import pytest
from fastapi import HTTPException

from backend.app.main import _k1_correct

SAVED = {"is_goal": False, "shot_result": "Saved"}


def test_beginner_calls_goal_or_no_goal() -> None:
    assert _k1_correct({"is_goal": False}, SAVED, "beginner") is True
    assert _k1_correct({"is_goal": True}, SAVED, "beginner") is False


def test_expert_must_name_the_exact_outcome() -> None:
    assert _k1_correct({"shot_result": "Saved"}, SAVED, "expert") is True
    # No goal is not enough for experts: blocked and missed are wrong here.
    assert _k1_correct({"shot_result": "Blocked"}, SAVED, "expert") is False
    assert _k1_correct({"shot_result": "Missed"}, SAVED, "expert") is False


@pytest.mark.parametrize(
    ("answer", "level"),
    [
        ({"is_goal": False}, "expert"),
        ({"shot_result": "saved"}, "expert"),
        ({"shot_result": "Wide"}, "expert"),
        ({"shot_result": "Saved", "is_goal": False}, "expert"),
        ({"shot_result": "Saved"}, "beginner"),
        ({"is_goal": "no"}, "beginner"),
        ({}, "beginner"),
    ],
)
def test_answers_that_do_not_fit_the_level_are_rejected(answer: dict, level: str) -> None:
    with pytest.raises(HTTPException) as error:
        _k1_correct(answer, SAVED, level)
    assert error.value.status_code == 422
