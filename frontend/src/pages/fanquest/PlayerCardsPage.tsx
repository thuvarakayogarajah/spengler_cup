import FanQuestLayout from "../../components/FanQuestLayout";
import QuestFooter from "../../components/QuestFooter";
import MatchTabs from "../../components/MatchTabs";
import "./PlayerCardsPage.css";
import { useEffect, useMemo, useState } from "react";
import { type CardTheme, type PlayerStats } from "../../components/PlayerCard";
import CollectedCards from "./CollectedCards";
import { CUP_LOGO, NEUTRAL_THEME, TEAM_IDS, TEAM_THEMES, readFanProfile } from "../../lib/fanProfile";
import { TEAM_SHORT_NAMES } from "../../lib/matchTeams";

/**
 * Hitsch Fan Quest — Players tab inside Match.
 *
 * - Statistics come from GET /api/v1/players (pipeline PlayerStats in PostgreSQL).
 * - The data is the 2025 replay match HC Davos vs. U.S. Collegiate Selects,
 *   so only teams that appear in the API response get a tab.
 * - Players without a shot or assist in that match have no stats row and no row here.
 * - While the API has no data, an empty state explains that players appear once match data is loaded.
 */

type TeamId = "hcd" | "scl" | "man" | "usc" | "fhc" | "ilv";
type Team = CardTheme & { id: TeamId; name: string; sidebar: string; surface: string };

// Same team themes as the other Fan Quest pages.
const TEAMS: Team[] = TEAM_IDS.map((id) => ({
  ...TEAM_THEMES[id], id, short: id.toUpperCase(), logo: `/images/logos/${id}_logo.png`,
}));

const teamByName = (name: string) => TEAMS.find((team) => team.name === name);
const plural = (value: number, word: string) => `${value} ${word}${value === 1 ? "" : "s"}`;

function statLine(player: PlayerStats) {
  if (player.goals || player.assists) return [player.goals ? plural(player.goals, "goal") : "", player.assists ? plural(player.assists, "assist") : ""].filter(Boolean).join(", ");
  return plural(player.shot_attempts, "shot");
}

export default function PlayerCardsPage() {
  const [profile] = useState(readFanProfile);
  const ownTeam = TEAMS.find((team) => team.id === profile.team);
  const fallbackCardTheme = { ...NEUTRAL_THEME, short: "CUP", logo: CUP_LOGO };
  const [apiPlayers, setPlayers] = useState<PlayerStats[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selectedTeam, setSelectedTeam] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    fetch("/api/v1/players")
      .then(async (response) => {
        const payload = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(payload.detail || `Request failed (${response.status})`);
        if (active) setPlayers(payload as PlayerStats[]);
      })
      .catch((reason: Error) => active && setError(reason.message))
      .finally(() => active && setLoading(false));
    return () => { active = false; };
  }, []);

  const players = apiPlayers;
  const empty = !loading && players.length === 0;

  // Only teams that actually have stats get a tab; the fan's own team first.
  const teamNames = useMemo(() => {
    const names = [...new Set(players.map((player) => player.team_name))];
    return names.sort((a, b) => Number(b === ownTeam?.name) - Number(a === ownTeam?.name) || a.localeCompare(b));
  }, [players, ownTeam?.name]);
  const activeTeam = selectedTeam ?? teamNames[0] ?? null;
  const teamPlayers = players.filter((player) => player.team_name === activeTeam);
  const topScorerId = teamPlayers[0]?.points ? teamPlayers[0].player_id : null;

  return (
    <FanQuestLayout profile={profile} pageId="players" pageTitle="Players">
      <div className="rd-page mc-narrow players-page">
        <MatchTabs current="/players" />

        {teamNames.length > 1 && (
          <div className="players-team-filter" role="group" aria-label="Select team">
            {teamNames.map((name) => {
              const team = teamByName(name);
              const active = name === activeTeam;
              const label = team ? TEAM_SHORT_NAMES[team.id] : name;
              return (
                <button key={name} type="button" onClick={() => setSelectedTeam(name)} aria-pressed={active} aria-label={name} title={name} className={active ? "is-active" : undefined}>
                  {team ? <img src={team.logo} alt="" width={26} height={26} /> : <span className="players-team-initial" aria-hidden="true">{name.slice(0, 1)}</span>}
                  {active && <span aria-hidden="true">{label}</span>}
                </button>
              );
            })}
          </div>
        )}

        {loading && <p className="players-status" role="status">Loading players…</p>}
        {empty && (
          <p role="status" className="players-status">
            {error ? `Match data could not be loaded (${error}). Please try again later.` : "No players yet. They appear here once the match data is loaded."}
          </p>
        )}

        {teamPlayers.length > 0 && (
          <ul className="players-list" aria-label={`${activeTeam} players`}>
            {teamPlayers.map((player) => {
              const number = player.jersey_number ?? "–";
              const stats = [
                { label: "Goals", value: player.goals },
                { label: "Assists", value: player.assists },
                { label: "Points", value: player.points },
                { label: "Shots on goal", value: player.shots_on_goal },
                { label: "Shot attempts", value: player.shot_attempts },
                { label: "Expected goals (xG)", value: player.xg_total.toFixed(2) },
              ];
              return (
                <li key={player.player_id}>
                  <details className="players-row">
                    <summary aria-label={`${player.full_name}, number ${number}, ${statLine(player)}${player.player_id === topScorerId ? ", top scorer" : ""}`}>
                      <span className="players-number" aria-hidden="true">{number}</span>
                      <span className="players-name">{player.full_name}</span>
                      <span className="players-meta">{player.player_id === topScorerId ? <b>Top scorer</b> : statLine(player)}</span>
                    </summary>
                    <dl className="players-stats">
                      {stats.map((stat) => <div key={stat.label}><dt>{stat.label}</dt><dd>{stat.value}</dd></div>)}
                    </dl>
                  </details>
                </li>
              );
            })}
          </ul>
        )}

        {teamPlayers.length > 0 && (
          <p className="players-note">
            Stats from the 2025 final, not live. Only players with at least one shot or assist are listed. Tap a player for details.
          </p>
        )}
        <CollectedCards players={players} themeFor={(name) => teamByName(name) ?? fallbackCardTheme} />
      </div>
      <QuestFooter />
    </FanQuestLayout>
  );
}
