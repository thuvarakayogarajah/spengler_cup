import { memo, useEffect, useId, useRef, useState } from "react";
import { rinkPosition, type PlayerPosition, type ReplayPlayer } from "../replay/api";
import type { RinkPoint, ShotTrace } from "../replay/playback";
import { playerPresentation } from "../replay/players";

type Props = {
  positions: PlayerPosition[];
  players: Map<string, ReplayPlayer>;
  selectedId: string | null;
  onSelect: (id: string) => void;
  puck?: RinkPoint | null;
  shot?: ShotTrace | null;
};

function ReplayRink({ positions, players, selectedId, onSelect, puck, shot }: Props) {
  const clipId = useId();
  const arrowId = useId();
  const svg = useRef<SVGSVGElement>(null);
  const [markerScale, setMarkerScale] = useState(1);
  useEffect(() => {
    const element = svg.current;
    if (!element) return;
    // Keep jersey numbers readable when the workspace or rink gets narrower.
    const resize = () => {
      const width = element.getBoundingClientRect().width;
      if (width > 0) setMarkerScale(Math.max(1, 28 * 64 / (width * 1.72)));
    };
    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  const shotStart = shot ? rinkPosition(shot.start.x, shot.start.y) : null;
  const shotEnd = shot ? rinkPosition(shot.end.x, shot.end.y) : null;
  const shotColor = shot?.goal ? "var(--accent-dark, #a66b00)" : shot?.team
    ? `var(--replay-${shot.team.toLowerCase()}-fill, #233d56)` : "#233d56";
  const puckPoint = puck ? rinkPosition(puck.x, puck.y) : null;
  return (
    <svg ref={svg} viewBox="-2 -2 64 34" className="replay-rink" aria-label="Ice rink with recorded player positions">
      <defs>
        <clipPath id={clipId}><rect width="60" height="30" rx="8.5" /></clipPath>
        <marker id={arrowId} markerUnits="userSpaceOnUse" markerWidth="2" markerHeight="2" refX="1.8" refY="1" orient="auto" viewBox="0 0 2 2"><path d="M0 0 2 1 0 2Z" fill={shotColor} /></marker>
      </defs>
      <rect x="-0.35" y="-0.35" width="60.7" height="30.7" rx="8.85" fill="#c4d5df" />
      <g clipPath={`url(#${clipId})`}>
        <rect width="60" height="30" fill="#f2f8fb" />
        <path d="M4 0v30M56 0v30" stroke="#dc6b80" strokeWidth="0.14" />
        <path d="M21.5 0v30M38.5 0v30" stroke="#4d87c3" strokeWidth="0.35" />
        <path d="M30 0v30" stroke="#dc6b80" strokeWidth="0.16" strokeDasharray="0.6 0.3" />
        <circle cx="30" cy="15" r="4.5" fill="none" stroke="#4d87c3" strokeWidth="0.13" />
        <circle cx="30" cy="15" r="0.3" fill="#4d87c3" />
        {[10, 50].flatMap((x) => [8, 22].map((y) => (
          <g key={`${x}-${y}`} fill="none" stroke="#dc6b80" strokeWidth="0.12">
            <circle cx={x} cy={y} r="4.5" /><circle cx={x} cy={y} r="0.25" fill="#dc6b80" />
            <path d={`M${x - 0.8} ${y - 0.5}h-0.7v1h0.7M${x + 0.8} ${y - 0.5}h0.7v1h-0.7`} />
          </g>
        )))}
        {[25, 35].flatMap((x) => [8, 22].map((y) => (
          <circle key={`${x}-${y}`} cx={x} cy={y} r="0.22" fill="#dc6b80" />
        )))}
        <path d="M4 13.2a1.8 1.8 0 0 1 0 3.6ZM56 13.2a1.8 1.8 0 0 0 0 3.6Z" fill="#d2e7f3" stroke="#dc6b80" strokeWidth="0.12" />
        <path d="M4 14H2.7v2H4M56 14h1.3v2H56" fill="none" stroke="#c4526a" strokeWidth="0.2" />
      </g>
      <rect width="60" height="30" rx="8.5" fill="none" stroke="#93aebe" strokeWidth="0.16" />
      {shot && shotStart && shotEnd && (
        <g role="img" aria-label={shot.goal ? "Goal shot path" : "Recorded shot path"} className="replay-shot-trace">
          <title>Recorded shot start to end{shot.goal ? " · Goal" : ""}</title>
          <line x1={shotStart.x} y1={shotStart.y} x2={shotEnd.x} y2={shotEnd.y} stroke="white" strokeWidth="0.65" strokeLinecap="round" />
          <line x1={shotStart.x} y1={shotStart.y} x2={shotEnd.x} y2={shotEnd.y} stroke={shotColor} strokeWidth="0.3" strokeLinecap="round" markerEnd={`url(#${arrowId})`} />
          <circle cx={shotStart.x} cy={shotStart.y} r="0.3" fill="white" stroke={shotColor} strokeWidth="0.15" />
          {shot.goal && <circle cx={shotEnd.x} cy={shotEnd.y} r="1.25" fill="none" stroke="var(--accent-dark, #c68c0a)" strokeWidth="0.25" />}
        </g>
      )}
      {positions.map((position) => {
        const point = rinkPosition(position.x, position.y);
        const player = playerPresentation(position.team, players.get(position.id));
        const selected = selectedId === position.id;
        const side = position.team.toLowerCase();
        const label = player.label;
        return (
          <g
            key={`${position.team}-${position.id}`}
            transform={`translate(${point.x} ${point.y})`}
            role="button"
            tabIndex={0}
            aria-label={label}
            aria-pressed={selected}
            className="replay-marker"
            onClick={() => onSelect(position.id)}
            onKeyDown={(event) => {
              if (event.key === "Enter" || event.key === " ") {
                event.preventDefault();
                onSelect(position.id);
              }
            }}
          >
            <title>{label}</title>
            <g transform={`scale(${markerScale})`}>
              <circle r="1.45" fill="transparent" />
              <circle className="replay-marker-focus" r="1.18" fill="none" stroke="#111f35" strokeWidth="0.15" opacity={selected ? 1 : 0} />
              <circle r="0.86" fill={`var(--replay-${side}-fill, ${position.team === "Home" ? "#1465b8" : "#b63851"})`} stroke={`var(--replay-${side}-trim, #fff)`} strokeWidth="0.16" />
              {player.jerseyNumber != null
                ? <text textAnchor="middle" dy="0.26" fill="white" fontSize="0.75" fontWeight="800">{player.jerseyNumber}</text>
                : <circle r="0.17" fill="white" />}
            </g>
          </g>
        );
      })}
      {puckPoint && (
        <g role="img" aria-label="Puck at recorded event position" transform={`translate(${puckPoint.x} ${puckPoint.y})`} className="replay-puck">
          <title>Puck / recorded event position</title>
          <circle r="0.65" fill="white" fillOpacity="0.9" />
          <ellipse rx="0.48" ry="0.34" fill="#111214" stroke="white" strokeWidth="0.08" />
          <ellipse cy="-0.07" rx="0.3" ry="0.13" fill="#3b4652" />
        </g>
      )}
    </svg>
  );
}

export default memo(ReplayRink);
