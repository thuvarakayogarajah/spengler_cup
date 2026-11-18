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
