"""K1 „Tor oder nicht?“ – Runden aus shot_scenes erzeugen.

Jede geeignete Schussszene mit Video-Clip wird zu je einer Runde pro Niveau:
- question: was der Fan sieht (ohne Ergebnis, ohne xG, ohne Clip-Namen)
- solution: nur auf dem Server, wird erst nach der Antwort gezeigt

Die Clip-Dateinamen enthalten das Ergebnis; sie stehen deshalb nur in solution.clip_scene.
"""

from __future__ import annotations

import json
import logging
from pathlib import Path
from typing import Any

import pandas as pd
from sqlalchemy import text
from sqlalchemy.engine import Engine

logger = logging.getLogger(__name__)

GAME_CODE = "K1"

# Repo-Wurzel/assets/clips; die Runden werden lokal erzeugt, nicht im Deployment-Image.
CLIPS_DIR = Path(__file__).resolve().parents[3] / "assets" / "clips"

# Home/Away-Zuordnung für das aktuelle Match: In den Wisehockey-Daten ist HC Davos "Away"
# (Goalie-Erkennung, Dateiname "U.S. Collegiate Selects_HC Davos_…"). Mit der umgekehrten
# Zuordnung standen in den Spielen alle Spieler beim falschen Team.
TEAM_NAMES = {"Home": "U.S. Collegiate Selects", "Away": "HC Davos"}

# Regeln aus dem Konzept
INCLUDE_BLOCKED = True       # 7 der 21 Clips zeigen geblockte Schüsse
REQUIRE_GOALIE = True        # Szenen ohne Goalie-Position nicht verwenden

SCENES_QUERY = """
    SELECT s.event_index, s.xg, s.is_goal, s.x_norm, s.y_norm,
           s.distance, s.angle, s.shot_speed_kmh,
           s.goalie_x_norm, s.goalie_y_norm, s.is_empty_net,
           e.period, e.game_clock_s, e.primary_team, e.team_strength,
           e.shot_result, e.primary_player
    FROM shot_scenes s
    JOIN events e USING (event_index)
"""


def load_clips_manifest(path: Path = CLIPS_DIR / "manifest.json") -> pd.DataFrame:
    """Clip-Liste aus dem Schnitt-Skript (scripts/cut_clips.sh); xg wird nicht gebraucht."""
    clips = pd.read_json(path)
    return clips.rename(columns={"match_clock_s": "game_clock_s", "result": "clip_result"})[
        ["scene", "period", "game_clock_s", "clip_result"]
    ]


def attach_clips(scenes: pd.DataFrame, clips: pd.DataFrame) -> tuple[pd.DataFrame, list[str]]:
    """Behält nur Szenen mit genau einem passenden Clip.

    Clip und Event nutzen beide MatchClock in ganzen Sekunden, daher ist der Vergleich exakt.
    Gibt zusätzlich die Clips zurück, die keiner Szene zugeordnet werden konnten.
    """
    merged = scenes.merge(clips, on=["period", "game_clock_s"], how="inner")
    # Plausibilitätscheck: Das Ergebnis im Clip-Namen muss zum Event passen.
    merged = merged[merged["shot_result"].str.lower() == merged["clip_result"]]
    # Zwei Schüsse in derselben Sekunde (z.B. Abpraller) wären nicht eindeutig.
    merged = merged[~merged.duplicated("scene", keep=False)]
    unmatched = sorted(set(clips["scene"]) - set(merged["scene"]))
    return merged.drop(columns="clip_result"), unmatched


def load_scenes(engine: Engine) -> pd.DataFrame:
    return pd.read_sql(SCENES_QUERY, engine)


def select_scenes(scenes: pd.DataFrame) -> tuple[pd.DataFrame, dict[str, int]]:
    """Filtert ungeeignete Szenen und protokolliert jeden Schritt."""
    log = {"Schussszenen": len(scenes)}

    scenes = scenes[~scenes["is_empty_net"]]
    log["ohne Empty Net"] = len(scenes)

    scenes = scenes.dropna(subset=["x_norm", "y_norm"])
    log["mit Schussort"] = len(scenes)

    if REQUIRE_GOALIE:
        scenes = scenes.dropna(subset=["goalie_x_norm", "goalie_y_norm"])
        log["mit Goalie-Position"] = len(scenes)

    if not INCLUDE_BLOCKED:
        scenes = scenes[scenes["shot_result"] != "Blocked"]
        log["ohne geblockte"] = len(scenes)

    return scenes, log


def _num(value: Any, digits: int = 1) -> float | None:
    """NaN → None (JSON-tauglich), sonst gerundet."""
    return None if pd.isna(value) else round(float(value), digits)


def build_question(row: pd.Series, level: str) -> dict:
    question = {
        "has_clip": True,
        "shot": {"x": _num(row["x_norm"]), "y": _num(row["y_norm"])},
        "period": int(row["period"]),
        "shooting_team": TEAM_NAMES.get(row["primary_team"], row["primary_team"]),
    }
    if level == "expert":
        question |= {
            "goalie": {"x": _num(row["goalie_x_norm"]), "y": _num(row["goalie_y_norm"])},
            "distance_m": _num(row["distance"]),
            "angle_deg": _num(row["angle"], 0),
            "team_strength": row["team_strength"],
        }
    else:
        # Neulingsmodus: nur Schütze und Tor, Goalie als einfache Figur
        question["goalie"] = {"x": _num(row["goalie_x_norm"]), "y": _num(row["goalie_y_norm"])}
    return question


def build_solution(row: pd.Series, team_avg_xg: float) -> dict:
    return {
        "xg": round(float(row["xg"]), 3),
        "is_goal": bool(row["is_goal"]),
        "shot_result": row["shot_result"],
        "shot_speed_kmh": _num(row["shot_speed_kmh"]),
        "shooter": row["primary_player"],
        "team_avg_xg": round(float(team_avg_xg), 3),
        "clip_scene": row["scene"],
        "event_index": int(row["event_index"]),
    }


def build_rounds(scenes: pd.DataFrame) -> list[dict]:
    team_avg = scenes.groupby("primary_team")["xg"].mean()
    rounds = []
    for _, row in scenes.iterrows():
        solution = build_solution(row, team_avg[row["primary_team"]])
        for level in ("beginner", "expert"):
            rounds.append({
                "game_code": GAME_CODE,
                "level": level,
                "period": int(row["period"]),
                "question": json.dumps(build_question(row, level), ensure_ascii=False),
                "solution": json.dumps(solution, ensure_ascii=False),
            })
    return rounds


def save_rounds(engine: Engine, rounds: list[dict]) -> None:
    """Ersetzt alle K1-Runden. Achtung: löscht auch Antworten auf alte K1-Runden."""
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


def build_k1_rounds(engine: Engine) -> dict[str, int]:
    """Gesamter Ablauf: laden → filtern → Clips zuordnen → Runden bauen → speichern."""
    scenes, log = select_scenes(load_scenes(engine))
    scenes, unmatched = attach_clips(scenes, load_clips_manifest())
    log["mit Clip"] = len(scenes)
    if unmatched:
        logger.warning("Clips ohne passende Szene: %s", ", ".join(unmatched))
    rounds = build_rounds(scenes)
    save_rounds(engine, rounds)
    log["Runden gespeichert (2 Niveaus)"] = len(rounds)
    log["davon Tore (pro Niveau)"] = int(scenes["is_goal"].sum())
    return log
