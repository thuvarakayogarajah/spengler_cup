import { memo } from "react";
import InfoQuest from "./InfoQuest";
import ReplayTeamMark from "./ReplayTeamMark";
import type { PlayerPosition, ReplayPlayer } from "../replay/api";
import { playerPresentation, selectedReplayPlayer } from "../replay/players";
import { teamDisplayName } from "../lib/matchTeams";
import { displaySides } from "../replay/displayOrder";
import { discLook } from "../lib/rinkProjection";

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
  // Jersey badges wear the team's colours, the same as the discs on the rink.
  const jersey = (team: "Home" | "Away") => {
    const look = discLook(team === "Home" ? homeName : awayName, team);
    return { background: look.top, boxShadow: `inset 0 0 0 2px ${look.rim}`, color: look.text };
  };
  return <section className="replay-roster" aria-label="Players in selected snapshot">
    <div className="replay-roster-heading"><h2>On the ice</h2><InfoQuest topic="rinkMarkers" label="Explain the player circles and list" /></div>
    <p className="replay-roster-intro">Select a player here or on the rink to highlight them.</p>
    <div className="replay-team-columns">
    {displaySides(awayName).map((team) => (
      <section key={team} className="replay-team-list">
        <h3><ReplayTeamMark name={team === "Home" ? homeName : awayName} size={22} />{teamDisplayName(team === "Home" ? homeName : awayName)}</h3>
        <ul>{positions.filter((position) => position.team === team).map((position) => {
          const player = playerPresentation(position.team, players.get(position.id));
          return <li key={position.id}><button type="button" aria-label={player.label} aria-pressed={selectedId === position.id} onClick={() => onSelect(position.id)}><span className="replay-jersey" style={jersey(team)}>{player.jerseyNumber ?? "•"}</span><span>{player.name}</span></button></li>;
        })}</ul>
        {!positions.some((position) => position.team === team) && <p className="replay-no-players">No positions in this snapshot.</p>}
      </section>
    ))}
    </div>
    <section className="replay-selected-player" aria-label="Selected player" aria-live="polite">
      {selected
        ? <p><b>{selected.presentation.jerseyNumber != null ? `#${selected.presentation.jerseyNumber} ` : ""}{selected.presentation.name}</b> · {teamDisplayName(selected.position.team === "Home" ? homeName : awayName)}</p>
        : <p>No player selected.</p>}
    </section>
  </section>;
}

export default memo(ReplayPlayersPanel);
