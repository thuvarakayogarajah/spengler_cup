"""K2 "Tempo Check" – build rounds from shot_scenes.

The fan sees a shot without its speed and guesses the speed with a slider.
Scene loading and clip matching come from K1, so both games use the same clips.

Unlike K1, the outcome of the shot is no secret here: the question therefore shows
the whole shot (the reveal clip), and only the speed stays in the solution.
"""

from __future__ import annotations

import json
import logging

import pandas as pd
from sqlalchemy import text
from sqlalchemy.engine import Engine

from spengler_pipeline.games.goal_or_not_goal import (
    TEAM_NAMES,
    _num,
    attach_clips,
    load_clips_manifest,
    load_scenes,
)

logger = logging.getLogger(__name__)

GAME_CODE = "K2"

# Rules from the concept
SCALE_MIN_KMH = 60
SCALE_MAX_KMH = 180
STEP_KMH = {"beginner": 10, "expert": 0.1}
BEGINNER_REFERENCE = {"speed_kmh": 80, "label": "car on a country road"}
BEGINNER_HINT = (
    f"For comparison: a {BEGINNER_REFERENCE['label']} "
    f"drives at {BEGINNER_REFERENCE['speed_kmh']} km/h."
)


def select_scenes(scenes: pd.DataFrame) -> tuple[pd.DataFrame, dict[str, int]]:
    """Drops unsuitable scenes and logs every step."""
    log = {"shot scenes": len(scenes)}

    scenes = scenes.dropna(subset=["shot_speed_kmh"])
    log["with speed"] = len(scenes)

    # If the real speed is outside the scale, the fan cannot hit it.
    # If many scenes drop out here, adjust SCALE_MIN_KMH/SCALE_MAX_KMH.
    scenes = scenes[scenes["shot_speed_kmh"].between(SCALE_MIN_KMH, SCALE_MAX_KMH)]
    log[f"speed within {SCALE_MIN_KMH}–{SCALE_MAX_KMH} km/h"] = len(scenes)

    return scenes, log


def fastest_shot(scenes: pd.DataFrame) -> dict:
    """Fastest shot of the whole game, not just of the scenes with a clip."""
    row = scenes.loc[scenes["shot_speed_kmh"].idxmax()]
    return {"speed_kmh": _num(row["shot_speed_kmh"]), "shooter": row["primary_player"]}


def build_question(row: pd.Series, level: str) -> dict:
    question = {
        "has_clip": True,
        "period": int(row["period"]),
        "shooting_team": TEAM_NAMES.get(row["primary_team"], row["primary_team"]),
        "scale": {"min": SCALE_MIN_KMH, "max": SCALE_MAX_KMH, "step": STEP_KMH[level]},
    }
    if level == "beginner":
        question["hint"] = BEGINNER_HINT
        question["reference"] = BEGINNER_REFERENCE
    return question


def build_solution(row: pd.Series, level: str, fastest: dict) -> dict:
    solution = {
        "shot_speed_kmh": _num(row["shot_speed_kmh"]),
        "shooter": row["primary_player"],
        "shot_result": row["shot_result"],
        "clip_scene": row["scene"],
        # The question shows the whole shot, see the module docstring.
        "question_clip": "aufloesung",
        "event_index": int(row["event_index"]),
    }
    if level == "expert":
        solution["fastest_shot"] = fastest
    return solution


def build_rounds(scenes: pd.DataFrame, fastest: dict) -> list[dict]:
    rounds = []
    for _, row in scenes.iterrows():
        for level in ("beginner", "expert"):
            rounds.append({
                "game_code": GAME_CODE,
                "level": level,
                "period": int(row["period"]),
                "question": json.dumps(build_question(row, level), ensure_ascii=False),
                "solution": json.dumps(build_solution(row, level, fastest), ensure_ascii=False),
            })
    return rounds


def save_rounds(engine: Engine, rounds: list[dict]) -> None:
    """Replaces all K2 rounds. Careful: also deletes answers to old K2 rounds."""
    with engine.begin() as con:
        con.execute(text("""
            DELETE FROM answers
            WHERE round_id IN (SELECT round_id FROM rounds WHERE game_code = :g)
        """), {"g": GAME_CODE})
        con.execute(text("DELETE FROM rounds WHERE game_code = :g"), {"g": GAME_CODE})
        con.execute(text("""
            INSERT INTO rounds (game_code, level, period, question, solution)
            VALUES (:game_code, :level, :period,
                    CAST(:question AS jsonb), CAST(:solution AS jsonb))
        """), rounds)


def build_k2_rounds(engine: Engine) -> dict[str, int]:
    """Full run: load → filter → match clips → build rounds → save."""
    all_scenes = load_scenes(engine)
    scenes, log = select_scenes(all_scenes)
    fastest = fastest_shot(all_scenes.dropna(subset=["shot_speed_kmh"]))
    scenes, unmatched = attach_clips(scenes, load_clips_manifest())
    log["with clip"] = len(scenes)
    if unmatched:
        logger.warning("Clips without a matching scene: %s", ", ".join(unmatched))
    rounds = build_rounds(scenes, fastest)
    save_rounds(engine, rounds)
    log["rounds saved (2 levels)"] = len(rounds)
    return log
