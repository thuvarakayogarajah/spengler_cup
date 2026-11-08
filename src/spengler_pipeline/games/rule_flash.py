"""K3 "Rule Flash" – one quick question about an ice hockey rule per round.

The rules are not in the match data, so the questions are written by hand here. Beginners
get the basics, experts finer points. Each round is one question with four options; the
answer is checked like the L1 period quiz ({"choice": "<option id>"}).

A matching scene from the game is left out for now: the events (Clear, Dump,
StoppageOfPlay, Penalty) do not name the rule that was broken, so a link to a rule
would be a guess. Rule numbers refer to the IIHF rule book.
"""

from __future__ import annotations

import json

from sqlalchemy import text
from sqlalchemy.engine import Engine

GAME_CODE = "K3"

# (level, topic, question, options, index of the right option, rule, explanation)
QUESTIONS: list[tuple[str, str, str, list[str], int, str, str]] = [
    ("beginner", "game_length",
     "How long does an ice hockey game last (without overtime)?",
     ["2 halves of 45 minutes", "3 periods of 20 minutes", "4 quarters of 15 minutes",
      "3 periods of 30 minutes"], 1, "Rule 77",
     "A game has 3 periods of 20 minutes of actual playing time. The clock stops at every "
     "stoppage, so a game takes much longer in real time."),
    ("beginner", "players_on_ice",
     "How many players per team are on the ice at the same time?",
     ["5 skaters + 1 goaltender", "4 skaters + 1 goaltender", "6 skaters + 1 goaltender",
      "10 skaters + 1 goaltender"], 0, "Rule 5",
     "Each team has 5 skaters and 1 goaltender on the ice. During a penalty, a team plays "
     "with one skater fewer."),
    ("beginner", "faceoff",
     "What is a faceoff?",
     ["A particularly hard check against the boards", "A shot alone against the goaltender",
      "The puck dropped between two opposing players", "A penalty for unsportsmanlike conduct"],
     2, "Rule 76",
     "At a faceoff, an official drops the puck between two opposing players. Every period "
     "starts this way, and play resumes this way after every stoppage."),
    ("beginner", "puck",
     "What is ice hockey played with?",
     ["A small ball", "A hard rubber puck", "A granite stone", "A wooden disc"], 1, "Rule 13",
     "The game is played with a puck, a flat black disc of hard rubber. A granite stone "
     "belongs to curling."),
    ("expert", "coaches_challenge",
     "What is the Coach's Challenge?",
     ["A shootout between the two coaches", "An extra 60-second timeout",
      "A coach has a goal decision reviewed on video, e.g. for offside",
      "A coach may substitute a player without limit during the game"], 2, "Rule 38",
     "With the Coach's Challenge, a coach can challenge a goal, e.g. for offside or "
     "goaltender interference. If the challenge fails, the team receives a minor penalty."),
    ("expert", "slew_footing",
     "What does slew-footing mean?",
     ["A shot with the skate", "Kicking an opponent's legs out while pushing them backwards",
      "A particularly fast line change", "A faceoff trick"], 1, "Rule 52",
     "Slew-footing means sweeping an opponent's leg from behind while pushing them "
     "backwards. It is very dangerous, because the player can fall unbraked onto the back "
     "of the head."),
    ("expert", "high_sticking",
     "Which of these actions is not allowed?",
     ["Playing the puck with the skate", "Stopping the puck with the hand",
      "Hitting an opponent with the stick above shoulder height",
      "A fair body check on the opponent carrying the puck"], 2, "Rule 60",
     "Hitting an opponent with the stick above shoulder height is high-sticking and is "
     "penalised. Playing the puck with the skate, stopping it with the hand and a fair body "
     "check in men's hockey are allowed."),
    ("expert", "equipment",
     "What is mandatory equipment for a skater?",
     ["Only helmet and skates", "Helmet with visor, neck guard, gloves and protective equipment",
      "Only jersey and stick", "Nothing, equipment is optional"], 1, "Rule 9",
     "Skaters must wear a helmet, and players born after 31 December 1974 at least with a "
     "visor. A neck guard is mandatory in all IIHF competitions. Protective equipment must "
     "also be worn during warm-up."),
]


def build_rounds() -> list[dict]:
    """Option ids follow the written order (a–d); the question never carries the answer."""
    rounds = []
    for level, topic, question_text, labels, right, rule, explanation in QUESTIONS:
        options = [{"id": chr(ord("a") + index), "label": label}
                   for index, label in enumerate(labels)]
        question = {"topic": topic, "text": question_text, "options": options}
        solution = {
            "correct": options[right]["id"],
            "answer": labels[right],
            "rule": rule,
            "explanation": explanation,
        }
        rounds.append({
            "game_code": GAME_CODE,
            "level": level,
            "question": json.dumps(question, ensure_ascii=False),
            "solution": json.dumps(solution, ensure_ascii=False),
        })
    return rounds


def save_rounds(engine: Engine, rounds: list[dict]) -> None:
    """Replaces all K3 rounds. Careful: also deletes answers to old K3 rounds."""
    with engine.begin() as con:
        con.execute(text("""
            DELETE FROM answers
            WHERE round_id IN (SELECT round_id FROM rounds WHERE game_code = :g)
        """), {"g": GAME_CODE})
        con.execute(text("DELETE FROM rounds WHERE game_code = :g"), {"g": GAME_CODE})
        if rounds:
            con.execute(text("""
                INSERT INTO rounds (game_code, level, question, solution)
                VALUES (:game_code, :level, CAST(:question AS jsonb), CAST(:solution AS jsonb))
            """), rounds)


def build_k3_rounds(engine: Engine) -> dict[str, int]:
    """Writes the hand-written questions; no match data is read."""
    rounds = build_rounds()
    save_rounds(engine, rounds)
    return {level: sum(r["level"] == level for r in rounds) for level in ("beginner", "expert")}
