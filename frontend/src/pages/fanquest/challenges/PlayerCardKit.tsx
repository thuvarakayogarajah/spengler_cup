import type { ReactNode } from "react";
import { cardStyle, parsePlayer, teamLook } from "./playerCardLook";
import "./PlayerCardKit.css";

// The look of the player cards (components/PlayerCard.tsx) for the challenges: a card row
// for players (Game Chronicle cards, the shooter after a reveal) and the same frame for panels
// and answer tiles. Team gradient, border in the team colour, stat boxes, outlined card art.

export type CardStat = { label: string; value: ReactNode; title?: string; highlight?: boolean };

/** One player as a card row: number and team, logo, name, then stat boxes. */
export function PlayerRowCard({ team, jersey, name, sub, stats, event, media, className = "", children }: {
  team: string;
  jersey: number | null;
  name: string | null;
  // Second line under the name; the team name by default.
  sub?: string;
  stats: CardStat[];
  // Lets a game style goals and penalties differently.
  event?: string;
  // Shown in place of the team logo, e.g. the player's card.
  media?: ReactNode;
  className?: string;
  children?: ReactNode;
}) {
  const look = teamLook(team);
  const number = jersey ?? "–";
  return <span className={`pk-card ${className}`} data-event={event} style={cardStyle(look)}>
    {/* Big jersey number as card art */}
    <span className="pk-card-art" aria-hidden="true">{number}</span>
    <span className="pk-card-id">
      <span className="pk-card-number">{number}</span>
      <span className="pk-card-short">{look.short}</span>
    </span>
    {media ?? (look.logo && <img src={look.logo} alt="" className="pk-card-logo" />)}
    <span className="pk-card-name">
      <strong>{name ?? team}</strong>
      <span>{sub ?? team}</span>
    </span>
    <span className="pk-card-stats">
      {stats.map((stat) => <span key={stat.label} title={stat.title} data-highlight={stat.highlight || undefined}>
        <span className="pk-card-label">{stat.label}</span>
        <span className="pk-card-value">{stat.value}</span>
      </span>)}
    </span>
    {children}
  </span>;
}

/** The shooter of a scene after the reveal, as a player card. */
export function ShooterCard({ team, shooter, stats }: { team: string | undefined; shooter: string | undefined; stats: CardStat[] }) {
  if (!team && !shooter) return null;
  const { jersey, name } = parsePlayer(shooter);
  return <div className="pk-shooter">
    <p className="pk-shooter-label">Shot by</p>
    <PlayerRowCard team={team ?? "Spengler Cup"} jersey={jersey} name={name} stats={stats} />
  </div>;
}
