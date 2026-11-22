"""L1 period quiz: questions, answer checking and the summary, with synthetic events.

No match files, notebooks or running PostgreSQL databases are accessed.
"""

from __future__ import annotations

import json
import random
from collections.abc import Iterator

import pandas as pd
import pytest
from fastapi import HTTPException
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, text
from sqlalchemy.engine import Engine
from sqlalchemy.pool import StaticPool

from backend.app.auth import registered_fan
from backend.app.main import _quiz_choice, app, get_engine
from spengler_pipeline.games.period_quiz import (
    AWAY,
    HOME,
    TIE,
    Period,
    _number_options,
    build_rounds,
    even_strength_shots,
    first_scorer,
    more_shots,
    more_xg,
    select_events,
)

RESULTS = {"Goal": "Goal", "Saved": "Saved", "Missed": "Missed", "Blocked": "Blocked"}


def _events(*rows: tuple) -> pd.DataFrame:
    """(period, clock, kind, team, player, strength, xg) per event.

    kind is a shot result (Goal, Saved, Missed, Blocked) or "Penalty".
    """
    return pd.DataFrame([
        {"event_index": index, "period": period, "game_clock_s": clock,
         "event_type": "Shot" if kind in RESULTS else kind,
         "shot_result": RESULTS.get(kind), "primary_team": team, "primary_player": player,
         "team_strength": strength, "xg": xg}
        for index, (period, clock, kind, team, player, strength, xg) in enumerate(rows)
    ])


A, B, C, D = "#12 Example A", "#7 Example B", "#19 Example C", "#4 Example D"

# Period 1: Home outshoots Away 5:3, Away scores first. Period 2: a penalty and a power-play
# goal. Period 3: penalties only, so there is nothing to ask about.
GAME = _events(
    (1, 120, "Saved", "Home", A, "5v5", 0.05),
    (1, 200, "Goal", "Away", B, "5v5", 0.30),
    (1, 260, "Saved", "Home", A, "5v5", 0.08),
    (1, 400, "Goal", "Home", C, "5v5", 0.25),
    (1, 500, "Missed", "Away", D, "5v5", 0.02),
    (1, 610, "Saved", "Home", A, "5v5", 0.10),
    (1, 700, "Saved", "Away", B, "5v5", 0.07),
    (1, 800, "Blocked", "Home", C, "5v5", 0.03),
    (1, 900, "Penalty", "Away", D, "5v5", None),
    (1, 950, "Saved", "Home", C, "5v4", 0.12),
    (1, 1000, "Saved", "Away", D, "5v5", 0.06),
    (2, 100, "Penalty", "Home", A, "5v5", None),
    (2, 150, "Goal", "Away", B, "5v4", 0.40),
    (2, 300, "Saved", "Home", C, "5v5", 0.09),
    (2, 420, "Saved", "Away", D, "5v5", 0.11),
    (2, 640, "Saved", "Away", B, "5v5", 0.05),
    (2, 800, "Goal", "Home", A, "5v5", 0.20),
    (3, 100, "Penalty", "Home", A, "5v5", None),
    (3, 900, "Penalty", "Away", B, "5v5", None),
)


def _rounds(events: pd.DataFrame = GAME) -> list[dict]:
    return [
        {**r, "question": json.loads(r["question"]), "solution": json.loads(r["solution"])}
        for r in build_rounds(select_events(events)[0])
    ]


def _period(number: int, events: pd.DataFrame = GAME) -> Period:
    return Period(select_events(events)[0], number)


def test_events_without_period_or_team_are_dropped() -> None:
    events, log = select_events(_events(
        (1, 100, "Saved", "Home", A, "5v5", 0.1),
        (None, 100, "Saved", "Home", A, "5v5", 0.1),
        (1, 100, "Saved", None, A, "5v5", 0.1),
        (1, 100, "Saved", "Neutral", A, "5v5", 0.1),
    ))
    assert len(events) == 1
    assert log == {"shots and penalties": 4, "with period and team": 1}


def test_one_quiz_per_period_and_level_with_questions_in_order() -> None:
    rounds = _rounds()
    for period in (1, 2):
        for level, count in (("beginner", 8), ("expert", 10)):
            quiz = [r for r in rounds if r["period"] == period and r["level"] == level]
            assert [r["question"]["position"] for r in quiz] == list(range(1, count + 1))
            assert {r["question"]["of"] for r in quiz} == {count}


def test_a_period_without_shots_on_goal_gets_no_quiz() -> None:
    log: dict[str, int] = {}
    build_rounds(select_events(GAME)[0], log)
    assert {r["period"] for r in _rounds()} == {1, 2}
    assert log == {"period 3: no shots on goal": 0}


def test_no_period_split_means_no_questions() -> None:
    events, _ = select_events(GAME.assign(period=None))
    assert events.empty
    assert build_rounds(events) == []


def test_the_question_never_carries_the_answer() -> None:
    for r in _rounds():
        ids = [option["id"] for option in r["question"]["options"]]
        labels = [option["label"] for option in r["question"]["options"]]
        assert r["solution"]["correct"] in ids
        assert len(set(labels)) == len(labels) >= 2
        label_of = dict(zip(ids, labels, strict=True))
        assert label_of[r["solution"]["correct"]] == r["solution"]["answer"]
        assert "correct" not in r["question"] and "answer" not in r["question"]
        assert r["solution"]["explanation"]


def test_experts_also_get_xg_and_strength_beginners_do_not() -> None:
    kinds = {level: {r["question"]["kind"] for r in _rounds() if r["level"] == level}
             for level in ("beginner", "expert")}
    assert {"more_xg", "even_strength_shots"} <= kinds["expert"]
    assert not any("xg" in kind or "strength" in kind for kind in kinds["beginner"])


def test_more_shots_counts_goals_and_saves_only() -> None:
    draft = more_shots(_period(1), random.Random(0))
    assert draft is not None
    # Home: 4 saves + 1 goal; the blocked shot does not count. Away: 2 saves + 1 goal.
    assert draft["correct"] == HOME
    assert draft["explanation"] == f"{HOME} had 5 shots on goal, {AWAY} 3 shots on goal."


def test_equal_shots_are_a_tie() -> None:
    period = _period(1, _events((1, 100, "Saved", "Home", A, "5v5", 0.1),
                                (1, 200, "Saved", "Away", B, "5v5", 0.1)))
    assert more_shots(period, random.Random(0))["correct"] == TIE


def test_first_scorer_is_the_earliest_goal() -> None:
    draft = first_scorer(_period(1), random.Random(0))
    assert draft["correct"] == "Example B (#7)"
    assert "minute 4" in draft["explanation"]
    assert "Example B (#7)" in draft["options"] and len(draft["options"]) >= 3


def test_no_first_scorer_question_without_a_goal() -> None:
    period = _period(1, _events((1, 100, "Saved", "Home", A, "5v5", 0.1)))
    assert first_scorer(period, random.Random(0)) is None


def test_xg_that_only_differs_by_rounding_is_not_asked() -> None:
    period = _period(1, _events((1, 100, "Saved", "Home", A, "5v5", 0.21),
                                (1, 200, "Saved", "Away", B, "5v5", 0.24)))
    assert more_xg(period, random.Random(0)) is None


def test_strength_question_needs_every_shot_to_have_a_strength() -> None:
    period = _period(1, _events((1, 100, "Saved", "Home", A, "5v5", 0.1),
                                (1, 200, "Saved", "Away", B, None, 0.1)))
    assert even_strength_shots(period, random.Random(0)) is None


@pytest.mark.parametrize(("value", "step", "digits"),
                         [(0, 1, 0), (1, 1, 0), (7, 1, 0), (0.04, 0.3, 1), (1.26, 0.3, 1)])
def test_number_options_are_distinct_after_rounding(value: float, step: float, digits: int) -> None:
    for seed in range(20):
        options = _number_options(value, random.Random(seed), step, digits)
        assert len(options) == len(set(options)) == 4
        assert f"{value:.{digits}f}" in options
        assert options == sorted(options, key=float)
        assert all(float(option) >= 0 for option in options)


def test_same_questions_on_every_run() -> None:
    assert _rounds() == _rounds()


def test_valid_choice() -> None:
    question = {"options": [{"id": "a"}, {"id": "b"}]}
    assert _quiz_choice({"choice": "b"}, question) == "b"


@pytest.mark.parametrize("answer", [{}, {"choice": "c"}, {"choice": 1},
                                    {"choice": "a", "extra": True}, {"order": ["a"]}])
def test_choices_outside_the_question_are_rejected(answer: dict) -> None:
    with pytest.raises(HTTPException) as error:
        _quiz_choice(answer, {"options": [{"id": "a"}, {"id": "b"}]})
    assert error.value.status_code == 422


# Summary: in-memory database with one quiz of three questions per level for period 1.

ME = {"fan_id": 1, "team": "HC Davos", "level": "beginner", "registered": True,
      "email_verified": True}


@pytest.fixture
def engine() -> Iterator[Engine]:
    engine = create_engine(
        "sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool
    )
    with engine.begin() as connection:
        connection.execute(text(
            "CREATE TABLE rounds (round_id INTEGER PRIMARY KEY, game_code TEXT, level TEXT, "
            "period INTEGER)"
        ))
        connection.execute(text("CREATE TABLE fans (fan_id INTEGER PRIMARY KEY, team TEXT)"))
        connection.execute(text(
            "CREATE TABLE answers (fan_id INTEGER, round_id INTEGER, points INTEGER)"
        ))
        # Team standings also count daily tasks and scored predictions (fan_points).
        connection.execute(text("CREATE TABLE daily_tasks (fan_id INTEGER, points INTEGER)"))
        connection.execute(text("CREATE TABLE predictions (fan_id INTEGER, points INTEGER)"))
        connection.execute(text("INSERT INTO rounds VALUES (:id, 'L1', :level, 1)"), [
            {"id": base + i, "level": level}
            for base, level in ((1, "beginner"), (11, "expert")) for i in range(3)
        ])
        connection.execute(text("INSERT INTO fans VALUES (:id, :team)"), [
            {"id": 1, "team": "HC Davos"}, {"id": 2, "team": "HC Davos"},
            {"id": 3, "team": "Team Canada"}, {"id": 4, "team": "Team Canada"},
            {"id": 5, "team": "Team Canada"},
        ])
    app.dependency_overrides[get_engine] = lambda: engine
    app.dependency_overrides[registered_fan] = lambda: ME
    yield engine
    app.dependency_overrides.clear()


def answer(engine: Engine, fan_id: int, points: list[int], first_round: int = 1) -> None:
    with engine.begin() as connection:
        connection.execute(text("INSERT INTO answers VALUES (:fan, :round, :points)"), [
            {"fan": fan_id, "round": first_round + i, "points": p} for i, p in enumerate(points)
        ])


def summary() -> dict:
    response = TestClient(app).get("/api/v1/quiz/periods/1/summary")
    assert response.status_code == 200
    return response.json()


def test_summary_counts_points_and_compares_with_other_fans(engine) -> None:
    answer(engine, 1, [10, 0, 10])
    answer(engine, 2, [10, 10, 10])
    answer(engine, 3, [0, 0])
    answer(engine, 4, [10])
    answer(engine, 5, [10, 10, 10], first_round=11)  # expert: a different quiz
    body = summary()
    assert body["questions"] == 3 and body["max_points"] == 30
    assert (body["answered"], body["right_answers"], body["points"]) == (3, 2, 20)
    # The other beginners scored 30, 0 and 10: this fan beat two of three.
    assert body["other_fans"] == 3
    assert body["others_avg_points"] == pytest.approx(13.3)
    assert body["better_than_share"] == 0.67
    # HC Davos: 20 and 30 points, 25 on average; Team Canada: 0, 10, 30, about 13.3.
    assert (body["team_place"], body["teams"]) == (1, 2)


def test_quitting_halfway_keeps_the_points_so_far(engine) -> None:
    answer(engine, 1, [10])
    body = summary()
    assert (body["answered"], body["points"]) == (1, 10)


def test_summary_before_anyone_else_played(engine) -> None:
    body = summary()
    assert (body["answered"], body["points"]) == (0, 0)
    assert body["other_fans"] == 0
    assert body["others_avg_points"] is None and body["better_than_share"] is None


def test_summary_of_a_period_without_quiz_is_404(engine) -> None:
    assert TestClient(app).get("/api/v1/quiz/periods/2/summary").status_code == 404
