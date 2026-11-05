import { FillText } from "../../components/Motion";
import FanQuestLayout from "../../components/FanQuestLayout";
import { useMemo, useState, type KeyboardEvent } from "react";
import { CUP_LOGO, TEAM_IDS, TEAM_THEMES, readFanProfile, type TeamId } from "../../lib/fanProfile";
import "./LeaderboardPage.css";

/**
 * Hitsch Fan Quest — Leaderboard overview (frontend demo).
 * All fans, scores, and ranks below are GENERATED DEMO DATA, NOT 2025 Wisehockey
 * match data, official Spengler Cup 2026 standings, or live player activity.
 * Replace SAMPLE_FANS / calculated rankings with verified server results later.
 */

type Fan = { id: string; nickname: string; points: number; team: TeamId };

// Keep the existing order: the demo data is deterministically based on this index.
const TEAMS = TEAM_IDS.map((id) => ({
  ...TEAM_THEMES[id], id, short: id.toUpperCase(), logo: `/images/logos/${id}_logo.png`,
}));

// Deterministic sample activity, so every reload gives the same visual demo.
// No fictitious number is presented as an actual player statistic.
const SAMPLE_FANS: Fan[] = TEAMS.flatMap((team, index) => {
  const base = [117, 100, 109, 114, 124, 96][index];
  const numberOfFans = 28 + index * 3;
  return Array.from({ length: numberOfFans }, (_, i) => ({
    id: `${team.id}-${i + 1}`,
    nickname: `${team.short}_PuckFan${String(i + 1).padStart(2, "0")}`,
    points: base + ((i * 17 + index * 13) % 41) - 20 + (i % 4) * 3,
    team: team.id,
  }));
});

const STANDINGS = TEAMS.map((team) => {
  const fans = SAMPLE_FANS.filter((fan) => fan.team === team.id);
  const total = fans.reduce((sum, fan) => sum + fan.points, 0);
  return { team, fans, total, average: total / fans.length };
}).sort((a, b) => b.average - a.average);

function formatPoints(points: number) {
  return points.toFixed(1);
}

export default function LeaderboardPage({ embedded = false }: { embedded?: boolean }) {
  const [profile] = useState(readFanProfile);
  const ownTeam = TEAMS.find((team) => team.id === profile.team);
  const [activeTab, setActiveTab] = useState<"teams" | "fans">("teams");
  const [fansTeam, setFansTeam] = useState<TeamId | "all">("all");

  const ownPlace = STANDINGS.findIndex((entry) => entry.team.id === ownTeam?.id) + 1;
  const topFans = useMemo(
    () => SAMPLE_FANS.filter((fan) => fansTeam === "all" || fan.team === fansTeam)
      .sort((a, b) => b.points - a.points || a.nickname.localeCompare(b.nickname))
      .slice(0, 10),
    [fansTeam]
  );
  const chosenRankingTeam = TEAMS.find((team) => team.id === fansTeam);
  const totalDemoFans = SAMPLE_FANS.length;

  function handleTabKeyDown(event: KeyboardEvent<HTMLButtonElement>) {
    const tabs = ["teams", "fans"] as const;
    const current = tabs.indexOf(activeTab);
    const next = event.key === "Home" ? 0 : event.key === "End" ? 1
      : event.key === "ArrowRight" ? (current + 1) % 2
      : event.key === "ArrowLeft" ? (current + 1) % 2 : null;
    if (next == null) return;
    event.preventDefault();
    setActiveTab(tabs[next]);
    event.currentTarget.parentElement?.querySelectorAll<HTMLButtonElement>('[role="tab"]')[next]?.focus();
  }

  return (
    <FanQuestLayout profile={profile} pageId="leaderboard" pageTitle="Leaderboard" embedded={embedded}>
      <div className="fanquest-body lb-page">
        <header className="lb-intro">
          <div>
            <p className="tag text-[var(--accent-soft)]">FAN DUEL · TEAM & FAN RANKINGS</p>
            <h2 className="fanquest-page-title display"><span>Every</span>{" "}<FillText outline>fan</FillText>{" "}<span className="headline-accent">counts.</span></h2>
            <p className="lb-intro-description">Compete for your team. Every correct answer makes a difference.</p>
            <span className="lb-demo-badge">SIMULATED RANKINGS · DEMO DATA</span>
          </div>
          <img
            src={`/images/mascots/${profile.team ?? "cup"}_mascot6.png`}
            alt={ownTeam ? `Hitsch wearing ${ownTeam.name} colours` : "Hitsch, the neutral Spengler Cup mascot"}
            className={`lb-mascot ${profile.team ? "" : "mix-blend-lighten"}`}
            onError={(event) => {
              const image = event.currentTarget;
              const fallback = "/images/mascots/cup_mascot6.png";
              if (!image.src.endsWith(fallback)) image.src = fallback;
            }}
          />
        </header>

        <div className="lb-stats">
          <article className="lb-stat fan-glass">
            <h3>Leading Fan Team</h3>
            <div className="lb-stat-content">
              <img src={STANDINGS[0].team.logo} alt="" className="lb-logo" />
              <div><p className="lb-stat-value">{STANDINGS[0].team.name}</p><p className="lb-stat-detail">{formatPoints(STANDINGS[0].average)} avg pts</p></div>
            </div>
          </article>
          <article className="lb-stat fan-glass">
            <h3>Your Fan Team</h3>
            <div className="lb-stat-content">
              <img src={ownTeam?.logo ?? CUP_LOGO} alt="" className={`lb-logo ${ownTeam ? "" : "lb-neutral-logo"}`} />
              <div><p className="lb-stat-value">{ownTeam?.name ?? "No team selected"}</p><p className="lb-stat-detail">{ownTeam ? `#${ownPlace} in demo standings` : "Set up your fan profile to choose a team."}</p></div>
            </div>
          </article>
          <article className="lb-stat fan-glass">
            <h3>Your Player Ranking</h3>
            <p className="lb-stat-value lb-unranked">Not ranked</p>
            <p className="lb-stat-detail">Guest profiles do not appear in the sample standings.</p>
          </article>
        </div>

        <div className="lb-rankings fan-glass">
          <div className="lb-tablist" role="tablist" aria-label="Leaderboard rankings">
            {(["teams", "fans"] as const).map((tab) => <button
              key={tab} type="button" role="tab" id={`lb-tab-${tab}`} aria-controls={`lb-panel-${tab}`}
              aria-selected={activeTab === tab} tabIndex={activeTab === tab ? 0 : -1}
              onClick={() => setActiveTab(tab)} onKeyDown={handleTabKeyDown}
            >{tab === "teams" ? "Team Rankings" : "Fan Rankings"}</button>)}
          </div>

          <section className="lb-panel" id="lb-panel-teams" role="tabpanel" aria-labelledby="lb-tab-teams" hidden={activeTab !== "teams"} tabIndex={0}>
            <div className="lb-panel-heading">
              <div><h3>Fan Duel standings</h3>
                <details className="lb-scoring lb-scoring-inline">
                  <summary><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="M12 11v5M12 7h.01" /></svg>How scoring works</summary>
                  <p>Add each participating fan's points, then divide by the number of active fans on that team. All example scores shown here are generated for UI testing; real rankings will require a backend.</p>
                </details>
              </div>
              <span className="lb-sample-label">{totalDemoFans} simulated fans</span>
            </div>
            <table className="lb-table lb-team-table">
              <caption className="sr-only">All six fan teams ranked by average demo points per active fan.</caption>
              <thead><tr>
                <th scope="col" className="lb-rank-col">Rank</th><th scope="col">Team</th>
                <th scope="col" className="lb-fans-col">Active fans</th><th scope="col" className="lb-points-col" title="Average points per active fan">Avg pts<span className="sr-only"> per active fan</span></th>
              </tr></thead>
              <tbody>{STANDINGS.map(({ team, fans, average }, rank) => {
                const yourTeam = ownTeam?.id === team.id;
                return <tr key={team.id} data-podium={rank < 3 ? rank + 1 : undefined} className={yourTeam ? "lb-own-team" : undefined} aria-current={yourTeam ? "true" : undefined}>
                  <td className="lb-rank">#{rank + 1}</td>
                  <th scope="row"><div className="lb-team-identity">
                    <img src={team.logo} alt="" className="lb-logo" />
                    <div><span className="lb-team-name">{team.name}</span>{yourTeam && <span className="lb-your-team">Your team</span>}<span className="lb-mobile-fans">{fans.length} simulated active fans</span></div>
                  </div></th>
                  <td className="lb-fans-col lb-active-fans">{fans.length}</td><td className="lb-points">{formatPoints(average)}</td>
                </tr>;
              })}</tbody>
            </table>
          </section>

          <section className="lb-panel" id="lb-panel-fans" role="tabpanel" aria-labelledby="lb-tab-fans" hidden={activeTab !== "fans"} tabIndex={0}>
            <div className="lb-panel-heading lb-fan-heading">
              <div><h3>Top 10 fans</h3><p>Select a team logo to filter. Select it again to show all teams.</p></div>
              <div className="lb-team-filter" role="group" aria-label="Filter fan rankings by team">
                {TEAMS.map((team) => <button
                  key={team.id} type="button" aria-label={team.name} title={team.name}
                  aria-pressed={fansTeam === team.id}
                  onClick={() => setFansTeam((current) => current === team.id ? "all" : team.id)}
                ><img src={team.logo} alt="" /></button>)}
              </div>
            </div>
            <div className="lb-fan-context">
              <img src={chosenRankingTeam?.logo ?? "/images/background/spengler_cup_black.png"} alt="" className="lb-logo" />
              <span>{chosenRankingTeam?.name ?? "Overall ranking · All teams"}<small>Top 10 · demo points</small></span>
              <span className="lb-sample-label">SAMPLE FAN ACCOUNTS</span>
            </div>
            <table className="lb-table lb-fan-table">
              <caption className="sr-only">Top 10 sample fan accounts for {chosenRankingTeam?.name ?? "all teams"}, ordered by points and then nickname.</caption>
              <thead><tr><th scope="col" className="lb-rank-col">Rank</th><th scope="col">Fan nickname</th><th scope="col" className="lb-fan-team-col">Team</th><th scope="col" className="lb-points-col">Points</th></tr></thead>
              <tbody>{topFans.map((fan, rank) => {
                const team = TEAMS.find((entry) => entry.id === fan.team)!;
                return <tr key={fan.id} data-podium={rank < 3 ? rank + 1 : undefined}>
                  <td className="lb-rank">#{rank + 1}</td>
                  <th scope="row" className="lb-fan-name">{fan.nickname}<span className="lb-fan-mobile-team"><img src={team.logo} alt="" />{team.name}</span></th>
                  <td className="lb-fan-team-col"><div className="lb-fan-team"><img src={team.logo} alt="" className="lb-logo" /><span>{team.name}</span></div></td>
                  <td className="lb-points">{fan.points}</td>
                </tr>;
              })}</tbody>
            </table>
          </section>
        </div>
      </div>
    </FanQuestLayout>
  );
}
