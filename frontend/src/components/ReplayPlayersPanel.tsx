import { memo } from "react";
import InfoQuest from "./InfoQuest";
import ReplayTeamMark from "./ReplayTeamMark";
import type { PlayerPosition, ReplayPlayer } from "../replay/api";
import { playerPresentation, selectedReplayPlayer } from "../replay/players";

type Props = {
  positions: PlayerPosition[];
  players: Map<string, ReplayPlayer>;
  selectedId: string | null;
  onSelect: (id: string) => void;
  homeName: string;
  awayName: string;
};

function ReplayPlayersPanel({ positions, players, selectedId, onSelect, homeName, awayName }: Props) {
  const selected = selectedReplayPlayer(positions, players, selectedId);
  return <aside className="replay-roster fan-glass" aria-label="Players in selected snapshot">
    <div className="replay-roster-heading"><h2 className="display">On-ice players</h2><InfoQuest topic="rinkMarkers" label="Explain the player circles and list" /></div>
    <p className="replay-roster-intro">Select a name or circle to highlight a player.</p>
    <div className="replay-team-columns">
    {(["Home", "Away"] as const).map((team) => (
      <section key={team} className="replay-team-list">
        <h3><ReplayTeamMark name={team === "Home" ? homeName : awayName} />{team === "Home" ? homeName : awayName}</h3>
        <ul>{positions.filter((position) => position.team === team).map((position) => {
          const player = playerPresentation(position.team, players.get(position.id));
          return <li key={position.id}><button type="button" aria-label={player.label} aria-pressed={selectedId === position.id} onClick={() => onSelect(position.id)}><span className={`replay-jersey ${team.toLowerCase()}`}>{player.jerseyNumber ?? "•"}</span><span>{player.name}</span><span aria-hidden="true">↗</span></button></li>;
        })}</ul>
        {!positions.some((position) => position.team === team) && <p className="replay-no-players">No positions in this snapshot.</p>}
      </section>
    ))}
    </div>
    <section className="replay-selected-player" aria-label="Selected player" aria-live="polite">
      <p className="tag">Selected player</p>
      {selected ? <><h3>{selected.presentation.jerseyNumber != null ? `#${selected.presentation.jerseyNumber} ` : ""}{selected.presentation.name}</h3><p>{selected.position.team === "Home" ? homeName : awayName}</p></> : <p>Select a player on the ice or from the list.</p>}
    </section>
  </aside>;
}

export default memo(ReplayPlayersPanel);
