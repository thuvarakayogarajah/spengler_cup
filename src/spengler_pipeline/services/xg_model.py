"""Ersatz-xG-Modell fuer Schuesse, bei denen Wisehockey kein ShotXG liefert.

Normalfall: Wisehockey liefert pro Schuss ein ShotXG, das verwenden wir
direkt (siehe services/enrichment.py). Dieses Modell springt nur ein, wenn
der Wert fehlt.

Die Koeffizienten wurden per Regression auf logit(ShotXG) der 110
Schuesse mit Wisehockey-xG aus dem Spiel vom 31.12.2025 angepasst
(Korrelation mit Wisehockey-xG: 0.92). Es ist also eine Annaeherung an
Wisehockey aus Distanz und Winkel, kein eigenstaendig trainiertes Modell.

Koordinaten sind Meter, Ursprung Eismitte, im "Angriffs-Frame": das
schiessende Team greift Richtung +x an, das Tor steht bei (goal_line_x, 0).
"""

from __future__ import annotations

import math

from spengler_pipeline.domain.models import TeamSide

_B0, _B1, _B2 = -0.0215, -0.2263, -0.0227  # Achsenabschnitt, pro Meter, pro Grad


def to_attacking_frame(
    x: float, y: float, side: TeamSide, home_attacks_positive_x: bool = True
) -> tuple[float, float]:
    """Spiegelt Koordinaten so, dass das schiessende Team Richtung +x angreift."""
    attacks_positive = (side == TeamSide.HOME) == home_attacks_positive_x
    return (x, y) if attacks_positive else (-x, -y)


def shot_distance(x: float, y: float, goal_line_x: float) -> float:
    return math.hypot(goal_line_x - x, y)


def shot_angle_deg(x: float, y: float, goal_line_x: float) -> float:
    """0 Grad = zentral vor dem Tor, 90 Grad = auf Hoehe der Torlinie."""
    return math.degrees(math.atan2(abs(y), max(goal_line_x - x, 0.1)))


def expected_goals(x: float, y: float, goal_line_x: float) -> float:
    """xG zwischen 0 und 1 fuer einen Schuss im Angriffs-Frame."""
    z = _B0 + _B1 * shot_distance(x, y, goal_line_x) + _B2 * shot_angle_deg(x, y, goal_line_x)
    return round(1 / (1 + math.exp(-z)), 3)
