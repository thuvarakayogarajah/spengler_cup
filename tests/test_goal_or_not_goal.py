"""K1 clip matching with synthetic scenes; no match data or database is accessed."""

from __future__ import annotations

import pandas as pd
import pytest

from spengler_pipeline.games.goal_or_not_goal import (
    CLIPS_DIR,
    attach_clips,
    build_question,
    build_solution,
    load_clips_manifest,
)


def _scenes(*overrides: dict) -> pd.DataFrame:
    base = {
        "event_index": 7, "period": 1, "game_clock_s": 674, "shot_result": "Goal",
        "is_goal": True, "xg": 0.07, "shot_speed_kmh": 110.0, "primary_player": "Example A",
        "x_norm": 20.0, "y_norm": 3.0, "goalie_x_norm": 28.0, "goalie_y_norm": 0.0,
        "primary_team": "Home", "distance": 9.0, "angle": 12.0, "team_strength": "5v5",
    }
    return pd.DataFrame([base | row for row in (overrides or ({},))])


def _clips(*overrides: dict) -> pd.DataFrame:
    base = {"scene": "p1_0674_goal", "period": 1, "game_clock_s": 674, "clip_result": "goal"}
    return pd.DataFrame([base | row for row in (overrides or ({},))])


def test_clip_matches_scene_on_period_and_clock() -> None:
    matched, unmatched = attach_clips(_scenes(), _clips())
    assert matched["scene"].tolist() == ["p1_0674_goal"]
    assert "clip_result" not in matched.columns
    assert unmatched == []


def test_clip_in_other_period_or_second_is_not_matched() -> None:
    matched, unmatched = attach_clips(_scenes({"period": 2}, {"game_clock_s": 675}), _clips())
    assert matched.empty
    assert unmatched == ["p1_0674_goal"]


def test_clip_with_other_result_is_not_matched() -> None:
    matched, unmatched = attach_clips(_scenes({"shot_result": "Saved"}), _clips())
    assert matched.empty
    assert unmatched == ["p1_0674_goal"]


def test_two_shots_in_the_same_second_are_ambiguous() -> None:
    matched, unmatched = attach_clips(_scenes({}, {"event_index": 8}), _clips())
    assert matched.empty
    assert unmatched == ["p1_0674_goal"]


def test_question_reveals_nothing_about_the_outcome() -> None:
    matched, _ = attach_clips(_scenes(), _clips())
    row = matched.iloc[0]
    for level in ("beginner", "expert"):
        question = build_question(row, level)
        assert question["has_clip"] is True
        assert "event_index" not in question
        serialized = str(question)
        assert "p1_0674_goal" not in serialized
        assert not {"Goal", "Saved", "Blocked", "is_goal", "xg"} & set(serialized.split("'"))
    assert build_solution(row, team_avg_xg=0.1)["clip_scene"] == "p1_0674_goal"


@pytest.mark.skipif(not (CLIPS_DIR / "manifest.json").is_file(),
                    reason="The match clips are not part of this copy")
def test_every_manifest_clip_has_question_and_reveal_file() -> None:
    for scene in load_clips_manifest()["scene"]:
        assert (CLIPS_DIR / f"{scene}_frage.mp4").is_file()
        assert (CLIPS_DIR / f"{scene}_aufloesung.mp4").is_file()
