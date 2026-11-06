"""L3 "Game Chronicle" – build rounds from goals and penalties in events.

The fan sorts five event cards ("Goal: HC Davos, #12") from first to last.
The cards never carry the time; period and clock only come with the solution.

One round per finished period: the round after period 2 uses events from periods 1
and 2 only, so a fan in the intermission never sees an event that has not happened yet.
No video is needed, so unlike K1/K2 the rounds do not depend on clips.

Goals come from the Shot with ShotResult=Goal, like everywhere else in the pipeline: the
export also has a separate Goal event, but that one carries the assists, not the scorer.
The shot also brings xG, shot location and team strength for the reveal.
"""

from __future__ import annotations

import json
import logging
import random
import re

import pandas as pd
from sqlalchemy import text
from sqlalchemy.engine import Engine

from spengler_pipeline.games.goal_or_not_goal import TEAM_NAMES, _num

logger = logging.getLogger(__name__)

GAME_CODE = "L3"

# Both levels sort five cards; experts also get the score on each card as a hint.
CARDS = {"beginner": 5, "expert": 5}
# Penalties only count if the events carry them with period, clock and team.
# If they turn out unreliable, set this to False and the cards are goals only.
INCLUDE_PENALTIES = True

EVENTS_QUERY = """
    SELECT e.event_index, e.period, e.game_clock_s, e.event_type, e.shot_result,
           e.primary_team, e.primary_player, e.penalty_reason, e.team_strength,
           s.xg, s.x_norm, s.y_norm
    FROM events e
    LEFT JOIN shot_scenes s USING (event_index)
    WHERE (e.event_type = 'Shot' AND e.shot_result = 'Goal') OR e.event_type = 'Penalty'
"""

_PLAYER_NAME_RE = re.compile(r"^#(\d{1,2})\s+(.+)$")


def load_events(engine: Engine) -> pd.DataFrame:
    return pd.read_sql(EVENTS_QUERY, engine)


def select_events(events: pd.DataFrame) -> tuple[pd.DataFrame, dict[str, int]]:
    """Drops events that cannot be placed on the timeline and logs every step."""
    goals = (events["event_type"] == "Shot") & (events["shot_result"] == "Goal")
    events = events[goals | (events["event_type"] == "Penalty")]
    # From here on a goal is a goal, whichever row it came from.
    events = events.assign(event_type=events["event_type"].replace({"Shot": "Goal"}))
    log = {"goals and penalties": len(events)}

    if not INCLUDE_PENALTIES:
        events = events[events["event_type"] == "Goal"]
        log["goals only"] = len(events)

    events = events.dropna(subset=["period", "game_clock_s", "primary_team"])
    events = events[events["primary_team"].isin(TEAM_NAMES)]
    log["with period, clock and team"] = len(events)

    # The same event twice in one second would be two cards for one moment.
    events = events.drop_duplicates(["period", "game_clock_s", "event_type", "primary_team"])
    log["without duplicates"] = len(events)

    events = events.sort_values(["period", "game_clock_s", "event_index"])
    return events.reset_index(drop=True), log


def with_score(events: pd.DataFrame) -> pd.DataFrame:
    """Score (home:away) right after each event, the hint on the expert cards."""
    goals = events["event_type"] == "Goal"
    events = events.assign(
        home_score=(goals & (events["primary_team"] == "Home")).cumsum(),
        away_score=(goals & (events["primary_team"] == "Away")).cumsum(),
    )
    return events


def pick_events(events: pd.DataFrame, period: int, count: int, rng: random.Random) -> list[int]:
    """Row labels of `count` events up to `period`, at least one from `period` itself.

    Two events in the same second of the same period are never picked together, otherwise
    there would be no single right order. Returns [] if there are not enough events.
    """
    played = events[events["period"] <= period]
    latest = [label for label in played.index if played.at[label, "period"] == period]
    if not latest:
        return []
    earlier = [label for label in played.index if label not in latest]
    first = rng.choice(latest)
    rest = [label for label in latest + earlier if label != first]
    rng.shuffle(rest)

    picked = [first]
    moments = {(period, played.at[first, "game_clock_s"])}
    for label in rest:
        if len(picked) == count:
            break
        moment = (played.at[label, "period"], played.at[label, "game_clock_s"])
        if moment not in moments:
            picked.append(label)
            moments.add(moment)
    return sorted(picked) if len(picked) == count else []


def _player(raw: object) -> dict:
    """"#19 Adam Tambellini" → jersey number and name; missing parts stay None."""
    if not isinstance(raw, str) or not raw.strip():
        return {"jersey_number": None, "player": None}
    match = _PLAYER_NAME_RE.match(raw.strip())
    if match:
        return {"jersey_number": int(match.group(1)), "player": match.group(2)}
    return {"jersey_number": None, "player": raw.strip()}


def _clock(seconds: int) -> str:
    return f"{seconds // 60}:{seconds % 60:02d}"


def build_round(events: pd.DataFrame, labels: list[int], period: int, level: str,
                rng: random.Random) -> dict:
    """labels are in chronological order; the cards are shuffled and then numbered,
    so a card id never tells where the card belongs."""
    shown = labels[:]
    while shown == labels:
        rng.shuffle(shown)
    card_ids = {label: f"c{position}" for position, label in enumerate(shown, start=1)}

    cards = []
    for label in shown:
        row = events.loc[label]
        card = {
            "card_id": card_ids[label],
            "event": "goal" if row["event_type"] == "Goal" else "penalty",
            "team": TEAM_NAMES[row["primary_team"]],
            **_player(row["primary_player"]),
        }
        if level == "expert":
            card["score"] = f"{int(row['home_score'])}:{int(row['away_score'])}"
        cards.append(card)

    reveal = []
    for label in labels:
        row = events.loc[label]
        clock_s = int(row["game_clock_s"])
        entry = {
            "card_id": card_ids[label],
            "period": int(row["period"]),
            "game_clock_s": clock_s,
            "clock": _clock(clock_s),
            "minute": clock_s // 60 + 1,
            "event_index": int(row["event_index"]),
        }
        if row["event_type"] == "Penalty" and isinstance(row["penalty_reason"], str):
            entry["penalty_reason"] = row["penalty_reason"]
        if isinstance(row["team_strength"], str):
            entry["strength"] = row["team_strength"]
        if row["event_type"] == "Goal":
            entry["xg"] = _num(row["xg"], 2)
            x, y = _num(row["x_norm"]), _num(row["y_norm"])
            entry["shot"] = {"x": x, "y": y} if x is not None and y is not None else None
        reveal.append(entry)

    question = {
        "cards": cards,
        "up_to_period": period,
        "home_team": TEAM_NAMES["Home"],
        "away_team": TEAM_NAMES["Away"],
    }
    solution = {"order": [card_ids[label] for label in labels], "events": reveal}
    return {
        "game_code": GAME_CODE,
        "level": level,
        "period": period,
        "question": json.dumps(question, ensure_ascii=False),
        "solution": json.dumps(solution, ensure_ascii=False),
    }


def build_rounds(events: pd.DataFrame, log: dict[str, int] | None = None) -> list[dict]:
    events = with_score(events)
    rounds = []
    for period in sorted(int(value) for value in events["period"].unique()):
        for level, count in CARDS.items():
            # Fixed seed: a rerun builds the same rounds.
            rng = random.Random(f"{GAME_CODE}:{period}:{level}")
            labels = pick_events(events, period, count, rng)
            if not labels:
                if log is not None:
                    log[f"period {period} {level}: too few events"] = 0
                continue
            rounds.append(build_round(events, labels, period, level, rng))
    return rounds


def save_rounds(engine: Engine, rounds: list[dict]) -> None:
    """Replaces all L3 rounds. Careful: also deletes answers to old L3 rounds."""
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


def build_l3_rounds(engine: Engine) -> dict[str, int]:
    """Full run: load → filter → pick events per finished period → save."""
    events, log = select_events(load_events(engine))
    log["of these penalties"] = int((events["event_type"] == "Penalty").sum())
    rounds = build_rounds(events, log)
    save_rounds(engine, rounds)
    log["rounds saved"] = len(rounds)
    return log
