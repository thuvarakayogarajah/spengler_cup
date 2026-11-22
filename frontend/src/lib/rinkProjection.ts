/**
 * Small perspective projection for the Match Center rink (plain SVG, no 3D library).
 * Ported from the design script rink3d_v2.mjs: a 60 x 26 m rink with rounded corners,
 * centre origin, x along the rink, y across it, z up. The camera sits on a sphere
 * around the centre, given by azimuth and elevation in degrees.
 */
import type { TeamSide } from "../replay/api";
import { replayTeamColors } from "../replay/teamColors";

export type Vec3 = [number, number, number];
export type Camera = { az: number; el: number };
/** Projected point: screen x, screen y (pixels) and depth (larger is further away). */
export type ScreenPoint = [number, number, number];

export const TOP_CAMERA: Camera = { az: -90, el: 89.9 };
export const ORBIT_CAMERA: Camera = { az: -62, el: 40 };

/** Half length, half width, corner radius, board height, glass top (metres). */
export const RINK = { L: 30, WD: 13, R: 8.5, BH: 1.3, GH: 3.4 } as const;
const D = 150;
/** Stand tiers behind the far boards: offset from the boards and height of each step. */
const STANDS: [number, number][] = [[2.2, RINK.BH + 0.9], [4.4, RINK.BH + 2.3], [6.6, RINK.BH + 3.7]];

const sub = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: Vec3, b: Vec3): Vec3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = (a: Vec3): Vec3 => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

/** Replay data uses a 60 x 30 m frame (x right, y up); the drawn rink is 26 m wide. */
export function toRinkMetres(point: { x: number; y: number }): [number, number] {
  return [point.x, point.y * (RINK.WD / 15)];
}

/** True when the camera looks (almost) straight down: no boards, stands or disc height. */
export const isTopView = (camera: Camera) => Math.sin(camera.el * Math.PI / 180) > 0.98;

/** Rounded-rectangle outline of the rink, offset outwards by `o` metres. */
function ring(o = 0, n = 10): [number, number][] {
  const { L, WD, R } = RINK;
  const rr = R + o;
  const pts: [number, number][] = [];
  for (const [cx, cy, a0] of [[L - R, WD - R, 0], [-(L - R), WD - R, 90], [-(L - R), -(WD - R), 180], [L - R, -(WD - R), 270]]) {
    for (let i = 0; i <= n; i++) {
      const a = (a0 + i * 90 / n) * Math.PI / 180;
      pts.push([cx + rr * Math.cos(a), cy + rr * Math.sin(a)]);
    }
  }
  return pts;
}

function rawProjector(camera: Camera) {
  const az = camera.az * Math.PI / 180;
  const el = camera.el * Math.PI / 180;
  const cam: Vec3 = [D * Math.cos(el) * Math.cos(az), D * Math.cos(el) * Math.sin(az), D * Math.sin(el)];
  const f = norm(sub([0, 0, 0], cam));
  const r = norm(cross(f, [0, 0, 1]));
  const u = cross(r, f);
  const raw = (p: Vec3): ScreenPoint => { const d = sub(p, cam); const z = dot(d, f); return [dot(d, r) / z, dot(d, u) / z, z]; };
  return { cam, raw };
}

function bounds(camera: Camera, raw: (p: Vec3) => ScreenPoint, detail: number) {
  const top = isTopView(camera);
  const pts: ScreenPoint[] = [];
  for (const [x, y] of ring(0, detail)) for (const z of [0, RINK.GH]) pts.push(raw([x, y, z]));
  if (!top) for (const [x, y] of ring(STANDS[2][0], detail)) pts.push(raw([x, y, STANDS[2][1]]));
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  for (const [x, y] of pts) { minX = Math.min(minX, x); maxX = Math.max(maxX, x); minY = Math.min(minY, y); maxY = Math.max(maxY, y); }
  return { minX, maxX, minY, maxY };
}

const padFor = (width: number) => Math.max(8, Math.round(width * 0.035));

/** Scale (pixels per projected unit) that fits rink, glass and stands into the frame. */
export function fitScale(camera: Camera, width: number, height: number) {
  const { raw } = rawProjector(camera);
  const b = bounds(camera, raw, 6);
  const pad = padFor(width);
  return Math.min((width - 2 * pad) / (b.maxX - b.minX), (height - 2 * pad) / (b.maxY - b.minY));
}

export type RinkView = {
  camera: Camera;
  width: number;
  height: number;
  top: boolean;
  mini: boolean;
  /** Pixels per metre near the rink centre. */
  ppm: number;
  project: (p: Vec3) => ScreenPoint;
  cameraPosition: Vec3;
};

/** A projector for one camera and frame size. Pass `scale` to override the fit (keeps the size steady while orbiting). */
export function createView(camera: Camera, width: number, height: number, scale?: number): RinkView {
  const { cam, raw } = rawProjector(camera);
  const mini = width < 560;
  const b = bounds(camera, raw, mini ? 5 : 10);
  const s = scale ?? fitScale(camera, width, height);
  const ox = (width - (b.maxX - b.minX) * s) / 2;
  const oy = (height - (b.maxY - b.minY) * s) / 2;
  const project = (p: Vec3): ScreenPoint => { const q = raw(p); return [ox + (q[0] - b.minX) * s, oy + (b.maxY - q[1]) * s, q[2]]; };
  return { camera, width, height, top: isTopView(camera), mini, ppm: s / D, project, cameraPosition: cam };
}

export type ScenePaint = "ice" | "board" | "glass";
export type ScenePath = {
  d: string;
  fill?: string;
  paint?: ScenePaint;
  fillOpacity?: number;
  stroke?: string;
  strokeOpacity?: number;
  strokeWidth?: number;
  dash?: string;
  evenOdd?: boolean;
  linejoin?: "round";
};

const F = (n: number) => (Math.round(n * 10) / 10).toString();
export const polyPath = (a: readonly ScreenPoint[]) => a.map((p, i) => (i ? "L" : "M") + F(p[0]) + " " + F(p[1])).join("") + "Z";
export const linePath = (a: readonly ScreenPoint[]) => a.map((p, i) => (i ? "L" : "M") + F(p[0]) + " " + F(p[1])).join("");
/** Stroke width in pixels for a line `m` metres wide. */
export const metreStroke = (view: RinkView, m: number) => Math.max(0.6, m * view.ppm);

/** Points of a horizontal circle on or above the ice. */
export function circlePoints(view: RinkView, cx: number, cy: number, r: number, z = 0, n = view.mini ? 20 : 28): ScreenPoint[] {
  return Array.from({ length: n }, (_, i) => { const a = i / n * 2 * Math.PI; return view.project([cx + r * Math.cos(a), cy + r * Math.sin(a), z]); });
}

/** Everything that does not move: stands, ice, lines, far boards and goals below the players, near boards above them. */
export function rinkScene(view: RinkView): { under: ScenePath[]; over: ScenePath[] } {
  const { L, WD, R, BH, GH } = RINK;
  const P = view.project;
  const detail = view.mini ? 8 : 10;
  const base = ring(0, detail);
  const under: ScenePath[] = [];
  const over: ScenePath[] = [];
  const W_ = (m: number) => metreStroke(view, m);
  const flat = (pts: readonly [number, number][], z = 0) => pts.map(([x, y]) => P([x, y, z]));

  // Which board segments face the camera (near) and which face away (far).
  const segs = base.map((a, i) => {
    const b = base[(i + 1) % base.length];
    const m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    const n = norm([m[0] - Math.sign(m[0]) * Math.min(Math.abs(m[0]), L - R), m[1] - Math.sign(m[1]) * Math.min(Math.abs(m[1]), WD - R), 0]);
    return { i, near: dot(n, norm(sub(view.cameraPosition, [m[0], m[1], 0]))) > 0 };
  });
  const runs = (near: boolean) => {
    const n = segs.length;
    const set = new Set(segs.filter((sg) => sg.near === near).map((sg) => sg.i));
    if (!set.size) return [];
    let st = [...set].find((i) => !set.has((i - 1 + n) % n));
    if (st === undefined) st = [...set][0];
    const out: number[][] = [];
    let cur: number[] = [];
    for (let k = 0; k < n; k++) {
      const i = (st + k) % n;
      if (set.has(i)) cur.push(i); else if (cur.length) { out.push(cur); cur = []; }
    }
    if (cur.length) out.push(cur);
    return out;
  };
  const runPts = (run: number[], pts: [number, number][]) => run.map((i) => pts[i]).concat([pts[(run[run.length - 1] + 1) % pts.length]]);
  const band = (run: number[], r0: [number, number][], z0: number, r1: [number, number][], z1: number) => {
    const a = runPts(run, r0);
    const b = runPts(run, r1);
    return polyPath(a.map(([x, y]) => P([x, y, z0])).concat(b.slice().reverse().map(([x, y]) => P([x, y, z1]))));
  };
  const farRuns = view.top ? [] : runs(false);
  const nearRuns = view.top ? [] : runs(true);

  // 1 stands, far side only, outermost first
  if (!view.top) {
    const tiers: [number, number][] = [[0, GH], ...STANDS];
    const cols = ["#1E2025", "#24272C", "#2B2E34"];
    for (let k = tiers.length - 1; k >= 1; k--) {
      const [o0, z0] = tiers[k - 1];
      const [o1, z1] = tiers[k];
      const r0 = ring(o0, detail);
      const r1 = ring(o1, detail);
      for (const run of farRuns) under.push({ d: band(run, r0, z0, r1, z1), fill: cols[k - 1] });
    }
  }
  // 2 ice and 3 shade along the boards
  const icePath = polyPath(flat(base));
  under.push({ d: icePath, paint: "ice" });
  under.push({ d: `${icePath} ${polyPath(flat(ring(-1.2, detail)).reverse())}`, fill: "#0E1A2A", fillOpacity: 0.07, evenOdd: true });
  // 4 markings
  const yAt = (x: number) => { const ax = Math.abs(x); if (ax <= L - R) return WD; const dx = ax - (L - R); return (WD - R) + Math.sqrt(Math.max(0, R * R - dx * dx)); };
  const xl = (x: number, stroke: string, w: number, dash?: string) => under.push({ d: linePath([P([x, -yAt(x), 0]), P([x, yAt(x), 0])]), stroke, strokeWidth: W_(w), dash });
  xl(26, "#D64541", 0.12); xl(-26, "#D64541", 0.12);
  xl(8.5, "#2F64D6", 0.32); xl(-8.5, "#2F64D6", 0.32);
  xl(0, "#D64541", 0.32, `${F(W_(0.9))} ${F(W_(0.5))}`);
  under.push({ d: polyPath(circlePoints(view, 0, 0, 4.5)), stroke: "#2F64D6", strokeWidth: W_(0.12) });
  under.push({ d: polyPath(circlePoints(view, 0, 0, 0.35, 0, 12)), fill: "#2F64D6" });
  for (const fx of [-20, 20]) for (const fy of [-7, 7]) {
    under.push({ d: polyPath(circlePoints(view, fx, fy, 4.5)), stroke: "#D64541", strokeOpacity: 0.7, strokeWidth: W_(0.12) });
    under.push({ d: polyPath(circlePoints(view, fx, fy, 0.4, 0, 12)), fill: "#D64541" });
  }
  for (const fx of [-14, 14]) for (const fy of [-7, 7]) under.push({ d: polyPath(circlePoints(view, fx, fy, 0.35, 0, 12)), fill: "#D64541", fillOpacity: 0.85 });
  for (const sg of [-1, 1]) {
    const arr: ScreenPoint[] = [P([sg * 26, -1.8, 0])];
    for (let i = 0; i <= 12; i++) { const a = -Math.PI / 2 + i / 12 * Math.PI; arr.push(P([sg * (26 - 1.8 * Math.cos(a)), 1.8 * Math.sin(a), 0])); }
    under.push({ d: polyPath(arr), fill: "#9CC3EA", fillOpacity: 0.55, stroke: "#D64541", strokeWidth: W_(0.1) });
  }
  // 5 far boards, kick plate and glass
  for (const run of farRuns) {
    under.push({ d: band(run, base, 0, base, BH), paint: "board" });
    under.push({ d: band(run, base, 0, base, 0.25), fill: "#F2C230" });
    under.push({ d: band(run, base, BH, base, GH), paint: "glass", stroke: "#FFFFFF", strokeOpacity: 0.22, strokeWidth: 0.6 });
  }
  // 6 goals
  for (const sg of [-1, 1]) {
    const gx = sg * 26, bx = sg * 27.1;
    const netBack: ScreenPoint[] = [P([gx, -0.92, 0]), P([bx, -0.9, 0]), P([bx, -0.6, 0.6]), P([gx, -0.92, 1.22]), P([gx, 0.92, 1.22]), P([bx, 0.6, 0.6]), P([bx, 0.9, 0]), P([gx, 0.92, 0])];
    under.push({ d: polyPath(netBack), fill: "#FFFFFF", fillOpacity: 0.7, stroke: "#B9C2CC", strokeWidth: 0.6 });
    under.push({ d: linePath([P([gx, -0.92, 0]), P([gx, -0.92, 1.22]), P([gx, 0.92, 1.22]), P([gx, 0.92, 0])]), stroke: "#D64541", strokeWidth: W_(0.22), linejoin: "round" });
  }
  // 9 near boards and glass (outer face), drawn over the players
  for (const run of nearRuns) {
    over.push({ d: band(run, base, 0, base, BH), fill: "#2A2D33" });
    over.push({ d: band(run, base, BH, base, GH), paint: "glass", stroke: "#FFFFFF", strokeOpacity: 0.18, strokeWidth: 0.6 });
  }
  // 10 board top rim
  over.push({ d: polyPath(flat(base, view.top ? 0 : BH)), stroke: "#FFFFFF", strokeWidth: view.mini ? 1.2 : 2.2 });
  if (view.top) over.push({ d: polyPath(flat(ring(0.7, detail))), stroke: "#2A2D33", strokeWidth: W_(0.8) });
  return { under, over };
}

export type DiscLook = { top: string; side: string; rim: string; text: string };

function shade(hex: string, factor: number) {
  const m = /^#([0-9a-f]{6})$/i.exec(hex);
  if (!m) return hex;
  const n = parseInt(m[1], 16);
  const c = [n >> 16, (n >> 8) & 255, n & 255].map((v) => Math.round(v * factor));
  return `#${c.map((v) => v.toString(16).padStart(2, "0")).join("")}`;
}

/** Player disc colours: Davos navy with a gold rim, US Selects white with a red rim, others from the team colours. */
export function discLook(teamName: string, side: TeamSide): DiscLook {
  const name = teamName.trim().toLowerCase();
  if (name === "hc davos") return { top: "#0B2A6B", side: "#071C49", rim: "#F2C230", text: "#FFFFFF" };
  if (["u.s. collegiate selects", "us collegiate selects", "us selects", "usc"].includes(name)) return { top: "#FFFFFF", side: "#C9CFD6", rim: "#C8102E", text: "#C8102E" };
  const colors = replayTeamColors(teamName, side);
  return { top: colors.fill, side: shade(colors.fill, 0.7), rim: colors.trim, text: "#FFFFFF" };
}

export type DiscShape = { shadow: string; wall: string | null; top: string; center: [number, number]; depth: number; radiusPx: number };

/** A player disc at metre position (x, y): shadow, side wall (angled views only) and top face. */
export function discShape(view: RinkView, x: number, y: number, radius: number): DiscShape {
  const height = view.top ? 0 : 0.55;
  const n = view.mini ? 14 : 18;
  const shadow = polyPath(circlePoints(view, x + 0.45, y - 0.45, radius * 1.05, 0, 14));
  let wall: string | null = null;
  if (!view.top) {
    const bot = circlePoints(view, x, y, radius, 0, 14);
    const tp = circlePoints(view, x, y, radius, height, 14);
    wall = bot.map((b, i) => { const j = (i + 1) % bot.length; return polyPath([b, bot[j], tp[j], tp[i]]); }).join(" ");
  }
  const top = polyPath(circlePoints(view, x, y, radius, height, n));
  const c = view.project([x, y, height]);
  return { shadow, wall, top, center: [c[0], c[1]], depth: c[2], radiusPx: radius * view.ppm };
}

/** Screen position of a rink point as a percentage of the frame, for HTML labels over the SVG. */
export function percentOf(view: RinkView, x: number, y: number, z = 0) {
  const [sx, sy] = view.project([x, y, z]);
  return {
    left: `${Math.max(6, Math.min(94, sx / view.width * 100))}%`,
    top: `${Math.max(8, Math.min(96, sy / view.height * 100))}%`,
  };
}

export const easeInOut = (t: number) => t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
export const lerpCamera = (a: Camera, b: Camera, t: number): Camera => ({ az: a.az + (b.az - a.az) * t, el: a.el + (b.el - a.el) * t });
