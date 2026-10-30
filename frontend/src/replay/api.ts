export type TeamSide = "Home" | "Away";

export type ReplayMatch = {
  match_id: number;
  match_date: string | null;
  home_team_name: string;
  away_team_name: string;
};

export type ReplayPlayer = {
  player_id: string;
  team: TeamSide;
  full_name: string | null;
  jersey_number: number | null;
};

export type PlayerPosition = { id: string; team: TeamSide; x: number; y: number };

export type ReplayFrame = {
  event_index: number;
  timestamp_ms: number;
  players: PlayerPosition[];
};

export type ReplayEvent = {
  event_index: number;
  timestamp_ms: number;
  period: number;
  game_clock_s: number | null;
  event_type: string;
  primary_team: TeamSide | null;
  primary_player: string | null;
  home_score: number;
  away_score: number;
};

export type ReplayCursor = { after_timestamp_ms: number; after_event_index: number };
type Page<T> = { items: T[]; next_cursor: ReplayCursor | null };

async function request<T>(path: string, signal: AbortSignal): Promise<T> {
  const response = await fetch(path, { signal });
  if (!response.ok) throw new Error(`Replay request failed (${response.status})`);
  return response.json() as Promise<T>;
}

export async function loadMatch(signal: AbortSignal): Promise<ReplayMatch | null> {
  const response = await fetch("/api/v1/replay/match", { signal });
  if (response.status === 404) return null;
  if (!response.ok) throw new Error(`Match request failed (${response.status})`);
  return response.json() as Promise<ReplayMatch>;
}

export function loadPlayers(signal: AbortSignal) {
  return request<ReplayPlayer[]>("/api/v1/replay/players", signal);
}

export async function loadPage(cursor: ReplayCursor | null, signal: AbortSignal) {
  const parameters = new URLSearchParams({ limit: "100" });
  if (cursor) {
    parameters.set("after_timestamp_ms", String(cursor.after_timestamp_ms));
    parameters.set("after_event_index", String(cursor.after_event_index));
  }
  const [frames, timeline] = await Promise.all([
    request<Page<ReplayFrame>>(`/api/v1/replay/frames?${parameters}`, signal),
    request<Page<ReplayEvent>>(`/api/v1/replay/timeline?${parameters}`, signal),
  ]);
  return { frames: frames.items, events: timeline.items, cursor: frames.next_cursor };
}

export function rinkPosition(x: number, y: number) {
  return { x: x + 30, y: 15 - y };
}

export function eventClock(seconds: number | null | undefined) {
  if (seconds == null || !Number.isFinite(seconds) || seconds < 0) return "—";
  return `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, "0")}`;
}
