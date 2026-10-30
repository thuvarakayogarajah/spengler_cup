import { useId } from "react";
import { rinkPosition, type PlayerPosition, type ReplayPlayer } from "../replay/api";

type Props = {
  positions: PlayerPosition[];
  players: Map<string, ReplayPlayer>;
  selectedId: string | null;
  onSelect: (id: string) => void;
};

export default function ReplayRink({ positions, players, selectedId, onSelect }: Props) {
  const clipId = useId();
  return (
    <svg viewBox="-2 -2 64 34" className="replay-rink" aria-label="Ice rink with recorded player positions">
      <defs><clipPath id={clipId}><rect width="60" height="30" rx="8.5" /></clipPath></defs>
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
      {positions.map((position) => {
        const point = rinkPosition(position.x, position.y);
        const player = players.get(position.id);
        const selected = selectedId === position.id;
        const side = position.team.toLowerCase();
        const label = `${player?.full_name || `${position.team} player`}${player?.jersey_number != null ? `, number ${player.jersey_number}` : ""}`;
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
            <circle r="1.45" fill="transparent" />
            <circle className="replay-marker-focus" r="1.18" fill="none" stroke="#111f35" strokeWidth="0.15" opacity={selected ? 1 : 0} />
            <circle r="0.86" fill={`var(--replay-${side}-fill, ${position.team === "Home" ? "#1465b8" : "#b63851"})`} stroke={`var(--replay-${side}-trim, #fff)`} strokeWidth="0.16" />
            {player?.jersey_number != null
              ? <text textAnchor="middle" dy="0.26" fill="white" fontSize="0.75" fontWeight="800">{player.jersey_number}</text>
              : <circle r="0.17" fill="white" />}
          </g>
        );
      })}
    </svg>
  );
}
