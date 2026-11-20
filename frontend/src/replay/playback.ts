import type { ReplayEvent, ReplayFrame, TeamSide } from "./api";

export type PlaybackClock = {
  positionMs: number;
  anchorMs: number;
  rate: number;
  playing: boolean;
};

export function clockPosition(clock: PlaybackClock, now: number, durationMs: number) {
  const advance = clock.playing ? Math.max(0, now - clock.anchorMs) * clock.rate : 0;
  return Math.max(0, Math.min(durationMs, clock.positionMs + advance));
}

export function changeClock(
  clock: PlaybackClock, now: number, durationMs: number,
  update: Partial<Pick<PlaybackClock, "positionMs" | "rate" | "playing">>,
): PlaybackClock {
  return {
    positionMs: Math.max(0, Math.min(durationMs, update.positionMs ?? clockPosition(clock, now, durationMs))),
    anchorMs: now,
    rate: update.rate ?? clock.rate,
    playing: update.playing ?? clock.playing,
  };
}

// Last snapshot at or before the playhead; ties resolve by the API's event order.
export function frameIndexAt(
  items: readonly { timestamp_ms: number; event_index?: number }[], timestamp: number,
  eventIndex?: number,
) {
  let low = 0;
  let high = items.length;
  while (low < high) {
    const middle = Math.floor((low + high) / 2);
    if (items[middle].timestamp_ms < timestamp || (items[middle].timestamp_ms === timestamp &&
      (eventIndex == null || (items[middle].event_index ?? -Infinity) <= eventIndex))) low = middle + 1;
    else high = middle;
  }
  return low - 1;
}

export function replayTime(milliseconds: number) {
  const seconds = Math.max(0, Math.floor(milliseconds / 1000));
  const minutes = Math.floor(seconds / 60);
  const tail = String(seconds % 60).padStart(2, "0");
  return minutes < 60
    ? `${minutes}:${tail}`
    : `${Math.floor(minutes / 60)}:${String(minutes % 60).padStart(2, "0")}:${tail}`;
}

export type RinkPoint = { x: number; y: number };
export type ShotTrace = {
  start: RinkPoint;
  end: RinkPoint;
  goal: boolean;
  team: TeamSide | null;
};

export function recordedPoint(x: number | null | undefined, y: number | null | undefined): RinkPoint | null {
  if (x == null || y == null || !Number.isFinite(x) || !Number.isFinite(y)) return null;
  // Keep the measured coordinate; do not clamp out-of-range data onto the rink.
  if (Math.abs(x) > 31 || Math.abs(y) > 16) return null;
  return { x, y };
}

export function puckPosition(frame?: ReplayFrame, event?: ReplayEvent) {
  if (!frame || !event || ![
    "Faceoff", "PuckControl", "Pass", "Shot", "Goal", "BluelineCrossing", "Dump", "Clear",
  ].includes(event.event_type)) return null;
  return recordedPoint(frame.event_start_x, frame.event_start_y)
    ?? recordedPoint(frame.event_end_x, frame.event_end_y);
}

export function shotTrace(frame: ReplayFrame, event: ReplayEvent): ShotTrace | null {
  if (event.event_type !== "Shot") return null;
  const start = recordedPoint(frame.event_start_x, frame.event_start_y);
  const end = recordedPoint(frame.event_end_x, frame.event_end_y);
  if (!start || !end || Math.hypot(end.x - start.x, end.y - start.y) < 0.02) return null;
  return { start, end, goal: event.shot_result === "Goal", team: event.primary_team };
}

/** Gaps up to this long are blended in full; longer gaps (stoppages) hold, then glide. */
export const MAX_BLEND_MS = 3000;
/** In a long gap, players start moving towards the next snapshot this long before it. */
export const STOPPAGE_GLIDE_MS = 1000;

/** How far (0..1) the playhead is from snapshot time `from` towards snapshot time `to`. */
export function blendFactor(from: number, to: number, timestamp: number) {
  const gap = to - from;
  if (!(gap > 0) || timestamp <= from) return 0;
  if (timestamp >= to) return 1;
  if (gap <= MAX_BLEND_MS) return (timestamp - from) / gap;
  return Math.max(0, (timestamp - (to - STOPPAGE_GLIDE_MS)) / STOPPAGE_GLIDE_MS);
}

/** Positions between two snapshots; players missing from the next snapshot stay where they are. */
export function blendPositions<T extends { id: string; team: string; x: number; y: number }>(
  current: readonly T[], next: readonly T[] | undefined, factor: number,
): T[] {
  if (!next || factor <= 0) return [...current];
  const ahead = new Map(next.map((position) => [`${position.team}-${position.id}`, position]));
  return current.map((position) => {
    const target = ahead.get(`${position.team}-${position.id}`);
    return target ? { ...position, x: position.x + (target.x - position.x) * factor, y: position.y + (target.y - position.y) * factor } : position;
  });
}

export function blendPoint(from: RinkPoint | null, to: RinkPoint | null, factor: number): RinkPoint | null {
  if (!from) return null;
  if (!to || factor <= 0) return from;
  return { x: from.x + (to.x - from.x) * factor, y: from.y + (to.y - from.y) * factor };
}
