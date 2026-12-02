import { useEffect, useRef, useState } from "react";
import { eventClock, type ReplayPlayer, type TeamSide } from "../replay/api";
import { passPoints, teamCode, type PassScene, type PuckKey, type SceneFrame, type Score, type Vec } from "../replay/gameMode";
import { shortName } from "../replay/callout";
import "./ReplayGameMode.css";
import { displaySides } from "../replay/displayOrder";

type Props = {
  scenes: PassScene[];
  players: Map<string, ReplayPlayer>;
  homeName: string;
  awayName: string;
  teamFill: Record<TeamSide, string>;
  teamTrim: Record<TeamSide, string>;
};

type GameState = "lead" | "draw" | "watch" | "review" | "roll" | "end";
type Row = [string, number, number];
type Tone = "volt" | "goal" | "miss" | "info";
type Popup = { id: number; text: string; tone: Tone; left: number; top: number };
type Hud = {
  state: GameState; scene: number; pass: number; total: number; predictions: number;
  sceneScore: number; lastDist: number; lastPts: number; clock: string; score: Score; passer: string;
};

const STATUS: Record<GameState, string> = {
  lead: "Playing", roll: "Playing", draw: "Predict the pass", watch: "Watching the pass", review: "Review", end: "Scene complete",
};
const INK = "#111f35", VOLT = "#facb0e";
const POPUP_MS = 2500;
/** Size factor for the player discs and jersey numbers. */
const PLAYER_SIZE = 1.4;

export default function ReplayGameMode({ scenes, players, homeName, awayName, teamFill, teamTrim }: Props) {
  const [first, second] = displaySides(awayName);
  const nameOf = (side: TeamSide) => side === "Home" ? homeName : awayName;
  const canvas = useRef<HTMLCanvasElement>(null);
  const advanceRef = useRef<() => void>(() => {});
  const [hud, setHud] = useState<Hud | null>(null);
  const [popups, setPopups] = useState<Popup[]>([]);

  useEffect(() => {
    const cv = canvas.current;
    const context = cv?.getContext("2d");
    if (!cv || !context || !scenes.length) return;
    const ctx = context;
    const info = (id: string): [string, string, TeamSide] => {
      const player = players.get(id);
      return [player?.jersey_number != null ? String(player.jersey_number) : "", player?.full_name?.trim() ?? "", player?.team ?? "Home"];
    };
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    // Same geometry as ReplayRink: viewBox -2 -2 64 34, rink x 0..60, y 0..30 (data x + 30, 15 - data y).
    let W = 0, H = 0, u = 1, dpr = 1, markerScale = 1;
    function fit() {
      const r = cv!.getBoundingClientRect();
      dpr = window.devicePixelRatio || 1;
      if (r.width !== W || r.height !== H) { W = r.width; H = r.height; cv!.width = W * dpr; cv!.height = H * dpr; }
      u = W / 64;
      // Players a little larger than on the replay rink, so they are easy to follow while predicting passes.
      markerScale = PLAYER_SIZE * Math.max(1, 28 * 64 / (W * 1.72));
    }
    const rinkUnits = () => ctx.setTransform(dpr * u, 0, 0, dpr * u, 2 * u * dpr, 2 * u * dpr);
    const pixels = () => ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const sx = (x: number) => x + 30, sy = (y: number) => 15 - y;
    const px = (x: number) => (sx(x) + 2) * u, py = (y: number) => (sy(y) + 2) * u;
    const toWorld = (cx: number, cy: number): Vec => [cx / u - 2 - 30, 15 - (cy / u - 2)];
    const pct = (p: Vec) => ({ left: (sx(p[0]) + 2) / 64 * 100, top: (sy(p[1]) + 2) / 34 * 100 });

    const RINK = new Path2D("M8.5 0H51.5A8.5 8.5 0 0 1 60 8.5V21.5A8.5 8.5 0 0 1 51.5 30H8.5A8.5 8.5 0 0 1 0 21.5V8.5A8.5 8.5 0 0 1 8.5 0Z");
    function rink(goalFlash: { side: number; a: number } | null) {
      pixels(); ctx.clearRect(0, 0, W, H);
      rinkUnits();
      ctx.fillStyle = "#c4d5df"; ctx.beginPath(); ctx.roundRect(-0.35, -0.35, 60.7, 30.7, 8.85); ctx.fill();
      ctx.save(); ctx.clip(RINK);
      ctx.fillStyle = "#f2f8fb"; ctx.fillRect(0, 0, 60, 30);
      const line = (d: string, color: string, width: number, dash: number[] = []) => { ctx.strokeStyle = color; ctx.lineWidth = width; ctx.setLineDash(dash); ctx.stroke(new Path2D(d)); ctx.setLineDash([]); };
      line("M4 0v30M56 0v30", "#dc6b80", 0.14);
      line("M21.5 0v30M38.5 0v30", "#4d87c3", 0.35);
      line("M30 0v30", "#dc6b80", 0.16, [0.6, 0.3]);
      const circle = (x: number, y: number, r: number, stroke: string | null, fill: string | null, width = 0.13) => {
        ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2);
        if (fill) { ctx.fillStyle = fill; ctx.fill(); }
        if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = width; ctx.stroke(); }
      };
      circle(30, 15, 4.5, "#4d87c3", null); circle(30, 15, 0.3, null, "#4d87c3");
      for (const x of [10, 50]) for (const y of [8, 22]) {
        circle(x, y, 4.5, "#dc6b80", null, 0.12); circle(x, y, 0.25, "#dc6b80", "#dc6b80", 0.12);
        line(`M${x - 0.8} ${y - 0.5}h-0.7v1h0.7M${x + 0.8} ${y - 0.5}h0.7v1h-0.7`, "#dc6b80", 0.12);
      }
      for (const x of [25, 35]) for (const y of [8, 22]) circle(x, y, 0.22, null, "#dc6b80");
      const crease = new Path2D("M4 13.2a1.8 1.8 0 0 1 0 3.6ZM56 13.2a1.8 1.8 0 0 0 0 3.6Z");
      ctx.fillStyle = "#d2e7f3"; ctx.fill(crease); ctx.strokeStyle = "#dc6b80"; ctx.lineWidth = 0.12; ctx.stroke(crease);
      for (const side of [-1, 1]) {
        const hot = goalFlash && goalFlash.side === side ? goalFlash.a : 0;
        const net = new Path2D(side < 0 ? "M4 14H2.7v2H4" : "M56 14h1.3v2H56");
        if (hot) { ctx.fillStyle = `rgba(250,203,14,${0.35 + 0.6 * hot})`; ctx.fillRect(side < 0 ? 2.7 : 56, 14, 1.3, 2); }
        ctx.strokeStyle = "#c4526a"; ctx.lineWidth = 0.2; ctx.stroke(net);
      }
      ctx.restore();
      ctx.strokeStyle = "#93aebe"; ctx.lineWidth = 0.16; ctx.stroke(RINK);
    }
    function arrowLine(a: Vec, b: Vec, color: string, opts: { dash?: number[]; halo?: boolean; head?: boolean } = {}) {
      rinkUnits();
      const [x1, y1, x2, y2] = [sx(a[0]), sy(a[1]), sx(b[0]), sy(b[1])];
      ctx.lineCap = "round";
      if (opts.halo) { ctx.strokeStyle = "white"; ctx.lineWidth = 0.65; ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke(); }
      ctx.strokeStyle = color; ctx.lineWidth = 0.3; ctx.setLineDash(opts.dash ?? []);
      ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke(); ctx.setLineDash([]);
      if (opts.head !== false && Math.hypot(x2 - x1, y2 - y1) > 0.5) {
        const ang = Math.atan2(y2 - y1, x2 - x1);
        ctx.save(); ctx.translate(x2, y2); ctx.rotate(ang); ctx.fillStyle = color;
        ctx.beginPath(); ctx.moveTo(0.2, 0); ctx.lineTo(-1.6, -0.9); ctx.lineTo(-1.6, 0.9); ctx.closePath(); ctx.fill(); ctx.restore();
      }
    }
    function player(id: string, x: number, y: number, vx: number, vy: number, carrier: boolean) {
      const [no, , side] = info(id);
      rinkUnits();
      ctx.save(); ctx.translate(sx(x), sy(y)); ctx.scale(markerScale, markerScale);
      if (Math.hypot(vx, vy) > .25) {
        ctx.save(); ctx.rotate(Math.atan2(-vy, vx)); ctx.fillStyle = INK; ctx.globalAlpha = 0.55;
        ctx.beginPath(); ctx.moveTo(1.55, 0); ctx.lineTo(1.1, -0.32); ctx.lineTo(1.1, 0.32); ctx.closePath(); ctx.fill(); ctx.restore();
      }
      if (carrier) { ctx.beginPath(); ctx.arc(0, 0, 1.18, 0, Math.PI * 2); ctx.strokeStyle = INK; ctx.lineWidth = 0.15; ctx.stroke(); }
      ctx.beginPath(); ctx.arc(0, 0, 0.86, 0, Math.PI * 2); ctx.fillStyle = teamFill[side]; ctx.fill();
      ctx.strokeStyle = teamTrim[side]; ctx.lineWidth = 0.16; ctx.stroke();
      ctx.restore();
      if (no) {
        pixels(); ctx.fillStyle = "white"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
        ctx.font = `800 ${0.75 * markerScale * u}px Archivo, "Helvetica Neue", Arial, sans-serif`;
        ctx.fillText(no, px(x), py(y) + 0.04 * markerScale * u);
      }
    }
    function puck(p: Vec, v: number) {
      rinkUnits();
      ctx.save(); ctx.translate(sx(p[0]), sy(p[1]));
      ctx.beginPath(); ctx.arc(0, 0, 0.65, 0, Math.PI * 2); ctx.fillStyle = "rgba(255,255,255,.9)"; ctx.fill();
      ctx.beginPath(); ctx.ellipse(0, 0, 0.48, 0.34, 0, 0, Math.PI * 2); ctx.fillStyle = "#111214"; ctx.fill(); ctx.strokeStyle = "white"; ctx.lineWidth = 0.08; ctx.stroke();
      ctx.beginPath(); ctx.ellipse(0, -0.07, 0.3, 0.13, 0, 0, Math.PI * 2); ctx.fillStyle = "#3b4652"; ctx.fill();
      ctx.restore();
      if (v > 3) {
        pixels(); ctx.font = `700 ${Math.max(10, 0.9 * u)}px Archivo, "Helvetica Neue", Arial, sans-serif`;
        ctx.textAlign = "center"; ctx.textBaseline = "top"; ctx.fillStyle = "#243c53";
        ctx.fillText(`${Math.round(v)} km/h`, px(p[0]), py(p[1]) + 0.9 * u);
      }
    }
    function tagAt(p: Vec, text: string) {
      pixels(); ctx.font = `700 ${Math.max(11, 0.85 * u)}px Archivo, "Helvetica Neue", Arial, sans-serif`;
      const tw = ctx.measureText(text).width + 14, th = Math.max(22, 1.5 * u);
      const tx = Math.min(W - tw - 6, px(p[0]) + 12), ty = Math.max(4, py(p[1]) - th - 6);
      ctx.fillStyle = INK; ctx.beginPath(); ctx.roundRect(tx, ty, tw, th, 4); ctx.fill();
      ctx.fillStyle = VOLT; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText(text, tx + tw / 2, ty + th / 2);
    }

    // ---------- Playing back the data (as in the prototype)
    function framesAt(Fr: SceneFrame[], tt: number): Row[] {
      if (tt <= Fr[0][0]) return Fr[0][1];
      for (let i = 1; i < Fr.length; i++) if (tt < Fr[i][0]) {
        const A = Fr[i - 1], B = Fr[i], k = (tt - A[0]) / (B[0] - A[0]), m = new Map(B[1].map((q) => [q[0], q]));
        return A[1].map(([id, x, y]): Row => { const q = m.get(id); return q ? [id, x + (q[1] - x) * k, y + (q[2] - y) * k] : [id, x, y]; });
      }
      return Fr[Fr.length - 1][1];
    }
    function puckAt(P: PuckKey[], tt: number): Vec | null {
      if (tt < P[0][0] - .3 || tt > P[P.length - 1][0] + 1.2) return null;
      if (tt <= P[0][0]) return [P[0][1], P[0][2]];
      for (let i = 1; i < P.length; i++) if (tt < P[i][0]) { const A = P[i - 1], B = P[i], k = (tt - A[0]) / (B[0] - A[0]); return [A[1] + (B[1] - A[1]) * k, A[2] + (B[2] - A[2]) * k]; }
      const Z = P[P.length - 1]; return [Z[1], Z[2]];
    }
    const speed = (P: PuckKey[], tt: number) => { const a = puckAt(P, tt - .2), b = puckAt(P, tt); return a && b && tt <= P[P.length - 1][0] ? Math.hypot(b[0] - a[0], b[1] - a[1]) / .2 * 3.6 : 0; };

    let popupId = 0;
    const timers = new Set<number>();
    function popup(text: string, tone: Tone, anchor: Vec) {
      const id = ++popupId, at = pct(anchor);
      setPopups((list) => [...list.slice(-2), { id, text, tone, left: Math.max(8, Math.min(92, at.left)), top: Math.max(10, Math.min(88, at.top)) }]);
      const timer = window.setTimeout(() => { setPopups((list) => list.filter((p) => p.id !== id)); timers.delete(timer); }, POPUP_MS);
      timers.add(timer);
    }
    const surname = (id: string | null) => (id ? shortName(info(id)[1]) : null);
    function bannerFor(m: PassScene["marks"][number]): [string, Tone] | null {
      const from = surname(m[4]), to = surname(m[5]);
      const who = (label: string, name: string | null) => name ? `${label} · ${name}` : label;
      if (m[1] === "Goal") return [who("Goal", from), "goal"];
      if (m[1] === "Shot") return m[3] === "Saved" ? [who("Great save", from), "info"] : [who("Shot on target", from), "info"];
      if (m[1] === "Pass") return [from && to ? `Clean pass · ${from} → ${to}` : who("Clean pass", from), "volt"];
      return null;
    }
    function fireMarks(sc: PassScene, t0: number, t1: number) {
      for (const m of sc.marks) if (m[0] > t0 && m[0] <= t1) { const b = bannerFor(m), p = puckAt(sc.puck, m[0]); if (b && p) popup(b[0], b[1], p); }
    }

    // ---------- Game mode (state machine as in the prototype)
    let last = performance.now(), raf = 0;
    let gi = 0, gt = 0, pi = 0, gstate: GameState = "lead", drawing = false;
    let mouse: Vec | null = null, userEnd: Vec | null = null, lastDist = 0, lastPts = 0, sceneScore = 0;
    let total = 0, predictions = 0, hudKey = "";
    function startScene(i: number) { gi = i; gt = 0; pi = 0; gstate = "lead"; userEnd = null; mouse = null; drawing = false; sceneScore = 0; setPopups([]); }

    function publish(sc: PassScene) {
      const cl = Math.max(0, Math.min(1200, sc.c0 + gt)), clock = eventClock(cl);
      const score = gt >= sc.goalT ? sc.after : sc.before;
      const P = sc.passes[Math.min(pi, sc.passes.length - 1)];
      const passer = (P.from && info(P.from)[1]) || "A player";
      const key = [gstate, gi, pi, total, predictions, clock, score.Home, score.Away].join("|");
      if (key === hudKey) return;
      hudKey = key;
      setHud({ state: gstate, scene: gi, pass: pi, total, predictions, sceneScore, lastDist, lastPts, clock, score, passer });
    }

    function tick(dt: number) {
      const sc = scenes[gi], P = sc.passes[Math.min(pi, sc.passes.length - 1)], prev = gt;
      if (gstate === "lead" || gstate === "roll") {
        gt += dt;
        if (gstate === "lead" && gt >= P.tf) { gt = P.tf; gstate = "draw"; popup(P.from && surname(P.from) ? `Draw the pass · ${surname(P.from)}` : "Draw the pass", "volt", [P.s[0], P.s[1] - 7]); }
        if (gstate === "roll" && gt >= sc.dur) { gt = sc.dur; gstate = "end"; }
      } else if (gstate === "watch") {
        const nx = sc.passes[pi + 1], stop = Math.min(P.tArr + .25, nx ? nx.tf : Infinity);
        gt += dt; if (gt >= stop) { gt = stop; gstate = "review"; }
      }
      fit();
      if (gstate !== "draw" && gstate !== "review") fireMarks(sc, prev, gt);
      const gf = gt >= sc.goalT - .05 && gt < sc.goalT + 1.6 ? { side: sc.puck[sc.puck.length - 1][1] > 0 ? 1 : -1, a: 1 - Math.max(0, gt - sc.goalT) / 1.6 } : null;
      rink(gf);
      const ps = framesAt(sc.frames, gt), pk = puckAt(sc.puck, gt), tc = Math.min(gt, sc.goalT);
      const pv = new Map(framesAt(sc.frames, Math.max(0, gt - .25)).map((q) => [q[0], q]));
      // Vectors under the players, as the shot trace in the replay.
      if ((gstate === "watch" || gstate === "review") && userEnd) arrowLine(P.s, userEnd, VOLT, { dash: gstate === "watch" ? [0.8, 0.5] : [], halo: true });
      if (gstate === "review") arrowLine(P.s, P.e, teamFill[sc.tm], { halo: true });
      for (const [id, x, y] of ps) {
        const q = pv.get(id);
        player(id, x, y, q ? (x - q[1]) / .25 : 0, q ? (y - q[2]) / .25 : 0, !!pk && Math.hypot(x - pk[0], y - pk[1]) < 2.5);
      }
      if (pk) puck(pk, gstate === "draw" ? 0 : speed(sc.puck, tc));
      if (gstate === "draw") {
        const ph = reducedMotion ? 0.4 : (performance.now() / 1000 % 1.2) / 1.2;
        pixels(); ctx.strokeStyle = `rgba(250,203,14,${1 - ph})`; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(px(P.s[0]), py(P.s[1]), 10 + ph * 26, 0, Math.PI * 2); ctx.stroke();
        if (mouse) {
          arrowLine(P.s, toWorld(mouse[0], mouse[1]), VOLT, { dash: [0.8, 0.5], halo: true, head: false });
          pixels(); ctx.beginPath(); ctx.arc(mouse[0], mouse[1], 6, 0, Math.PI * 2); ctx.fillStyle = VOLT; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 1.5; ctx.stroke();
        }
      }
      if (gstate === "review") {
        rinkUnits(); ctx.beginPath(); ctx.arc(sx(P.s[0]), sy(P.s[1]), 0.35, 0, Math.PI * 2); ctx.fillStyle = "white"; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 0.12; ctx.stroke();
        tagAt(P.e, `${lastDist.toFixed(1)} m off`);
      }
      publish(sc);
    }

    function advance() {
      if (gstate === "review") { pi++; gstate = pi < scenes[gi].passes.length ? "lead" : "roll"; userEnd = null; mouse = null; }
      else if (gstate === "end") startScene((gi + 1) % scenes.length);
    }
    advanceRef.current = advance;
    // Input: drag the vector (or tap)
    const pos = (ev: PointerEvent): Vec => { const r = cv.getBoundingClientRect(); return [ev.clientX - r.left, ev.clientY - r.top]; };
    const onDown = (ev: PointerEvent) => {
      if (gstate === "draw") { drawing = true; mouse = pos(ev); cv.setPointerCapture(ev.pointerId); ev.preventDefault(); }
      else advance();
    };
    const onMove = (ev: PointerEvent) => { if (drawing) mouse = pos(ev); };
    const onUp = (ev: PointerEvent) => {
      if (!drawing) return; drawing = false; mouse = pos(ev);
      const P = scenes[gi].passes[pi];
      userEnd = toWorld(mouse[0], mouse[1]);
      lastDist = Math.hypot(userEnd[0] - P.e[0], userEnd[1] - P.e[1]);
      lastPts = passPoints(lastDist);
      total += lastPts; sceneScore += lastPts; predictions++;
      popup(`+${lastPts} P · ${lastDist.toFixed(1)} m off`, lastPts > 50 ? "volt" : "miss", P.e);
      gstate = "watch";
    };
    const onKey = (ev: KeyboardEvent) => { if ((ev.key === "Enter" || ev.key === " ") && (gstate === "review" || gstate === "end")) { ev.preventDefault(); advance(); } };
    cv.addEventListener("pointerdown", onDown);
    cv.addEventListener("pointermove", onMove);
    cv.addEventListener("pointerup", onUp);
    cv.addEventListener("keydown", onKey);

    function loop(now: number) {
      const dt = Math.min(.1, (now - last) / 1000); last = now;
      cv!.style.touchAction = gstate === "draw" ? "none" : "auto";
      cv!.style.cursor = gstate === "draw" ? "crosshair" : gstate === "review" || gstate === "end" ? "pointer" : "default";
      tick(dt);
      raf = requestAnimationFrame(loop);
    }
    startScene(0);
    raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf);
      timers.forEach((timer) => window.clearTimeout(timer));
      cv.removeEventListener("pointerdown", onDown);
      cv.removeEventListener("pointermove", onMove);
      cv.removeEventListener("pointerup", onUp);
      cv.removeEventListener("keydown", onKey);
    };
  }, [scenes, players, teamFill, teamTrim]);

  if (!scenes.length) {
    return (
      <div className="game-mode-empty" role="status">
        <strong>No game scenes in this recording.</strong>
        <span>Game mode needs goals with two successful passes by the scoring team just before the shot.</span>
      </div>
    );
  }

  const scene = scenes[hud?.scene ?? 0];
  const passCount = scene.passes.length;
  const lastScene = (hud?.scene ?? 0) + 1 >= scenes.length;
  return (
    <div className="game-mode">
      <div className="game-mode-status">
        <span className={`tag game-mode-state is-${hud?.state ?? "lead"}`}>{STATUS[hud?.state ?? "lead"]}</span>
        <span className="tag">Scene {(hud?.scene ?? 0) + 1}/{scenes.length} · Pass {Math.min((hud?.pass ?? 0) + 1, passCount)}/{passCount}</span>
        <span className="tag game-mode-scoreline">{teamCode(nameOf(first))} {hud?.score[first] ?? scene.before[first]}<span>:</span>{hud?.score[second] ?? scene.before[second]} {teamCode(nameOf(second))} · {hud?.clock ?? "—"}</span>
        <span className="game-mode-running"><strong>{hud?.total ?? 0}</strong> P · {hud?.predictions ?? 0} predictions</span>
      </div>
      <div className="replay-ice-wrap game-mode-ice">
        <canvas ref={canvas} tabIndex={0} aria-label="Game mode rink. The scene freezes on each pass: drag from the puck to where the pass goes." />
        {popups.map((p) => <span key={p.id} className={`game-mode-popup is-${p.tone}`} style={{ left: `${p.left}%`, top: `${p.top}%` }} aria-hidden="true">{p.text}</span>)}
      </div>
      <div className="game-mode-panel" aria-live="polite">
        {hud?.state === "draw" ? (
          <div className="game-mode-copy">
            <strong>{hud.passer} has the puck.</strong>
            <span>Where does the pass go? Drag from the puck to the spot the pass ends. Up to 100 points for an exact read.</span>
          </div>
        ) : hud?.state === "review" ? (
          <>
            <div className="game-mode-copy">
              <span className="tag game-mode-grade">Prediction result</span>
              <strong className="game-mode-points">+{hud.lastPts} P</strong>
              <span>Distance error: {hud.lastDist.toFixed(1)} m</span>
              <span className="game-mode-legend"><i className="is-yours" /> Your prediction <i className="is-actual" style={{ background: teamFill[scene.tm] }} /> Actual pass</span>
            </div>
            <div className="game-mode-actions"><button type="button" className="game-mode-primary" onClick={() => advanceRef.current()}>Continue</button></div>
          </>
        ) : hud?.state === "end" ? (
          <>
            <div className="game-mode-copy">
              <span className="tag game-mode-grade">Scene complete</span>
              <strong className="game-mode-points">+{hud.sceneScore} P</strong>
              <span>Total {hud.total} P from {hud.predictions} predictions. Points are not saved yet in this prototype.</span>
            </div>
            <div className="game-mode-actions"><button type="button" className="game-mode-primary" onClick={() => advanceRef.current()}>{lastScene ? "Start again" : "Next scene"}</button></div>
          </>
        ) : (
          <div className="game-mode-copy">
            <strong>{hud?.state === "watch" ? "Watch where the puck really goes." : "Watch the play build up."}</strong>
            <span>The scene freezes on each pass so you can predict it.</span>
          </div>
        )}
      </div>
    </div>
  );
}
