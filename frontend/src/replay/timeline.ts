import { compareReplayOrder } from "./api.ts";
import type { KnowledgeLevel } from "../lib/fanProfile";
import type { ReplayEvent, ReplayFrame, ReplayMatch, ReplayPlayer, TeamSide } from "./api";
import { displayScore } from "./displayOrder.ts";

export type TimelineEntry = {
  event: ReplayEvent;
  team: string | null;
  participants: string[];
  description: string;
  searchText: string;
  /** Score after the event, "a:b" in display order (host first). */
  score: string;
};
export type TimelineFilters = { period: number | null; types: string[]; query: string };
export const TIMELINE_PAGE_SIZE = 25;
export const MAIN_EVENT_TYPES = ["Goal", "Shot", "Pass", "Penalty", "PuckControl", "Faceoff"];
const aliases: Record<string, string> = {
  Goal: "Tor", Shot: "Schuss", Pass: "Pass", Penalty: "Strafe",
  PuckControl: "Puckkontrolle", Faceoff: "Bully",
};

export const eventTitle = (type: string) => type.replace(/([a-z])([A-Z])/g, "$1 $2");
const normalize = (text: string) => text.normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase();
export const isTimelineHighlight = (event: ReplayEvent) => ["Goal", "Penalty", "Shot"].includes(event.event_type);

export function timelineEntries(events: readonly ReplayEvent[], match: ReplayMatch | null, players: readonly ReplayPlayer[]): TimelineEntry[] {
  const roster = new Map(players.map((player) => [player.player_id, player]));
  const teamName = (side: TeamSide | null | undefined) => side === "Home"
    ? match?.home_team_name || "Home team" : side === "Away" ? match?.away_team_name || "Away team" : null;
  const playerName = (name: string | null | undefined, id: string | null | undefined) => {
    if (name?.trim()) return name.trim();
    const player = id ? roster.get(id) : undefined;
    return player?.full_name?.trim() || (player?.jersey_number != null ? `Player #${player.jersey_number}` : null);
  };
  return [...events].sort(compareReplayOrder).map((event) => {
    const team = teamName(event.primary_team);
    const participants = [...new Set([
      playerName(event.primary_player, event.primary_player_id),
      playerName(event.secondary_player, event.secondary_player_id),
    ].filter((name): name is string => Boolean(name)))];
    const description = [
      event.shot_result && `Shot: ${eventTitle(event.shot_result)}`,
      event.pass_result && `Pass: ${eventTitle(event.pass_result)}`,
      event.penalty_reason && eventTitle(event.penalty_reason),
      event.stoppage_reason && eventTitle(event.stoppage_reason),
      event.puck_control_state && eventTitle(event.puck_control_state),
      event.faceoff_spot && `Spot: ${eventTitle(event.faceoff_spot)}`,
      event.event_position && eventTitle(event.event_position),
    ].filter(Boolean).join(" · ");
    const searchText = normalize([
      event.event_type, eventTitle(event.event_type), aliases[event.event_type],
      team, teamName(event.secondary_team), ...participants, description,
      event.primary_player, event.secondary_player,
      ...[event.primary_player_id, event.secondary_player_id].flatMap((id) => {
        const player = id ? roster.get(id) : undefined;
        return [player?.full_name, player?.jersey_number != null ? `#${player.jersey_number}` : null];
      }),
    ].filter(Boolean).join(" "));
    const score = displayScore(`${event.home_score}:${event.away_score}`, match?.away_team_name);
    return { event, team, participants, description, searchText, score };
  });
}

export function filterTimeline(entries: readonly TimelineEntry[], filters: TimelineFilters) {
  const terms = normalize(filters.query.trim()).split(/\s+/).filter(Boolean);
  return entries.filter(({ event, searchText }) =>
    (filters.period == null || event.period === filters.period) &&
    (!filters.types.length || filters.types.includes(event.event_type)) &&
    terms.every((term) => searchText.includes(term)),
  );
}

export function compactTimeline(entries: readonly TimelineEntry[], currentId: number | null, limit = 6) {
  if (limit <= 0) return [];
  const current = entries.find(({ event }) => event.event_index === currentId);
  const highlights = entries.filter(({ event }) => ["Goal", "Shot", "Penalty"].includes(event.event_type));
  const passes = highlights.length ? [] : entries.filter(({ event }) => event.event_type === "Pass");
  const relevant = highlights.length ? highlights : passes.length ? passes : [...entries];
  if (current && !relevant.includes(current)) relevant.push(current);
  relevant.sort((a, b) => compareReplayOrder(a.event, b.event));
  const pivot = current ? Math.max(0, relevant.findIndex(({ event }) => event.event_index === currentId)) : 0;
  const start = Math.max(0, Math.min(pivot - 2, relevant.length - limit));
  return relevant.slice(start, start + limit);
}

/** Explain only fields supplied by the replay API, at the fan's selected knowledge level. */
export function explainReplayEvent(entry: TimelineEntry, level: KnowledgeLevel) {
  const { event, team, participants, description } = entry;
  const player = participants[0] ?? null;
  const subject = player ?? team ?? "This team";
  const score = entry.score.replace(":", "–");
  if (level === "beginner") {
    if (event.event_type === "Goal") return `${team ?? "A team"} scores. The score is now ${score}.`;
    if (event.event_type === "Penalty") return `${team ?? "A team"} takes a penalty. The other team may have an advantage while it is served.`;
    if (event.event_type === "Shot") return `${subject} takes a shot${event.shot_result ? ` · ${eventTitle(event.shot_result)}` : ""}. This is a chance to change the score.`;
    return `${eventTitle(event.event_type)}${team ? ` for ${team}` : ""}.`;
  }
  const details = [
    `Period ${event.period} · ${event.game_clock_s == null ? "clock unavailable" : `${Math.floor(event.game_clock_s / 60)}:${String(Math.floor(event.game_clock_s % 60)).padStart(2, "0")}`}`,
    team,
    player,
    event.team_strength && `Strength: ${event.team_strength}`,
    description || null,
    event.shot_xg != null && `xG ${event.shot_xg.toFixed(2)}`,
    event.shot_speed_kmh != null && `${event.shot_speed_kmh.toFixed(1)} km/h`,
    `Score ${score}`,
  ].filter((value): value is string => Boolean(value));
  return details.join(" · ");
}

// Plan against the same recording timestamps as the existing playback clock.
// A different period is opened only when the viewer is already period-scoped.
export function planEventSeek(
  event: ReplayEvent, frames: readonly ReplayFrame[], events: readonly ReplayEvent[],
  currentPeriod: number | null, play: boolean,
) {
  if (!frames.some((frame) => frame.event_index === event.event_index)) return null;
  const period = currentPeriod == null ? null : event.period;
  const periods = new Map(events.map((item) => [item.event_index, item.period]));
  const section = frames.filter((frame) => period == null || periods.get(frame.event_index) === period).sort(compareReplayOrder);
  const start = section[0]?.timestamp_ms;
  const end = section.at(-1)?.timestamp_ms;
  if (start == null || end == null) return null;
  const durationMs = Math.max(0, end - start);
  const positionMs = Math.max(0, Math.min(durationMs, event.timestamp_ms - start - (play ? 3000 : 0)));
  return { period, positionMs, durationMs, playing: play && durationMs > 0 && positionMs < durationMs, eventIndex: event.event_index };
}
