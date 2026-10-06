import pytest

from spengler_pipeline.domain.models import TeamSide
from spengler_pipeline.services import xg_model

GOAL_X = 26


def test_xg_is_between_0_and_1():
    for x, y in [(25, 0), (0, 0), (-29, 14), (26, 10)]:
        assert 0 <= xg_model.expected_goals(x, y, GOAL_X) <= 1


def test_closer_shot_scores_higher_than_farther_shot():
    assert xg_model.expected_goals(22, 0, GOAL_X) > xg_model.expected_goals(10, 0, GOAL_X)


def test_central_angle_beats_sharp_angle_at_same_distance():
    assert xg_model.expected_goals(18, 0, GOAL_X) > xg_model.expected_goals(26, 8, GOAL_X)


def test_shot_distance_from_slot():
    assert xg_model.shot_distance(20, 0, GOAL_X) == pytest.approx(6)
    assert xg_model.shot_distance(22, 3, GOAL_X) == pytest.approx(5)


def test_away_shots_are_mirrored_into_attacking_frame():
    assert xg_model.to_attacking_frame(-20, 3, TeamSide.AWAY) == (20, -3)
    assert xg_model.to_attacking_frame(20, 3, TeamSide.HOME) == (20, 3)


def test_mirrored_shots_get_same_xg():
    home = xg_model.to_attacking_frame(20, 3, TeamSide.HOME)
    away = xg_model.to_attacking_frame(-20, -3, TeamSide.AWAY)
    assert xg_model.expected_goals(*home, GOAL_X) == xg_model.expected_goals(*away, GOAL_X)
