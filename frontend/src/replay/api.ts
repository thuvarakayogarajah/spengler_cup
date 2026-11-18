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
  event_start_x: number | null;
  event_start_y: number | null;
  event_end_x: number | null;
  event_end_y: number | null;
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
  shot_result?: string | null;
  shot_xg?: number | null;
  shot_speed_kmh?: number | null;
  team_strength?: string | null;
  primary_player_id?: string | null;
  secondary_player?: string | null;
  secondary_player_id?: string | null;
  secondary_team?: TeamSide | null;
  pass_result?: string | null;
  pass_speed_kmh?: number | null;
  penalty_reason?: string | null;
  stoppage_reason?: string | null;
  puck_control_state?: string | null;
  event_position?: string | null;
  faceoff_spot?: string | null;
};

export function compareReplayOrder(
  a: { timestamp_ms: number; event_index: number },
  b: { timestamp_ms: number; event_index: number },
) {
  return a.timestamp_ms - b.timestamp_ms || a.event_index - b.event_index;
}

export type ReplayCursor = { after_timestamp_ms: number; after_event_index: number };
type Page<T> = { items: T[]; next_cursor: ReplayCursor | null };

async function request<T>(path: string, signal: AbortSignal): Promise<T> {
  const response = await fetch(path, { signal });
  if (!response.ok) throw new Error(`Replay request failed: ${path} (${response.status})`);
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
  const parameters = new URLSearchParams({ limit: "1000" });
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

export async function loadReplay(
  signal: AbortSignal, onProgress: (count: number) => void = () => {},
) {
  const frames: ReplayFrame[] = [];
  const events: ReplayEvent[] = [];
  let cursor: ReplayCursor | null = null;
  do {
    const page = await loadPage(cursor, signal);
    if (signal.aborted) throw new DOMException("Replay load aborted", "AbortError");
    const next = page.cursor;
    if (next && (page.frames.length === 0 || (cursor && (
      next.after_timestamp_ms < cursor.after_timestamp_ms || (
        next.after_timestamp_ms === cursor.after_timestamp_ms &&
        next.after_event_index <= cursor.after_event_index
      )
    )))) throw new Error("Replay pagination did not advance");
    frames.push(...page.frames);
    events.push(...page.events);
    onProgress(frames.length);
    cursor = next;
  } while (cursor);
  const eventIds = new Set(events.map((event) => event.event_index));
  if (frames.some((frame) => !eventIds.has(frame.event_index))) {
    throw new Error("Replay timeline is incomplete");
  }
  return { frames: frames.sort(compareReplayOrder), events: events.sort(compareReplayOrder) };
}

/** A deployment without the historic import has no replay, rather than a broken player. */
export async function loadReplayData(signal: AbortSignal, onProgress: (count: number) => void = () => {}) {
  const match = await loadMatch(signal);
  if (!match) return { match: null, players: [], frames: [], events: [] };
  const [players, replay] = await Promise.all([loadPlayers(signal), loadReplay(signal, onProgress)]);
  return { match, players, ...replay };
}

export function rinkPosition(x: number, y: number) {
  return { x: x + 30, y: 15 - y };
}

export function eventClock(seconds: number | null | undefined) {
  if (seconds == null || !Number.isFinite(seconds) || seconds < 0) return "—";
  return `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, "0")}`;
}
