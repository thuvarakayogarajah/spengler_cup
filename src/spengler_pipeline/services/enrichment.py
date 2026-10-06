"""Reichert RawEvents mit Zone (aus Teamsicht) und xG an."""

from __future__ import annotations

import logging
from collections import Counter
from typing import Literal

from spengler_pipeline.domain.models import (
    EnrichedEvent,
    EventType,
    RawEvent,
    RinkConfig,
    TeamSide,
    Zone,
    ZoneLabel,
)
from spengler_pipeline.services import xg_model

logger = logging.getLogger(__name__)

_OWN_ZONE = {TeamSide.HOME: ZoneLabel.HOME_TEAM_ZONE, TeamSide.AWAY: ZoneLabel.AWAY_TEAM_ZONE}


def classify_zone(zone_label: ZoneLabel | None, side: TeamSide | None) -> Zone | None:
    """Wisehockey liefert die Zone absolut (HomeTeamZone = Zone vor dem
    Home-Tor). Fuer Statistiken brauchen wir sie aus Sicht des Teams, das
    das Event ausfuehrt."""
    if zone_label is None or side is None:
        return None
    if zone_label == ZoneLabel.NEUTRAL_ZONE:
        return Zone.NEUTRAL
    return Zone.DEFENSIVE if zone_label == _OWN_ZONE[side] else Zone.OFFENSIVE


def enrich_event(event: RawEvent, rink: RinkConfig) -> EnrichedEvent:
    zone = classify_zone(event.zone_label, event.team_side)
    xg: float | None = None
    xg_source: Literal["wisehockey", "model"] | None = None

    if event.event_type == EventType.SHOT:
        if event.shot_xg is not None:
            xg, xg_source = event.shot_xg, "wisehockey"
        elif event.opponent_goalie_on_ice is False:
            # Leeres Tor: ein Distanz/Winkel-Modell waere hier sinnlos
            # (es kennt keinen fehlenden Goalie), darum bewusst kein xG.
            pass
        elif event.x is not None and event.y is not None and event.team_side is not None:
            xa, ya = xg_model.to_attacking_frame(
                event.x, event.y, event.team_side, rink.home_attacks_positive_x
            )
            xg, xg_source = xg_model.expected_goals(xa, ya, rink.goal_line_x), "model"

    return EnrichedEvent(**event.model_dump(), zone=zone, xg=xg, xg_source=xg_source)


def enrich_events(events: list[RawEvent], rink: RinkConfig) -> list[EnrichedEvent]:
    enriched = [enrich_event(e, rink) for e in events]
    sources = Counter(e.xg_source for e in enriched if e.event_type == EventType.SHOT)
    logger.info("%d Events angereichert; xG-Quellen der Schuesse: %s", len(enriched), dict(sources))
    return enriched
