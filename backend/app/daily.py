"""Today on the home page: daily tasks that earn points once per day.

- Learn: a short read about a hockey rule, hockey history or Spengler Cup history, then one
  question. Reading earns LEARN_READ_POINTS, a right answer LEARN_RIGHT_POINTS on top.
- Prediction of the Day: the games that start today; points come from predictions.py once
  the admin enters the result.
- Who scores today? is not playable yet: it needs rosters and goalscorers per game.

"Today" is the calendar day in Davos, decided by the server, so a changed phone clock does not
open a task twice. All points count for the fan's total, the fan rankings and the team average
(see fan_points).
"""

from __future__ import annotations

from datetime import date, datetime, timedelta, timezone
from typing import Any
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy import text
from sqlalchemy.engine import Engine

from .auth import optional_fan, registered_fan
from .database import get_engine
from .predictions import MATCH_COLUMNS, _match

router = APIRouter(prefix="/daily", tags=["daily"])

LEARN_READ_POINTS = 5
LEARN_RIGHT_POINTS = 10

try:
    DAVOS = ZoneInfo("Europe/Zurich")
except ZoneInfoNotFoundError:  # Slim images without tzdata: CET, the time zone of the tournament.
    DAVOS = timezone(timedelta(hours=1))


def davos_today() -> date:
    return datetime.now(DAVOS).date()


# One topic a day, in turn. The answer stays on the server until the fan has answered.
LEARN_TOPICS: tuple[dict[str, Any], ...] = (
    {
        "id": "rule-icing",
        "kind": "rule",
        "title": "Icing",
        "paragraphs": (
            "A team ices the puck when it shoots it from its own half across the opponent's "
            "goal line and nobody touches it on the way.",
            "Play stops and the faceoff goes back to the defensive zone of the team that iced "
            "it. That team may not change players before the faceoff.",
            "A team that is short-handed because of a penalty is allowed to ice the puck. It is "
            "their way to gain time.",
        ),
        "question": "When is icing not called?",
        "options": (
            ("a", "When the team icing the puck is short-handed"),
            ("b", "In the third period"),
            ("c", "When the goalie touches the puck first"),
        ),
        "answer": "a",
        "explanation": "A short-handed team may clear the puck the length of the ice.",
    },
    {
        "id": "history-montreal-1875",
        "kind": "hockey_history",
        "title": "The first indoor game",
        "paragraphs": (
            "The first organised indoor ice hockey game was played on 3 March 1875 at the "
            "Victoria Skating Rink in Montreal.",
            "The players used a flat wooden disc instead of a ball, so it would not fly into "
            "the spectators. The puck was born.",
        ),
        "question": "In which city was the first organised indoor hockey game played?",
        "options": (("a", "Toronto"), ("b", "Montreal"), ("c", "Davos")),
        "answer": "b",
        "explanation": "Montreal, at the Victoria Skating Rink in 1875.",
    },
    {
        "id": "spengler-founder",
        "kind": "spengler_history",
        "title": "Who was Carl Spengler?",
        "paragraphs": (
            "The Spengler Cup is named after Dr. Carl Spengler, a doctor in Davos. He gave the "
            "trophy for the first tournament in 1923.",
            "After the First World War, teams from some countries were shut out of "
            "international games. Spengler wanted a tournament where teams from all over "
            "Europe could meet again.",
            "Oxford University won the first Spengler Cup.",
        ),
        "question": "Who won the first Spengler Cup in 1923?",
        "options": (("a", "HC Davos"), ("b", "Team Canada"), ("c", "Oxford University")),
        "answer": "c",
        "explanation": "The Oxford University ice hockey club won in 1923.",
    },
    {
        "id": "rule-offside",
        "kind": "rule",
        "title": "Offside",
        "paragraphs": (
            "Attacking players may not enter the opponent's zone before the puck does. The blue "
            "line marks the zone.",
            "What counts is the skates: a player is offside when both skates are completely "
            "over the blue line before the puck crosses it.",
            "The linesman stops play and the faceoff is held outside the zone.",
        ),
        "question": "What decides whether a player is offside?",
        "options": (
            ("a", "Where the stick is when the puck crosses the blue line"),
            ("b", "Where the skates are when the puck crosses the blue line"),
            ("c", "How fast the player skates into the zone"),
        ),
        "answer": "b",
        "explanation": "Both skates over the blue line before the puck means offside.",
    },
    {
        "id": "history-stanley-cup",
        "kind": "hockey_history",
        "title": "Lord Stanley's cup",
        "paragraphs": (
            "The Stanley Cup is the oldest trophy in North American professional sport. Lord "
            "Stanley of Preston donated it in 1892 and it was first awarded in 1893.",
            "Today the NHL champion wins it, and every player of the winning team gets a day "
            "with the cup.",
        ),
        "question": "Who was Lord Stanley?",
        "options": (
            ("a", "The Governor General of Canada"),
            ("b", "The first NHL president"),
            ("c", "A goalie from Montreal"),
        ),
        "answer": "a",
        "explanation": "Lord Stanley was Governor General of Canada when he donated the cup.",
    },
    {
        "id": "spengler-dates",
        "kind": "spengler_history",
        "title": "Between Christmas and New Year",
        "paragraphs": (
            "The Spengler Cup is played every year from 26 to 31 December in Davos, hosted by "
            "HC Davos.",
            "It is the oldest invitational club tournament in ice hockey. Clubs from all over "
            "Europe and a Team Canada of Canadian players from European leagues take part.",
        ),
        "question": "When is the Spengler Cup played?",
        "options": (
            ("a", "In the first week of the season"),
            ("b", "Between Christmas and New Year"),
            ("c", "After the playoffs in spring"),
        ),
        "answer": "b",
        "explanation": "From 26 to 31 December, every year in Davos.",
    },
    {
        "id": "rule-minor-penalty",
        "kind": "rule",
        "title": "The two-minute penalty",
        "paragraphs": (
            "For a minor foul such as tripping or hooking, the player sits in the penalty box "
            "for two minutes. Their team plays one player short: the power play.",
            "If the team on the power play scores, the minor penalty ends at once and the "
            "player comes back. A major penalty of five minutes does not end early.",
        ),
        "question": "What ends a two-minute penalty early?",
        "options": (
            ("a", "A goal by the team on the power play"),
            ("b", "The end of the period"),
            ("c", "A save by the goalie"),
        ),
        "answer": "a",
        "explanation": "A power-play goal ends a minor penalty at once.",
    },
    {
        "id": "history-iihf",
        "kind": "hockey_history",
        "title": "The world federation",
        "paragraphs": (
            "The International Ice Hockey Federation (IIHF) was founded in 1908 in Paris. "
            "Switzerland was one of the founding members.",
            "Today the IIHF runs the World Championships and the Olympic hockey tournaments.",
        ),
        "question": "In which city was the IIHF founded?",
        "options": (("a", "Zurich"), ("b", "London"), ("c", "Paris")),
        "answer": "c",
        "explanation": "In Paris, in 1908.",
    },
)


def topic_for(day: date) -> dict[str, Any]:
    return LEARN_TOPICS[day.toordinal() % len(LEARN_TOPICS)]


def _public_topic(topic: dict[str, Any]) -> dict[str, Any]:
    return {
        "id": topic["id"], "kind": topic["kind"], "title": topic["title"],
        "paragraphs": list(topic["paragraphs"]), "question": topic["question"],
        "options": [{"id": key, "label": label} for key, label in topic["options"]],
    }


def _reveal(topic: dict[str, Any], answer: str | None, points: int) -> dict[str, Any]:
    return {
        "done": True, "points": points, "your_answer": answer,
        "correct": answer == topic["answer"], "answer": topic["answer"],
        "explanation": topic["explanation"],
    }


def _davos_day(value: Any) -> date:
    # PostgreSQL returns aware datetimes; the SQLite tests return text in UTC.
    moment = value if isinstance(value, datetime) else datetime.fromisoformat(str(value))
    if moment.tzinfo is None:
        moment = moment.replace(tzinfo=timezone.utc)
    return moment.astimezone(DAVOS).date()


@router.get("")
def today(
    fan: dict[str, Any] | None = Depends(optional_fan),
    engine: Engine = Depends(get_engine),
) -> dict[str, Any]:
    """Today's tasks and, for an account, which are done and what they earned."""
    day = davos_today()
    topic = topic_for(day)
    fan_id = fan["fan_id"] if fan and fan.get("registered") else None
    with engine.connect() as connection:
        done = None
        if fan_id is not None:
            done = connection.execute(text("""
                SELECT topic, answer, points FROM daily_tasks
                WHERE fan_id = :fan_id AND task = 'learn' AND day = :day
            """), {"fan_id": fan_id, "day": day.isoformat()}).mappings().first()
        rows = connection.execute(text(f"""
            SELECT {MATCH_COLUMNS}, p.home_score AS predicted_home, p.away_score AS predicted_away,
                   p.points
            FROM matches m
            LEFT JOIN predictions p ON p.match_id = m.match_id AND p.fan_id = :fan_id
            ORDER BY m.starts_at, m.game_number
        """), {"fan_id": fan_id or 0}).mappings().all()

    games = []
    for row in rows:
        if _davos_day(row["starts_at"]) != day:
            continue
        values = dict(row)
        predicted = values.pop("predicted_home") is not None
        values.pop("predicted_away")
        points = values.pop("points")
        game = _match(values)
        games.append({
            "match_id": game["match_id"], "home_team": game["home_team"],
            "away_team": game["away_team"], "starts_at": game["starts_at"],
            "open": game["open"], "finished": game["result"] is not None,
            "predicted": predicted, "points": points,
        })

    if done is not None:
        # The fan answered today's topic; show that one even if the rotation changed since.
        shown = next((t for t in LEARN_TOPICS if t["id"] == done["topic"]), topic)
        learn = {"topic": _public_topic(shown), **_reveal(shown, done["answer"], done["points"])}
    else:
        learn = {"topic": _public_topic(topic), "done": False, "points": None}
    return {
        "day": day.isoformat(),
        "learn": {**learn, "read_points": LEARN_READ_POINTS, "right_points": LEARN_RIGHT_POINTS},
        "prediction": {"games": games},
        "goalscorer": {"available": False},
    }


class LearnAnswer(BaseModel):
    topic_id: str = Field(min_length=1, max_length=80)
    answer: str = Field(min_length=1, max_length=8)


@router.post("/learn")
def answer_learn(
    payload: LearnAnswer,
    fan: dict[str, Any] = Depends(registered_fan),
    engine: Engine = Depends(get_engine),
) -> dict[str, Any]:
    """Saves today's Learn answer once and returns the points with the right answer."""
    day = davos_today()
    topic = topic_for(day)
    if payload.topic_id != topic["id"]:
        raise HTTPException(status_code=409, detail="Today's topic has changed. Please reload.")
    if payload.answer not in {key for key, _ in topic["options"]}:
        raise HTTPException(status_code=422, detail="Unknown answer")
    correct = payload.answer == topic["answer"]
    points = LEARN_READ_POINTS + (LEARN_RIGHT_POINTS if correct else 0)
    with engine.begin() as connection:
        inserted = connection.execute(text("""
            INSERT INTO daily_tasks (fan_id, task, day, topic, answer, points)
            VALUES (:fan_id, 'learn', :day, :topic, :answer, :points)
            ON CONFLICT (fan_id, task, day) DO NOTHING
        """), {
            "fan_id": fan["fan_id"], "day": day.isoformat(), "topic": topic["id"],
            "answer": payload.answer, "points": points,
        }).rowcount
    if not inserted:
        raise HTTPException(status_code=409, detail="You already did today's Learn task")
    return {"topic_id": topic["id"], **_reveal(topic, payload.answer, points)}
