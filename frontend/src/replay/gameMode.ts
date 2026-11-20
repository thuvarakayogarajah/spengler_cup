// Be a Pro game mode, ported from the Ice_Hockey_interactive prototype (website/build_public.py).
// For every goal, the scoring team's last two successful passes before the goal shot become one
// scene: it plays, freezes on each pass for a drawn prediction, then plays on to the goal.
import { compareReplayOrder } from "./api.ts";
import { recordedPoint } from "./playback.ts";
import type { ReplayEvent, ReplayFrame, TeamSide } from "./api";

export type Vec = [number, number];
/** [scene time s, [[player id, x, y], …]] */
export type SceneFrame = [number, [string, number, number][]];
/** [scene time s, x, y] */
export type PuckKey = [number, number, number];
/** [scene time s, event type, speed km/h, result, player id, receiver id] */
export type SceneMark = [number, string, number, string | null, string | null, string | null];
export type PassStep = { tf: number; s: Vec; e: Vec; from: string | null; to: string | null; tArr: number };
export type Score = Record<TeamSide, number>;
export type PassScene = {
  id: string;
  dur: number;
  goalT: number;
  c0: number;
  tm: TeamSide;
  before: Score;
  after: Score;
  frames: SceneFrame[];
  puck: PuckKey[];
  marks: SceneMark[];
  passes: PassStep[];
};

export const MAX_PASS_POINTS = 100;
export const ZERO_POINT_DISTANCE = 15;
const SHOT_WINDOW_S = 8;
const PASS_WINDOW_S = 9;
const LEAD_IN_S = 3;
const TAIL_S = 1.4;

const round2 = (value: number) => Math.round(value * 100) / 100;
const round1 = (value: number) => Math.round(value * 10) / 10;

/** Same formula as the prototype: 100 points on target, 0 from 15 m off. */
export function passPoints(distance: number) {
  return Math.max(0, Math.round(MAX_PASS_POINTS * (1 - Math.min(distance, ZERO_POINT_DISTANCE) / ZERO_POINT_DISTANCE)));
}

export const isSuccessfulPass = (event: ReplayEvent) =>
  event.event_type === "Pass" && (event.pass_result ?? "").toLowerCase() === "successful";

/** First moment after the freeze at which the puck is within 0.7 m of the pass target. */
export function arrival(puck: readonly PuckKey[], tf: number, e: Vec) {
  for (let k = 1; k < puck.length; k++) {
    const [t0, x0, y0] = puck[k - 1];
    const [t1, x1, y1] = puck[k];
    if (t1 <= tf) continue;
    for (let u = 0; u <= 20; u++) {
      const tt = t0 + (t1 - t0) * u / 20;
      if (tt <= tf) continue;
      const x = x0 + (x1 - x0) * u / 20;
      const y = y0 + (y1 - y0) * u / 20;
      if (Math.hypot(x - e[0], y - e[1]) < 0.7) return round2(tt);
    }
  }
  return round2(tf + 0.7);
}

export function buildPassScenes(frames: readonly ReplayFrame[], events: readonly ReplayEvent[]): PassScene[] {
  const frameOf = new Map(frames.map((frame) => [frame.event_index, frame]));
  const sorted = [...events].sort(compareReplayOrder);
  const origin = sorted[0]?.timestamp_ms ?? 0;
  const g = (event: ReplayEvent) => (event.timestamp_ms - origin) / 1000;
  const start = (event: ReplayEvent) => {
    const frame = frameOf.get(event.event_index);
    return frame ? recordedPoint(frame.event_start_x, frame.event_start_y) : null;
  };
  const end = (event: ReplayEvent) => {
    const frame = frameOf.get(event.event_index);
    return frame ? recordedPoint(frame.event_end_x, frame.event_end_y) : null;
  };
  const onIce = (event: ReplayEvent) => (frameOf.get(event.event_index)?.players ?? []).filter((player) =>
    (player.team === "Home" || player.team === "Away") && Number.isFinite(player.x) && Number.isFinite(player.y));

  const scenes: PassScene[] = [];
  for (const goal of sorted.filter((event) => event.event_type === "Goal" && event.primary_team)) {
    const tm = goal.primary_team as TeamSide;
    const shot = sorted.filter((event) => event.event_type === "Shot" && event.shot_result === "Goal" &&
      g(goal) - g(event) >= 0 && g(goal) - g(event) < SHOT_WINDOW_S && start(event)).at(-1);
    if (!shot) continue;
    const candidates = sorted.filter((event) => isSuccessfulPass(event) && event.primary_team === tm &&
      g(shot) - g(event) > 0 && g(shot) - g(event) < PASS_WINDOW_S && start(event) && end(event));
    if (candidates.length < 2) continue;
    const [p1, p2] = candidates.slice(-2);
    const t0 = g(p1) - LEAD_IN_S;
    const t1 = g(goal) + TAIL_S;
    const inScene = (event: ReplayEvent, until: number) => g(event) >= t0 && g(event) <= until;

    const sceneFrames: SceneFrame[] = sorted.filter((event) => inScene(event, t1)).flatMap((event) => {
      const rows = onIce(event);
      return rows.length ? [[round2(g(event) - t0), rows.map((p) => [p.id, round2(p.x), round2(p.y)])] as SceneFrame] : [];
    });
    if (!sceneFrames.length) continue;

    const shotStart = start(shot)!;
    const direction = Math.sign(shotStart.x) || 1;
    const puck: PuckKey[] = sorted.filter((event) => inScene(event, g(goal))).flatMap((event) => {
      const point = start(event);
      return point ? [[round2(g(event) - t0), point.x, point.y] as PuckKey] : [];
    });
    puck.push([round2(g(goal) - t0 - 0.05), direction * 26.4, Math.max(-0.6, Math.min(0.6, shotStart.y * 0.1))]);
    puck.sort((a, b) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2]);

    const marks: SceneMark[] = sorted.filter((event) => inScene(event, g(goal)) &&
      ["Pass", "Shot", "Goal", "Faceoff"].includes(event.event_type) && (event.event_type !== "Pass" || isSuccessfulPass(event)))
      .map((event) => [round2(g(event) - t0), event.event_type,
        Math.round(event.pass_speed_kmh ?? event.shot_speed_kmh ?? 0), event.shot_result ?? event.pass_result ?? null,
        event.primary_player_id ?? null, event.secondary_player_id ?? null]);

    const before: Score = { Home: shot.home_score, Away: shot.away_score };
    const after: Score = { ...before, [tm]: before[tm] + 1 };
    const passes = [p1, p2].map((pass) => {
      const tf = round2(g(pass) - t0);
      const s = start(pass)!;
      const e = end(pass)!;
      const target: Vec = [e.x, e.y];
      return { tf, s: [s.x, s.y] as Vec, e: target, from: pass.primary_player_id ?? null, to: pass.secondary_player_id ?? null, tArr: arrival(puck, tf, target) };
    });
    scenes.push({
      id: `pass-${p1.event_index}`, dur: round2(t1 - t0), goalT: round2(g(goal) - t0),
      c0: round1((goal.game_clock_s ?? 0) - (g(goal) - t0)), tm, before, after,
      frames: sceneFrames, puck, marks, passes,
    });
  }
  return scenes;
}

/** Short team code for the scoreboard, e.g. "HC Davos" → "HCD". */
export function teamCode(name: string) {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (!words.length) return "—";
  if (words.length > 1 && /^[A-Z]{1,3}$/.test(words[0])) return (words[0] + words.slice(1).map((w) => w[0]).join("")).slice(0, 3).toUpperCase();
  return words.at(-1)!.slice(0, 3).toUpperCase();
}
