"""K3 rule flash: the hand-written questions as rounds; no match data or database is accessed."""

from __future__ import annotations

import json

from backend.app.main import _quiz_choice
from spengler_pipeline.games.rule_flash import build_rounds


def _rounds() -> list[dict]:
    return [
        {**r, "question": json.loads(r["question"]), "solution": json.loads(r["solution"])}
        for r in build_rounds()
    ]


def test_basics_for_beginners_finer_points_for_experts() -> None:
    topics = {level: [r["question"]["topic"] for r in _rounds() if r["level"] == level]
              for level in ("beginner", "expert")}
    assert topics == {
        "beginner": ["game_length", "players_on_ice", "faceoff", "puck"],
        "expert": ["coaches_challenge", "slew_footing", "high_sticking", "equipment"],
    }


def test_every_question_has_one_right_answer_among_four() -> None:
    for r in _rounds():
        options = r["question"]["options"]
        labels = [option["label"] for option in options]
        assert [option["id"] for option in options] == ["a", "b", "c", "d"]
        assert len(set(labels)) == 4
        right = next(o for o in options if o["id"] == r["solution"]["correct"])
        assert right["label"] == r["solution"]["answer"]
        # The checker used for L1 accepts exactly these ids.
        assert _quiz_choice({"choice": right["id"]}, r["question"]) == right["id"]


def test_the_question_never_carries_the_answer() -> None:
    for r in _rounds():
        assert set(r["question"]) == {"topic", "text", "options"}
        assert r["solution"]["explanation"] and r["solution"]["rule"].startswith("Rule ")


def test_known_answers() -> None:
    answers = {r["question"]["topic"]: r["solution"]["answer"] for r in _rounds()}
    assert answers["game_length"] == "3 periods of 20 minutes"
    assert answers["players_on_ice"] == "5 skaters + 1 goaltender"
    assert answers["high_sticking"] == "Hitting an opponent with the stick above shoulder height"
