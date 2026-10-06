"""Baut aus EnrichedEvents die Szenen (Schuesse) und Spielerstatistiken.

Tore kommen im Wisehockey-Export doppelt vor: als Shot mit
ShotResult=Goal (hat Ort, Speed, xG) und 1-2 Sekunden spaeter als
eigenes Goal-Event (hat die Assists). Wir zaehlen nur den Shot und holen
die Assists aus dem passenden Goal-Event – sonst waere jedes Tor doppelt.
"""

from __future__ import annotations

import logging
from collections import defaultdict

from spengler_pipeline.domain.models import (
    EnrichedEvent,
    EventType,
    MatchInfo,
    Player,
    PlayerStats,
    Scene,
    ShotResult,
)

logger = logging.getLogger(__name__)

# Maximaler Abstand (Sekunden) zwischen Tor-Schuss und Goal-Event
GOAL_LINK_MAX_SEC = 5


def link_goals_to_shots(events: list[EnrichedEvent]) -> dict[int, EnrichedEvent]:
    """Ordnet jedem Tor-Schuss (Index in events) sein Goal-Event zu."""
    goal_events = [e for e in events if e.event_type == EventType.GOAL]
    used: set[int] = set()
    links: dict[int, EnrichedEvent] = {}

    for i, shot in enumerate(events):
        if shot.event_type != EventType.SHOT or shot.shot_result != ShotResult.GOAL:
            continue
        for j, goal in enumerate(goal_events):
            if (
                j not in used
                and goal.period == shot.period
                and goal.player_id == shot.player_id
                and 0 <= goal.game_time_sec - shot.game_time_sec <= GOAL_LINK_MAX_SEC
            ):
                links[i] = goal
                used.add(j)
                break
        else:
            logger.warning(
                "Tor-Schuss ohne Goal-Event: Drittel %d, %ds, Spieler %s",
                shot.period, shot.game_time_sec, shot.player_id,
            )

    if len(used) != len(goal_events):
        logger.warning("%d Goal-Events ohne passenden Schuss", len(goal_events) - len(used))
    return links


def _assist_ids(goal: EnrichedEvent | None) -> list[str]:
    if goal is None:
        return []
    return [a for a in (goal.assist1_id, goal.assist2_id) if a is not None]


def build_scenes(
    events: list[EnrichedEvent], players: list[Player], match: MatchInfo
) -> list[Scene]:
    players_by_id = {p.player_id: p for p in players}
    goal_links = link_goals_to_shots(events)
    scenes: list[Scene] = []

    for i, event in enumerate(events):
        if event.event_type != EventType.SHOT:
            continue
        # Pflichtfelder sind durch RawEvent.shots_are_complete garantiert
        assert event.player_id and event.team_side and event.shot_result
        assert event.x is not None and event.y is not None

        player = players_by_id.get(event.player_id)
        assists = [
            players_by_id[a].full_name if a in players_by_id else a
            for a in _assist_ids(goal_links.get(i))
        ]
        scenes.append(
            Scene(
                match_id=event.match_id,
                period=event.period,
                game_time_sec=event.game_time_sec,
                timestamp_ms=event.timestamp_ms,
                team_side=event.team_side,
                team_name=match.team_name(event.team_side),
                player_id=event.player_id,
                full_name=player.full_name if player else f"Unbekannt ({event.player_id})",
                jersey_number=player.jersey_number if player else None,
                x=event.x,
                y=event.y,
                zone=event.zone,
                strength_type=event.strength_type,
                shot_result=event.shot_result,
                shot_speed_kmh=event.shot_speed_kmh,
                is_goal=event.shot_result == ShotResult.GOAL,
                empty_net=event.opponent_goalie_on_ice is False,
                xg=event.xg,
                xg_source=event.xg_source,
                assists=assists,
            )
        )

    scenes.sort(key=lambda s: s.timestamp_ms)
    logger.info("%d Szenen gebaut (%d Tore)", len(scenes), sum(s.is_goal for s in scenes))
    return scenes


def build_player_stats(events: list[EnrichedEvent], players: list[Player]) -> list[PlayerStats]:
    players_by_id = {p.player_id: p for p in players}
    attempts: dict[str, int] = defaultdict(int)
    on_goal: dict[str, int] = defaultdict(int)
    goals: dict[str, int] = defaultdict(int)
    assists: dict[str, int] = defaultdict(int)
    xg_total: dict[str, float] = defaultdict(float)

    for event in events:
        if event.event_type == EventType.SHOT and event.player_id:
            attempts[event.player_id] += 1
            if event.shot_result in (ShotResult.GOAL, ShotResult.SAVED):
                on_goal[event.player_id] += 1
            if event.shot_result == ShotResult.GOAL:
                goals[event.player_id] += 1
            if event.xg is not None:
                xg_total[event.player_id] += event.xg
        elif event.event_type == EventType.GOAL:
            for assist_id in _assist_ids(event):
                assists[assist_id] += 1

    stats: list[PlayerStats] = []
    for player_id in sorted(set(attempts) | set(assists)):
        player = players_by_id.get(player_id)
        if player is None:
            logger.warning("Statistik fuer unbekannte Spieler-ID '%s' uebersprungen", player_id)
            continue
        stats.append(
            PlayerStats(
                player_id=player_id,
                full_name=player.full_name,
                jersey_number=player.jersey_number,
                team_name=player.team_name,
                shot_attempts=attempts[player_id],
                shots_on_goal=on_goal[player_id],
                goals=goals[player_id],
                assists=assists[player_id],
                points=goals[player_id] + assists[player_id],
                xg_total=round(xg_total[player_id], 3),
            )
        )

    stats.sort(key=lambda s: (-s.points, -s.xg_total))
    logger.info("Statistiken fuer %d Spieler aggregiert", len(stats))
    return stats
