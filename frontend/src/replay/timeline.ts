import { compareReplayOrder } from "./api.ts";
import type { ReplayEvent, ReplayFrame, ReplayMatch, ReplayPlayer, TeamSide } from "./api";

export type TimelineEntry = {
  event: ReplayEvent;
  team: string | null;
  participants: string[];
  description: string;
  searchText: string;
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
    return { event, team, participants, description, searchText };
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
