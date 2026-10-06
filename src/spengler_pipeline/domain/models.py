"""Domain-Modelle der Pipeline.

Alles, was durch die Pipeline fliesst, ist ein validiertes pydantic-
Modell, kein rohes dict oder eine DataFrame-Zeile mit String-Keys. Die
Enum-Werte entsprechen exakt den Werten im Wisehockey-Export
(PascalCase), damit beim Einlesen keine Umbenennung noetig ist.
"""

from __future__ import annotations

from enum import Enum
from typing import Literal

from pydantic import BaseModel, Field, model_validator


class EventType(str, Enum):
    FACEOFF = "Faceoff"
    PUCK_CONTROL = "PuckControl"
    PASS = "Pass"
    SHOT = "Shot"
    GOAL = "Goal"
    BLUELINE_CROSSING = "BluelineCrossing"
    DUMP = "Dump"
    CLEAR = "Clear"
    PENALTY = "Penalty"
    STOPPAGE_OF_PLAY = "StoppageOfPlay"


class ShotResult(str, Enum):
    GOAL = "Goal"
    SAVED = "Saved"
    MISSED = "Missed"
    BLOCKED = "Blocked"


class TeamSide(str, Enum):
    HOME = "Home"
    AWAY = "Away"


class ZoneLabel(str, Enum):
    """Zone so, wie Wisehockey sie liefert (absolut, nicht aus Teamsicht)."""

    HOME_TEAM_ZONE = "HomeTeamZone"
    NEUTRAL_ZONE = "NeutralZone"
    AWAY_TEAM_ZONE = "AwayTeamZone"


class Zone(str, Enum):
    """Zone aus Sicht des Teams, das das Event ausfuehrt."""

    DEFENSIVE = "defensive"
    NEUTRAL = "neutral"
    OFFENSIVE = "offensive"


class RinkConfig(BaseModel):
    """Geometrie der Eisflaeche in Metern, Ursprung in der Eismitte."""

    length: float = Field(gt=0)
    width: float = Field(gt=0)
    goal_line_x: float = Field(gt=0)
    home_attacks_positive_x: bool = True

    @model_validator(mode="after")
    def goal_line_inside_rink(self) -> RinkConfig:
        if self.goal_line_x >= self.length / 2:
            raise ValueError(
                f"goal_line_x ({self.goal_line_x}) muss kleiner als length/2 "
                f"({self.length / 2}) sein"
            )
        return self


class MatchInfo(BaseModel):
    match_id: str
    home_team: str
    away_team: str

    def team_name(self, side: TeamSide) -> str:
        return self.home_team if side == TeamSide.HOME else self.away_team


class RawEvent(BaseModel):
    """Ein Spielereignis nach dem Einlesen, vor der fachlichen Anreicherung.

    Viele Felder sind optional, weil Wisehockey sie nur fuer bestimmte
    Event-Typen fuellt (z.B. shot_xg nur bei Shots, player_id fehlt bei
    rund einem Drittel der PuckControl-Events).
    """

    match_id: str
    period: int = Field(ge=1, le=5)
    game_time_sec: int = Field(ge=0, le=1200)
    timestamp_ms: int = Field(gt=0)
    event_type: EventType
    team_side: TeamSide | None = None
    player_id: str | None = None
    # Plausibilitaetsgrenzen: IIHF-Eis ist max. 61 x 30 m
    x: float | None = Field(default=None, ge=-31, le=31)
    y: float | None = Field(default=None, ge=-16, le=16)
    zone_label: ZoneLabel | None = None
    strength_type: str | None = None
    home_goalie_on_ice: bool | None = None
    away_goalie_on_ice: bool | None = None
    shot_result: ShotResult | None = None
    shot_speed_kmh: float | None = Field(default=None, ge=0, le=200)
    shot_xg: float | None = Field(default=None, ge=0, le=1)
    assist1_id: str | None = None
    assist2_id: str | None = None

    @model_validator(mode="after")
    def shots_are_complete(self) -> RawEvent:
        if self.event_type == EventType.SHOT:
            missing = [
                name
                for name in ("team_side", "player_id", "shot_result", "x", "y")
                if getattr(self, name) is None
            ]
            if missing:
                raise ValueError(f"Shot ohne Pflichtfeld(er): {missing}")
        return self

    @property
    def opponent_goalie_on_ice(self) -> bool | None:
        if self.team_side == TeamSide.HOME:
            return self.away_goalie_on_ice
        if self.team_side == TeamSide.AWAY:
            return self.home_goalie_on_ice
        return None


class EnrichedEvent(RawEvent):
    """RawEvent + fachliche Anreicherung."""

    zone: Zone | None = None
    xg: float | None = Field(default=None, ge=0, le=1)
    # Woher der xG-Wert stammt: Wisehockey selbst oder unser Ersatzmodell
    xg_source: Literal["wisehockey", "model"] | None = None


class Player(BaseModel):
    player_id: str
    full_name: str
    jersey_number: int | None = Field(default=None, ge=0, le=99)
    team_side: TeamSide
    team_name: str


class Scene(BaseModel):
    """Ein Schuss – das, was die Video-Timeline im Frontend pro Moment zeigt.
    Tore sind Schuesse mit is_goal=True (plus Assists), keine Extra-Szenen."""

    match_id: str
    period: int
    game_time_sec: int
    timestamp_ms: int
    team_side: TeamSide
    team_name: str
    player_id: str
    full_name: str
    jersey_number: int | None
    x: float
    y: float
    zone: Zone | None
    strength_type: str | None
    shot_result: ShotResult
    shot_speed_kmh: float | None
    is_goal: bool
    empty_net: bool
    xg: float | None
    xg_source: Literal["wisehockey", "model"] | None
    assists: list[str] = Field(default_factory=list)


class PlayerStats(BaseModel):
    player_id: str
    full_name: str
    jersey_number: int | None
    team_name: str
    shot_attempts: int = Field(ge=0)  # alle Schuesse inkl. geblockt/daneben ("iCF")
    shots_on_goal: int = Field(ge=0)  # Saved + Goal
    goals: int = Field(ge=0)
    assists: int = Field(ge=0)
    points: int = Field(ge=0)
    xg_total: float = Field(ge=0)
