"""L1 "Period Quiz" – multiple-choice questions about the period that just ended.

One round per question, eight (beginner) or ten (expert) per finished period. Every answer
is saved on its own: a fan who leaves halfway keeps the points so far and picks up at the
next question. Each question carries its position, and the API serves them in that order.

The questions only use shots and penalties of that one period. Goals are the Shot with
ShotResult=Goal, as in L3; shots on goal are goals plus saves. Beginners get goals, shots
and penalties; experts also get xG and team strength.

Number answers lie at least one step apart and are compared after rounding, so no two
options ever look the same. A question without a clear answer (no goal for "first goal",
a tie in xG) is left out instead.
"""

from __future__ import annotations

import json
import random
import re
from collections.abc import Callable, Iterable
from typing import cast

import pandas as pd
from sqlalchemy import text
from sqlalchemy.engine import Engine

from spengler_pipeline.games.game_chronicle import _player
from spengler_pipeline.games.goal_or_not_goal import TEAM_NAMES

GAME_CODE = "L1"

QUESTIONS = {"beginner": 8, "expert": 10}
# A period with fewer usable questions than this gets no quiz on that level.
MIN_QUESTIONS = 5
ON_GOAL = ("Goal", "Saved")
TIE = "Both the same"
HOME, AWAY = TEAM_NAMES["Home"], TEAM_NAMES["Away"]

EVENTS_QUERY = """
    SELECT e.event_index, e.period, e.game_clock_s, e.event_type, e.shot_result,
           e.primary_team, e.primary_player, e.team_strength, s.xg
    FROM events e
    LEFT JOIN shot_scenes s USING (event_index)
    WHERE e.event_type IN ('Shot', 'Penalty')
"""

_STRENGTH_RE = re.compile(r"^(\d)v(\d)$")

# A question before it gets option ids: text, option labels, the right label, explanation.
Draft = dict[str, object]


def load_events(engine: Engine) -> pd.DataFrame:
    return pd.read_sql(EVENTS_QUERY, engine)


def select_events(events: pd.DataFrame) -> tuple[pd.DataFrame, dict[str, int]]:
    """Keeps shots and penalties that belong to a period and a team, and logs every step."""
    events = events[events["event_type"].isin(("Shot", "Penalty"))]
    log = {"shots and penalties": len(events)}
    # Without the period split there is nothing to ask about a period.
    events = events.dropna(subset=["period", "primary_team"])
    events = events[events["primary_team"].isin(TEAM_NAMES)]
    log["with period and team"] = len(events)
    return events.reset_index(drop=True), log


_PLURALS = {"penalty": "penalties", "shot on goal": "shots on goal"}


def _plural(count: float, word: str) -> str:
    return f"{count:g} {word if count == 1 else _PLURALS.get(word, word + 's')}"


def _even(strength: object) -> bool | None:
    """"5v5" → True, "5v4" → False; None if the strength is missing or unreadable."""
    match = _STRENGTH_RE.match(strength) if isinstance(strength, str) else None
    return None if match is None else match.group(1) == match.group(2)


def _player_label(raw: object) -> str | None:
    player = _player(raw)
    if player["player"] is None:
        return None
    number = player["jersey_number"]
    return player["player"] if number is None else f"{player['player']} (#{number})"


class Period:
    """Shots and penalties of one period, with the counts the questions ask about."""

    def __init__(self, events: pd.DataFrame, number: int) -> None:
        frame = events[events["period"] == number]
        self.number = number
        self.shots = frame[frame["event_type"] == "Shot"]
        self.on_goal = self.shots[self.shots["shot_result"].isin(ON_GOAL)]
        self.goals = self.shots[self.shots["shot_result"] == "Goal"].sort_values(
            ["game_clock_s", "event_index"]
        )
        self.penalties = frame[frame["event_type"] == "Penalty"]
        self.in_name = f"in period {number}" if number <= 3 else "in overtime"

    @staticmethod
    def per_team(frame: pd.DataFrame) -> dict[str, int]:
        counts = frame["primary_team"].value_counts()
        return {side: int(counts.get(side, 0)) for side in TEAM_NAMES}

    def xg_per_team(self) -> dict[str, float] | None:
        with_xg = self.shots.dropna(subset=["xg"])
        if with_xg.empty:
            return None
        sums = with_xg.groupby("primary_team")["xg"].sum()
        return {side: float(sums.get(side, 0.0)) for side in TEAM_NAMES}


def _team_draft(kind: str, question: str, counts: dict[str, int], word: str) -> Draft:
    home, away = counts["Home"], counts["Away"]
    correct = HOME if home > away else AWAY if away > home else TIE
    return {
        "kind": kind,
        "text": question,
        "options": [HOME, AWAY, TIE],
        "correct": correct,
        "explanation": f"{HOME} had {_plural(home, word)}, {AWAY} {_plural(away, word)}.",
    }


def _number_options(value: float, rng: random.Random, step: float = 1, digits: int = 0,
                    count: int = 4) -> list[str]:
    """The right value and others around it, `step` apart and never below zero, ascending.

    Labels are compared after rounding, so two options never look the same."""
    def label(number: float) -> str:
        return f"{number:.{digits}f}"

    labels = {label(value)}
    offsets = [k for k in range(1 - count, count) if k]
    rng.shuffle(offsets)
    for offset in offsets:
        if len(labels) == count:
            break
        candidate = value + offset * step
        if candidate >= 0:
            labels.add(label(candidate))
    return sorted(labels, key=float)


def _number_draft(kind: str, question: str, value: float, explanation: str,
                  rng: random.Random, step: float = 1, digits: int = 0) -> Draft:
    return {
        "kind": kind,
        "text": question,
        "options": _number_options(value, rng, step, digits),
        "correct": f"{value:.{digits}f}",
        "explanation": explanation,
    }


def _player_draft(kind: str, question: str, right: str, period: Period, rng: random.Random,
                  explanation: str) -> Draft | None:
    """The right player and two or three others who took a shot in the same period."""
    others = sorted({label for label in map(_player_label, period.shots["primary_player"])
                     if label and label != right})
    if len(others) < 2:
        return None
    options = [right, *rng.sample(others, min(3, len(others)))]
    rng.shuffle(options)
    return {"kind": kind, "text": question, "options": options, "correct": right,
            "explanation": explanation}


# Beginner questions: goals, shots and penalties, few numbers.

def more_shots(period: Period, rng: random.Random) -> Draft | None:
    counts = period.per_team(period.on_goal)
    if not sum(counts.values()):
        return None
    return _team_draft("more_shots", f"Which team had more shots on goal {period.in_name}?",
                       counts, "shot on goal")


def more_goals(period: Period, rng: random.Random) -> Draft | None:
    return _team_draft("more_goals", f"Which team scored more goals {period.in_name}?",
                       period.per_team(period.goals), "goal")


def more_penalties(period: Period, rng: random.Random) -> Draft | None:
    counts = period.per_team(period.penalties)
    if not sum(counts.values()):
        return None
    return _team_draft("more_penalties", f"Which team took more penalties {period.in_name}?",
                       counts, "penalty")


def goals_total(period: Period, rng: random.Random) -> Draft | None:
    goals = len(period.goals)
    return _number_draft("goals_total", f"How many goals were scored {period.in_name}?", goals,
                         f"{_plural(goals, 'goal')} {period.in_name}.", rng)


def penalties_total(period: Period, rng: random.Random) -> Draft | None:
    penalties = len(period.penalties)
    return _number_draft("penalties_total", f"How many penalties were called {period.in_name}?",
                         penalties, f"{_plural(penalties, 'penalty')} {period.in_name}.", rng)


def team_shots(side: str) -> Callable[[Period, random.Random], Draft | None]:
    def question(period: Period, rng: random.Random) -> Draft | None:
        shots = period.per_team(period.on_goal)[side]
        team = TEAM_NAMES[side]
        return _number_draft(f"shots_{side.lower()}",
                             f"How many shots on goal did {team} have {period.in_name}?", shots,
                             f"{team} had {_plural(shots, 'shot on goal')}: goals plus saves.", rng)
    return question


def first_scorer(period: Period, rng: random.Random) -> Draft | None:
    timed = period.goals.dropna(subset=["game_clock_s"])
    if timed.empty:
        return None
    first = timed.iloc[0]
    right = _player_label(first["primary_player"])
    if right is None:
        return None
    minute = int(first["game_clock_s"]) // 60 + 1
    return _player_draft("first_scorer", f"Who scored the first goal {period.in_name}?", right,
                         period, rng,
                         f"{right} scored for {TEAM_NAMES[first['primary_team']]} "
                         f"in minute {minute}.")


def top_shooter(period: Period, rng: random.Random) -> Draft | None:
    labels = period.on_goal["primary_player"].map(_player_label).dropna()
    counts = labels.value_counts()
    # Only a clear leader with at least two shots makes a fair question.
    if len(counts) < 2 or counts.iloc[0] < 2 or counts.iloc[0] == counts.iloc[1]:
        return None
    right = counts.index[0]
    return _player_draft("top_shooter", f"Who had the most shots on goal {period.in_name}?",
                         right, period, rng,
                         f"{right} had {_plural(int(counts.iloc[0]), 'shot on goal')}.")


# Expert questions: xG, team strength and comparisons.

def more_xg(period: Period, rng: random.Random) -> Draft | None:
    xg = period.xg_per_team()
    # A difference that vanishes when rounded to one decimal has no clear answer.
    if xg is None or round(xg["Home"], 1) == round(xg["Away"], 1):
        return None
    return {
        "kind": "more_xg",
        "text": f"Which team created the higher expected goals (xG) {period.in_name}?",
        "options": [HOME, AWAY],
        "correct": HOME if xg["Home"] > xg["Away"] else AWAY,
        "explanation": f"xG {HOME} {xg['Home']:.1f}, {AWAY} {xg['Away']:.1f}. xG adds up "
                       "how likely each shot was to go in.",
    }


def team_xg(side: str) -> Callable[[Period, random.Random], Draft | None]:
    def question(period: Period, rng: random.Random) -> Draft | None:
        xg = period.xg_per_team()
        if xg is None:
            return None
        team = TEAM_NAMES[side]
        return _number_draft(f"xg_{side.lower()}",
                             f"How much xG did {team} create {period.in_name}?", xg[side],
                             f"{team}'s shots added up to {xg[side]:.1f} expected goals.", rng,
                             step=0.3, digits=1)
    return question


def goals_vs_xg(period: Period, rng: random.Random) -> Draft | None:
    """Did the team that beat or missed its xG the most score more or fewer than expected?"""
    xg = period.xg_per_team()
    if xg is None:
        return None
    goals = period.per_team(period.goals)
    side = max(TEAM_NAMES, key=lambda s: abs(goals[s] - xg[s]))
    gap = goals[side] - xg[side]
    if abs(gap) < 0.5:
        return None
    team = TEAM_NAMES[side]
    more, fewer = "More goals than its xG", "Fewer goals than its xG"
    return {
        "kind": "goals_vs_xg",
        "text": f"Did {team} score more or fewer goals than its xG {period.in_name}?",
        "options": [more, fewer],
        "correct": more if gap > 0 else fewer,
        "explanation": f"{team} scored {_plural(goals[side], 'goal')} from "
                       f"{xg[side]:.1f} xG.",
    }


def shot_attempts(period: Period, rng: random.Random) -> Draft | None:
    attempts = len(period.shots)
    on_goal = len(period.on_goal)
    return _number_draft("shot_attempts",
                         f"How many shot attempts did both teams take {period.in_name}, "
                         "including blocked and missed shots?", attempts,
                         f"{_plural(attempts, 'attempt')}, {on_goal} of them on goal.", rng)


def even_strength_shots(period: Period, rng: random.Random) -> Draft | None:
    strengths = period.on_goal["team_strength"].map(_even)
    # Strength is only a fair topic if it is known for every shot on goal.
    if strengths.empty or strengths.isna().any():
        return None
    even = int(strengths.astype(bool).sum())
    return _number_draft("even_strength_shots",
                         f"How many shots on goal came at even strength {period.in_name}?", even,
                         f"{even} of {len(strengths)} shots on goal came with the same number "
                         "of skaters on both sides.", rng)


def special_teams_goals(period: Period, rng: random.Random) -> Draft | None:
    strengths = period.goals["team_strength"].map(_even)
    if strengths.empty or strengths.isna().any():
        return None
    uneven = int((~strengths.astype(bool)).sum())
    return _number_draft("special_teams_goals",
                         f"How many goals came while one team was short-handed "
                         f"{period.in_name}?", uneven,
                         f"{uneven} of {_plural(len(strengths), 'goal')} came on the power play "
                         "or short-handed.", rng)


Template = Callable[[Period, random.Random], Draft | None]

# Asked in this order until the level has enough; a template without an answer is skipped.
TEMPLATES: dict[str, list[Template]] = {
    "beginner": [
        more_shots, first_scorer, more_goals, goals_total, more_penalties, top_shooter,
        penalties_total, team_shots("Home"), team_shots("Away"),
    ],
    "expert": [
        more_shots, more_xg, first_scorer, team_xg("Home"), goals_total, even_strength_shots,
        goals_vs_xg, top_shooter, shot_attempts, special_teams_goals, team_xg("Away"),
        more_penalties, team_shots("Home"),
    ],
}


def build_round(draft: Draft, period: int, level: str, position: int, total: int) -> dict:
    """Option ids follow the shown order, so an id never tells which answer is right."""
    labels = list(cast(Iterable[str], draft["options"]))
    options = [{"id": chr(ord("a") + index), "label": label} for index, label in enumerate(labels)]
    correct = next(option["id"] for option in options if option["label"] == draft["correct"])
    question = {
        "position": position,
        "of": total,
        "kind": draft["kind"],
        "text": draft["text"],
        "options": options,
        "home_team": HOME,
        "away_team": AWAY,
    }
    solution = {"correct": correct, "answer": draft["correct"], "explanation": draft["explanation"]}
    return {
        "game_code": GAME_CODE,
        "level": level,
        "period": period,
        "question": json.dumps(question, ensure_ascii=False),
        "solution": json.dumps(solution, ensure_ascii=False),
    }


def build_rounds(events: pd.DataFrame, log: dict[str, int] | None = None) -> list[dict]:
    rounds = []
    for number in sorted(int(value) for value in events["period"].unique()):
        period = Period(events, number)
        # Without a single shot on goal the period has nothing worth asking about.
        if period.on_goal.empty:
            if log is not None:
                log[f"period {number}: no shots on goal"] = 0
            continue
        for level, count in QUESTIONS.items():
            # Fixed seed: a rerun builds the same questions with the same options.
            rng = random.Random(f"{GAME_CODE}:{number}:{level}")
            drafts = [draft for template in TEMPLATES[level]
                      if (draft := template(period, rng)) is not None][:count]
            if len(drafts) < MIN_QUESTIONS:
                if log is not None:
                    log[f"period {number} {level}: too few questions"] = len(drafts)
                continue
            rounds += [build_round(draft, number, level, position, len(drafts))
                       for position, draft in enumerate(drafts, start=1)]
    return rounds


def save_rounds(engine: Engine, rounds: list[dict]) -> None:
    """Replaces all L1 rounds. Careful: also deletes answers to old L1 rounds."""
    with engine.begin() as con:
        con.execute(text("""
            DELETE FROM answers
            WHERE round_id IN (SELECT round_id FROM rounds WHERE game_code = :g)
        """), {"g": GAME_CODE})
        con.execute(text("DELETE FROM rounds WHERE game_code = :g"), {"g": GAME_CODE})
        if rounds:
            con.execute(text("""
                INSERT INTO rounds (game_code, level, period, question, solution)
                VALUES (:game_code, :level, :period,
                        CAST(:question AS jsonb), CAST(:solution AS jsonb))
            """), rounds)


def build_l1_rounds(engine: Engine) -> dict[str, int]:
    """Full run: load → filter → questions per period and level → save."""
    events, log = select_events(load_events(engine))
    rounds = build_rounds(events, log)
    save_rounds(engine, rounds)
    log["rounds saved"] = len(rounds)
    return log
