"""L3 round building and scoring with synthetic events; no match data or database is accessed."""

from __future__ import annotations

import json
import random

import pandas as pd
import pytest
from fastapi import HTTPException

from backend.app.main import _chronicle_order, chronicle_points
from spengler_pipeline.games.game_chronicle import (
    build_rounds,
    pick_events,
    select_events,
    with_score,
)


def _events(*rows: tuple) -> pd.DataFrame:
    """(period, clock, type, team, player) per event, in any order.

    A "Goal" becomes what the export has for it: a Shot with ShotResult=Goal.
    """
    return pd.DataFrame([
        {"event_index": index, "period": period, "game_clock_s": clock,
         "event_type": "Shot" if kind == "Goal" else kind,
         "shot_result": "Goal" if kind == "Goal" else None,
         "primary_team": team, "primary_player": player, "penalty_reason": "Slashing",
         "team_strength": "5v4", "xg": 0.314, "x_norm": 22.0, "y_norm": -1.5}
        for index, (period, clock, kind, team, player) in enumerate(rows)
    ])


GAME = _events(
    (1, 672, "Penalty", "Away", "#9 Example A"),
    (1, 675, "Goal", "Home", "#12 Example B"),
    (1, 1100, "Goal", "Away", "#7 Example C"),
    (2, 300, "Goal", "Home", "#12 Example B"),
    (2, 900, "Penalty", "Home", "#4 Example D"),
    (3, 50, "Goal", "Away", "#7 Example C"),
    (3, 600, "Goal", "Home", "#19 Example E"),
)


def _rounds() -> list[dict]:
    events, _ = select_events(GAME)
    return [
        {**r, "question": json.loads(r["question"]), "solution": json.loads(r["solution"])}
        for r in build_rounds(events)
    ]


def test_events_without_time_or_team_and_duplicates_are_dropped() -> None:
    events, log = select_events(_events(
        (1, 100, "Goal", "Home", None),
        (1, 100, "Goal", "Home", None),
        (1, None, "Penalty", "Away", None),
        (1, 200, "Penalty", None, None),
    ))
    assert len(events) == 1
    assert log["with period, clock and team"] == 2


def test_score_after_each_event() -> None:
    events = with_score(select_events(GAME)[0])
    assert list(zip(events["home_score"], events["away_score"], strict=True)) == [
        (0, 0), (1, 0), (1, 1), (2, 1), (2, 1), (2, 2), (3, 2),
    ]


def test_one_round_per_finished_period_and_level() -> None:
    rounds = _rounds()
    assert [(r["period"], r["level"]) for r in rounds] == [
        (2, "beginner"), (2, "expert"), (3, "beginner"), (3, "expert"),
    ]  # after period 1 there are only 3 events, too few for 5 cards


def test_only_events_up_to_the_finished_period() -> None:
    for chronicle in _rounds():
        events = chronicle["solution"]["events"]
        assert all(event["period"] <= chronicle["period"] for event in events)
        # The period that just ended always has at least one card.
        assert any(event["period"] == chronicle["period"] for event in events)


def test_cards_hide_the_time_and_ids_do_not_give_the_order_away() -> None:
    for chronicle in _rounds():
        cards = chronicle["question"]["cards"]
        assert len(cards) == 5
        assert [card["card_id"] for card in cards] == [f"c{i}" for i in range(1, len(cards) + 1)]
        # Cards are shown in display order, which is never already the solution.
        assert chronicle["solution"]["order"] != [card["card_id"] for card in cards]
        for card in cards:
            assert not {"period", "game_clock_s", "clock", "minute"} & set(card)


def test_only_experts_see_the_score() -> None:
    for chronicle in _rounds():
        has_score = all("score" in card for card in chronicle["question"]["cards"])
        assert has_score == (chronicle["level"] == "expert")


def test_player_number_and_name_are_split() -> None:
    cards = [card for r in _rounds() for card in r["question"]["cards"]]
    card = next(card for card in cards if card["player"] == "Example B")
    assert card["jersey_number"] == 12
    # Example B is on the "Home" side, which is U.S. Collegiate Selects in this match.
    assert card["team"] == "U.S. Collegiate Selects"


def test_events_in_the_same_second_are_never_combined() -> None:
    events = with_score(select_events(_events(
        (1, 100, "Goal", "Home", None),
        (1, 100, "Penalty", "Away", None),
        (1, 200, "Goal", "Away", None),
    ))[0])
    for seed in range(20):
        picked = pick_events(events, 1, 2, random.Random(seed))
        clocks = [events.at[label, "game_clock_s"] for label in picked]
        assert sorted(clocks) == [100, 200]
    # Only two different moments: three cards are not possible.
    assert pick_events(events, 1, 3, random.Random(0)) == []


def test_same_rounds_on_every_run() -> None:
    assert _rounds() == _rounds()


@pytest.mark.parametrize(
    ("placed", "points"),
    [
        ([False] * 5, 0),
        ([True] * 5, 16),
        ([True, True, False, True, False], 6),
    ],
)
def test_points_per_card_plus_bonus(placed: list[bool], points: int) -> None:
    assert chronicle_points(placed) == points


QUESTION = {"cards": [{"card_id": "c1"}, {"card_id": "c2"}, {"card_id": "c3"}]}


def test_valid_order() -> None:
    assert _chronicle_order({"order": ["c3", "c1", "c2"]}, QUESTION) == ["c3", "c1", "c2"]


@pytest.mark.parametrize(
    "answer",
    [
        {"order": ["c1", "c2"]},
        {"order": ["c1", "c1", "c2"]},
        {"order": ["c1", "c2", "c4"]},
        {"order": "c1,c2,c3"},
        {"order": ["c1", "c2", "c3"], "extra": True},
        {},
    ],
)
def test_orders_that_leave_out_or_repeat_cards_are_rejected(answer: dict) -> None:
    with pytest.raises(HTTPException) as error:
        _chronicle_order(answer, QUESTION)
    assert error.value.status_code == 422


def test_goals_come_from_the_shot_not_the_goal_event() -> None:
    events = _events((1, 675, "Goal", "Home", "#12 Shooter"))
    # The export's separate Goal event carries the assists, not the scorer.
    goal_event = events.iloc[0].to_dict() | {
        "event_index": 99, "event_type": "Goal", "shot_result": None,
        "primary_player": "#9 Other",
    }
    saved = events.iloc[0].to_dict() | {
        "event_index": 98, "game_clock_s": 300, "shot_result": "Saved",
    }
    selected, _ = select_events(pd.concat([events, pd.DataFrame([goal_event, saved])]))
    assert selected["event_index"].tolist() == [0]
    assert selected["event_type"].tolist() == ["Goal"]


def test_reveal_has_minute_strength_xg_and_shot_location() -> None:
    for chronicle in _rounds():
        for event in chronicle["solution"]["events"]:
            assert event["minute"] == event["game_clock_s"] // 60 + 1
            assert event["strength"] == "5v4"
            if "penalty_reason" in event:
                assert "xg" not in event and "shot" not in event
            else:
                assert event["xg"] == 0.31
                assert event["shot"] == {"x": 22.0, "y": -1.5}
