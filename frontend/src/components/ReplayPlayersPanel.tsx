import { memo, type ReactNode } from "react";
import InfoQuest from "./InfoQuest";
import type { KnowledgeLevel } from "../lib/fanProfile";
import type { PlayerPosition, ReplayPlayer } from "../replay/api";
import { playerPresentation, selectedReplayPlayer, type ReplayPlayerSelection } from "../replay/players";

type Props = {
  positions: PlayerPosition[];
  players: Map<string, ReplayPlayer>;
  selectedId: string | null;
  onSelect: (id: string) => void;
  homeName: string;
  awayName: string;
  level: KnowledgeLevel;
  // Reserved for real, agreed statistics. The replay does not supply this yet.
  renderExpertDetails?: (selection: ReplayPlayerSelection) => ReactNode;
};

function ReplayPlayersPanel({ positions, players, selectedId, onSelect, homeName, awayName, level, renderExpertDetails }: Props) {
  const selected = selectedReplayPlayer(positions, players, selectedId);
  return <aside className="replay-roster fan-glass" aria-label="Players in selected snapshot">
    <p className="tag replay-eyebrow">The lineup</p>
    <div className="replay-roster-heading"><h2 className="display">Who's on the ice?</h2><InfoQuest topic="rinkMarkers" label="Explain the player circles and list" /></div>
    <p className="replay-roster-intro">Players with recorded positions at this moment. Select a circle or name to highlight the same player in both views.</p>
    {(["Home", "Away"] as const).map((team) => (
      <section key={team} className="replay-team-list">
        <h3><i className={`replay-dot ${team.toLowerCase()}`} />{team === "Home" ? homeName : awayName}</h3>
        <ul>{positions.filter((position) => position.team === team).map((position) => {
          const player = playerPresentation(position.team, players.get(position.id));
          return <li key={position.id}><button type="button" aria-label={player.label} aria-pressed={selectedId === position.id} onClick={() => onSelect(position.id)}><span className={`replay-jersey ${team.toLowerCase()}`}>{player.jerseyNumber ?? "•"}</span><span>{player.name}</span><span aria-hidden="true">↗</span></button></li>;
        })}</ul>
        {!positions.some((position) => position.team === team) && <p className="replay-no-players">No positions in this snapshot.</p>}
      </section>
    ))}
    <div className="replay-selection" aria-live="polite">
      <span className="tag">Selected player</span>
      <strong>{selected?.presentation.name ?? "Your view, your pick."}</strong>
      <p>{selected ? `${selected.position.team === "Home" ? homeName : awayName}${selected.presentation.jerseyNumber != null ? ` · #${selected.presentation.jerseyNumber}` : " · Jersey number unavailable"}` : "Choose a player to highlight their position."}</p>
      {level === "expert" && selected && renderExpertDetails?.(selected)}
    </div>
  </aside>;
}

export default memo(ReplayPlayersPanel);
