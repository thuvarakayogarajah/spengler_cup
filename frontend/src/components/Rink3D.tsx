import { memo, useCallback, useEffect, useId, useMemo, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent, type ReactNode } from "react";
import type { PlayerPosition, ReplayPlayer, TeamSide } from "../replay/api";
import type { RinkPoint, ShotTrace } from "../replay/playback";
import { playerPresentation } from "../replay/players";
import {
  circlePoints, createView, discShape, easeInOut, fitScale, lerpCamera, linePath, metreStroke, ORBIT_CAMERA, percentOf, polyPath,
  rinkScene, toRinkMetres, TOP_CAMERA, type Camera, type DiscLook, type ScenePath,
} from "../lib/rinkProjection";
import "./Rink3D.css";

export type RinkCameraMode = "top" | "orbit";
export type RinkCallout = { id: string | number; anchor: RinkPoint; className: string; content: ReactNode };

type Props = {
  positions: PlayerPosition[];
  players: Map<string, ReplayPlayer>;
  selectedId: string | null;
  onSelect: (id: string) => void;
  looks: Record<TeamSide, DiscLook>;
  mode: RinkCameraMode;
  puck?: RinkPoint | null;
  shot?: ShotTrace | null;
  trail?: RinkPoint[];
  callout?: RinkCallout | null;
  children?: ReactNode;
};

type Phase = "top" | "tilt" | "orbit" | "untilt";
type CameraState = { camera: Camera; phase: Phase; progress: number };
/** Tilt from the top camera to the orbit view, and back. */
const TILT_MS = 2500;
const UNTILT_MS = 700;
/** The orbit swings from -62° to -118° and back once every 12 s (cosine, so it eases at both ends). */
const SWING_MS = 12000;
const SWING_DEG = 28;
const DRAG_DEG_PER_PX = 0.3;

function useReducedMotion() {
  const query = "(prefers-reduced-motion: reduce)";
  const [reduced, setReduced] = useState(() => typeof window !== "undefined" && window.matchMedia?.(query).matches === true);
  useEffect(() => {
    const media = window.matchMedia?.(query);
    if (!media) return;
    const update = () => setReduced(media.matches);
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);
  return reduced;
}

/** Top camera while the replay runs; at the end tilt to the orbit view and keep swinging slowly. */
function useRinkCamera(mode: RinkCameraMode, reduced: boolean, visible: boolean) {
  const [state, setState] = useState<CameraState>({ camera: TOP_CAMERA, phase: "top", progress: 1 });
  const live = useRef(state);
  const orbitMs = useRef(0);
  const dragDeg = useRef(0);
  const dragging = useRef(false);
  const commit = useCallback((next: CameraState) => { live.current = next; setState(next); }, []);
  const orbitCamera = useCallback((): Camera => ({
    az: ORBIT_CAMERA.az - (reduced ? 0 : SWING_DEG * (1 - Math.cos(2 * Math.PI * orbitMs.current / SWING_MS))) + dragDeg.current,
    el: ORBIT_CAMERA.el,
  }), [reduced]);

  useEffect(() => {
    const from = live.current;
    if (mode === "top") { orbitMs.current = 0; dragDeg.current = 0; }
    if (reduced) {
      // No animation: jump to the target view on the next frame.
      const jump = requestAnimationFrame(() => commit(mode === "top" ? { camera: TOP_CAMERA, phase: "top", progress: 1 } : { camera: orbitCamera(), phase: "orbit", progress: 1 }));
      return () => cancelAnimationFrame(jump);
    }
    const transition = mode === "top" ? from.phase !== "top" : from.phase !== "orbit";
    if (!transition && (mode === "top" || !visible)) return;
    const target = mode === "top" ? TOP_CAMERA : ORBIT_CAMERA;
    const duration = mode === "top" ? UNTILT_MS : TILT_MS;
    const start = performance.now();
    let last = start;
    let frame = 0;
    const step = (now: number) => {
      const t = transition ? Math.min(1, (now - start) / duration) : 1;
      if (t < 1) {
        const progress = easeInOut(t);
        commit({ camera: lerpCamera(from.camera, target, progress), phase: mode === "top" ? "untilt" : "tilt", progress });
        last = now;
        frame = requestAnimationFrame(step);
        return;
      }
      if (mode === "top") { commit({ camera: TOP_CAMERA, phase: "top", progress: 1 }); return; }
      if (!dragging.current) orbitMs.current += now - last;
      last = now;
      commit({ camera: orbitCamera(), phase: "orbit", progress: 1 });
      // Off screen the orbit pauses; it resumes when the rink scrolls back into view.
      if (visible) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [mode, reduced, visible, commit, orbitCamera]);

  const drag = useCallback((deg: number | null) => {
    dragging.current = deg != null;
    if (deg == null) return;
    dragDeg.current = deg;
    commit({ camera: orbitCamera(), phase: "orbit", progress: 1 });
  }, [commit, orbitCamera]);

  return { ...state, live, dragDeg, drag };
}

function scenePath(path: ScenePath, key: number, paint: Record<string, string>) {
  return <path key={key} d={path.d}
    fill={path.paint ? paint[path.paint] : path.fill ?? "none"} fillOpacity={path.fillOpacity}
    stroke={path.stroke} strokeOpacity={path.strokeOpacity} strokeWidth={path.strokeWidth}
    strokeDasharray={path.dash} strokeLinejoin={path.linejoin} fillRule={path.evenOdd ? "evenodd" : undefined} />;
}

function Rink3D({ positions, players, selectedId, onSelect, looks, mode, puck, shot, trail, callout, children }: Props) {
  const ids = useId().replace(/:/g, "");
  const wrap = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(960);
  const [visible, setVisible] = useState(true);
  const reduced = useReducedMotion();
  const { camera, phase, progress, live, dragDeg, drag } = useRinkCamera(mode, reduced, visible);
  const pointer = useRef<{ id: number; x: number; deg: number; moved: boolean } | null>(null);
  const suppressClick = useRef(false);

  useEffect(() => {
    const element = wrap.current;
    if (!element) return;
    const resize = () => { const next = Math.round(element.getBoundingClientRect().width); if (next > 0) setWidth(next); };
    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(element);
    const io = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting));
    io.observe(element);
    return () => { observer.disconnect(); io.disconnect(); };
  }, []);

  const height = Math.round(width * (width < 640 ? 0.62 : 0.48));
  // Keep the size steady while orbiting: fit the widest angle of the swing once, then ease into it during the tilt.
  const orbitScale = useMemo(() => Math.min(fitScale(ORBIT_CAMERA, width, height), fitScale({ az: -90, el: ORBIT_CAMERA.el }, width, height)), [width, height]);
  const tiltEndScale = useMemo(() => fitScale(ORBIT_CAMERA, width, height), [width, height]);
  const scale = phase === "orbit" ? Math.min(orbitScale, fitScale(camera, width, height))
    : phase === "tilt" ? fitScale(camera, width, height) * (1 + (orbitScale / tiltEndScale - 1) * progress)
    : undefined;
  const view = useMemo(() => createView(camera, width, height, scale), [camera, width, height, scale]);
  const scene = useMemo(() => rinkScene(view), [view]);
  const paint = { ice: `url(#${ids}-ice)`, board: `url(#${ids}-board)`, glass: `url(#${ids}-glass)` };

  const discRadius = Math.max(view.mini ? 1.7 : 2.0, 10 / Math.max(view.ppm, 0.01));
  const tokens = useMemo(() => positions.map((position) => {
    const [x, y] = toRinkMetres(position);
    const shape = discShape(view, x, y, discRadius);
    const player = playerPresentation(position.team, players.get(position.id));
    const ringPath = polyPath(circlePoints(view, x, y, discRadius * 1.32, view.top ? 0 : 0.55, 20));
    return { position, shape, player, ringPath, look: looks[position.team] };
  }).sort((a, b) => b.shape.depth - a.shape.depth), [positions, players, view, discRadius, looks]);

  const overlay = useMemo(() => {
    const at = (point: RinkPoint, z = 0) => { const [x, y] = toRinkMetres(point); return view.project([x, y, z]); };
    const trailPath = trail && trail.length > 1 ? linePath(trail.map((point) => at(point, 0.02))) : null;
    const shotPath = shot ? { start: at(shot.start, 0.02), end: at(shot.end, 0.02) } : null;
    const goalRing = shot?.goal ? polyPath(circlePoints(view, ...toRinkMetres(shot.end), 1.25, 0.02, 20)) : null;
    const puckShape = puck ? { halo: polyPath(circlePoints(view, ...toRinkMetres(puck), 0.75, 0.04, 14)), body: polyPath(circlePoints(view, ...toRinkMetres(puck), 0.42, 0.05, 14)) } : null;
    return { trailPath, shotPath, goalRing, puckShape };
  }, [view, trail, shot, puck]);

  const calloutStyle = useMemo(() => {
    if (!callout) return null;
    const [x, y] = toRinkMetres(callout.anchor);
    return percentOf(view, x, y, view.top ? 0 : 0.55) as CSSProperties;
  }, [callout, view]);

  const shotColor = shot?.goal ? "#C9970A" : "#111214";
  const strokeOf = (m: number) => metreStroke(view, m);

  function onPointerDown(event: ReactPointerEvent<HTMLDivElement>) {
    if (live.current.phase !== "orbit" || event.button !== 0) return;
    pointer.current = { id: event.pointerId, x: event.clientX, deg: dragDeg.current, moved: false };
  }
  function onPointerMove(event: ReactPointerEvent<HTMLDivElement>) {
    const start = pointer.current;
    if (!start || start.id !== event.pointerId) return;
    const dx = event.clientX - start.x;
    if (!start.moved && Math.abs(dx) < 6) return;
    if (!start.moved) { start.moved = true; event.currentTarget.setPointerCapture(event.pointerId); }
    drag(start.deg + dx * DRAG_DEG_PER_PX);
  }
  function onPointerEnd(event: ReactPointerEvent<HTMLDivElement>) {
    const start = pointer.current;
    if (!start || start.id !== event.pointerId) return;
    pointer.current = null;
    if (start.moved) {
      suppressClick.current = true;
      window.setTimeout(() => { suppressClick.current = false; }, 0);
      drag(null);
    }
  }
  const select = (id: string) => { if (!suppressClick.current) onSelect(id); };

  return <div ref={wrap} className={`rink3d is-${phase}`} data-camera={`${camera.az.toFixed(1)} ${camera.el.toFixed(1)}`} onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={onPointerEnd} onPointerCancel={onPointerEnd}>
    <svg viewBox={`0 0 ${width} ${height}`} width="100%" className="rink3d-svg" aria-label={phase === "top" ? "Ice rink from above with recorded player positions" : "Ice rink in an angled view with recorded player positions"}>
      <defs>
        <linearGradient id={`${ids}-ice`} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#F7F9FB" /><stop offset="0.55" stopColor="#E8EEF3" /><stop offset="1" stopColor="#D7E0E8" /></linearGradient>
        <linearGradient id={`${ids}-board`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#FFFFFF" /><stop offset="1" stopColor="#DCE2E8" /></linearGradient>
        <linearGradient id={`${ids}-glass`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#FFFFFF" stopOpacity="0.02" /><stop offset="1" stopColor="#FFFFFF" stopOpacity="0.14" /></linearGradient>
        <marker id={`${ids}-arrow`} markerUnits="userSpaceOnUse" markerWidth="12" markerHeight="12" refX="10" refY="6" orient="auto" viewBox="0 0 12 12"><path d="M0 0 12 6 0 12Z" fill={shotColor} /></marker>
      </defs>
      <g className="rink3d-scene">{scene.under.map((path, index) => scenePath(path, index, paint))}</g>
      <g className="rink3d-scene">
        {overlay.trailPath && <path d={overlay.trailPath} fill="none" stroke="#111214" strokeOpacity="0.7" strokeWidth={strokeOf(0.16)} strokeDasharray={`${strokeOf(0.35).toFixed(1)} ${strokeOf(0.45).toFixed(1)}`} strokeLinecap="round" />}
        {shot && overlay.shotPath && <g role="img" aria-label={shot.goal ? "Goal shot path" : "Recorded shot path"}>
          <title>Recorded shot start to end{shot.goal ? " · Goal" : ""}</title>
          <path d={linePath([overlay.shotPath.start, overlay.shotPath.end])} stroke="#FFFFFF" strokeWidth={strokeOf(0.6)} strokeLinecap="round" />
          <path d={linePath([overlay.shotPath.start, overlay.shotPath.end])} stroke={shotColor} strokeWidth={strokeOf(0.25)} strokeLinecap="round" markerEnd={`url(#${ids}-arrow)`} />
          {overlay.goalRing && <path d={overlay.goalRing} fill="none" stroke="#F2C230" strokeWidth={strokeOf(0.3)} />}
        </g>}
        {overlay.puckShape && <g role="img" aria-label="Puck at recorded event position">
          <title>Puck / recorded event position</title>
          <path d={overlay.puckShape.halo} fill="#FFFFFF" fillOpacity="0.9" />
          <path d={overlay.puckShape.body} fill="#111214" />
        </g>}
      </g>
      {tokens.map(({ position, shape, player, ringPath, look }) => {
        const selected = selectedId === position.id;
        const fontSize = Math.max(9, shape.radiusPx * 0.5);
        return <g key={`${position.team}-${position.id}`} role="button" tabIndex={0} aria-label={player.label} aria-pressed={selected} className="rink3d-disc"
          onClick={() => select(position.id)}
          onKeyDown={(event) => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); onSelect(position.id); } }}>
          <title>{player.label}</title>
          <path d={shape.shadow} fill="#0E1A2A" fillOpacity="0.22" />
          {shape.wall && <path d={shape.wall} fill={look.side} stroke={look.side} strokeWidth="0.5" />}
          <path d={shape.top} fill={look.top} stroke={look.rim} strokeWidth={view.mini ? 1.2 : 1.8} />
          <path d={ringPath} fill="none" stroke="#111214" strokeWidth="2" className="rink3d-disc-ring" opacity={selected ? 1 : 0} />
          <text x={shape.center[0]} y={shape.center[1]} dy="0.35em" textAnchor="middle" fontSize={fontSize} fill={look.text}>{player.jerseyNumber ?? "•"}</text>
        </g>;
      })}
      <g className="rink3d-scene">{scene.over.map((path, index) => scenePath(path, index, paint))}</g>
    </svg>
    {callout && calloutStyle && <span key={callout.id} className={callout.className} style={calloutStyle} aria-hidden="true">{callout.content}</span>}
    {children}
  </div>;
}

export default memo(Rink3D);
