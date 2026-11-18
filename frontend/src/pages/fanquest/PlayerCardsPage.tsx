import FanQuestLayout from "../../components/FanQuestLayout";
import QuestFooter from "../../components/QuestFooter";
import "./PlayerCardsPage.css";
import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router";
import PlayerCard, { type CardTheme, type PlayerStats } from "../../components/PlayerCard";
import CollectedCards from "./CollectedCards";
import { CUP_LOGO, NEUTRAL_THEME, TEAM_IDS, TEAM_THEMES, readFanProfile } from "../../lib/fanProfile";
import { fanProfileDestination } from "../../lib/fanProfileNavigation";

/**
 * Hitsch Fan Quest — Player cards.
 *
 * - Statistics come from GET /api/v1/players (pipeline PlayerStats in PostgreSQL).
 * - The data is the 2025 replay match HC Davos vs. U.S. Collegiate Selects,
 *   so only teams that appear in the API response get a tab.
 * - Players without a shot or assist in that match have no stats row and no card.
 * - While the API has no data, an empty state explains that cards appear once match data is loaded.
 */

type TeamId = "hcd" | "scl" | "man" | "usc" | "fhc" | "ilv";
type Team = CardTheme & { id: TeamId; name: string; sidebar: string; surface: string };

// Same team themes as the other Fan Quest pages.
const TEAMS: Team[] = TEAM_IDS.map((id) => ({
  ...TEAM_THEMES[id], id, short: id.toUpperCase(), logo: `/images/logos/${id}_logo.png`,
}));

const teamByName = (name: string) => TEAMS.find((team) => team.name === name);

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
    <FanQuestLayout profile={profile} pageId="players">
        <div className="fanquest-body players-page space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="tag text-[var(--accent-soft)]">PLAYER CARDS · 2025 REPLAY</p>
              <h1 className="display players-heading quest-page-title">Know the faces <span>on the ice.</span></h1>
              <p className="mt-2 max-w-xl text-sm leading-relaxed text-paper/75">
                Every card shows what a player did in the 2025 game HC Davos vs. U.S. Collegiate Selects.
              </p>
            </div>
            <span className="rounded-md border border-white/20 bg-[var(--surface)] px-3 py-2 text-xs font-bold text-paper">2025 MATCH DATA · NOT LIVE</span>
          </div>

          {teamNames.length > 1 && (
            <div className="players-team-filter" role="group" aria-label="Select team">
              {teamNames.map((name) => {
                const team = teamByName(name);
                const active = name === activeTeam;
                return (
                  <button
                    key={name}
                    type="button"
                    onClick={() => setSelectedTeam(name)}
                    aria-pressed={active}
                    className={`flex min-h-11 items-center gap-2 rounded-md border px-3 py-2 text-sm font-bold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)] ${active ? "border-[var(--accent)] bg-[var(--accent)] text-ink" : "border-white/15 bg-white/5 text-paper/75 hover:border-white/30 hover:bg-white/10"}`}
                  >
                    {team && <img src={team.logo} alt="" className="h-6 w-6 rounded bg-white p-0.5 object-contain" />}
                    {name}
                  </button>
                );
              })}
            </div>
          )}

          {loading && <p className="rounded-md border border-white/15 bg-[var(--surface)] p-5 text-sm text-paper/75">Loading player cards…</p>}
          {empty && (
            <p role="status" className="rounded-md border border-white/15 bg-[var(--surface)] p-5 text-sm text-paper/75">
              {error ? `Match data could not be loaded (${error}). Please try again later.` : "No player cards yet. They appear here once the match data is loaded."}
            </p>
          )}

          {teamPlayers.length > 0 && (
            <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 xl:grid-cols-4">
              {teamPlayers.map((player) => {
                const team = teamByName(player.team_name) ?? fallbackCardTheme;
                return (
                  <li key={player.player_id} className="min-w-0">
                    <PlayerCard player={player} theme={team} badge={player.player_id === topScorerId ? "Top scorer" : undefined} />
                  </li>
                );
              })}
            </ul>
          )}

          {teamPlayers.length > 0 && (
            <p className="text-xs leading-relaxed text-paper/75">
              Data note: G = goals, A = assists, PTS = points, SOG = shots on goal, SHOTS = all shot attempts, xG = expected goals. Only players with at least one shot or assist in the 2025 replay match have a card.
            </p>
          )}
          <CollectedCards players={players} themeFor={(name) => teamByName(name) ?? fallbackCardTheme} />
          <Link to={fanProfileDestination(profile)} className="players-back-link">Back to Profile <span aria-hidden="true">→</span></Link>
          <QuestFooter />
        </div>
    </FanQuestLayout>
  );
}
