import QuestPhoto from "../../components/QuestPhoto";
import FanQuestLayout from "../../components/FanQuestLayout";
import QuestFooter from "../../components/QuestFooter";
import { useMemo, useState } from "react";
import { Link } from "react-router";
import { TEAM_THEMES, readFanProfile, type TeamId } from "../../lib/fanProfile";
import { SAMPLE_FANS, STANDINGS, TEAMS } from "../../lib/leaderboardDemo";
import "./LeaderboardPage.css";

export default function LeaderboardPage({ embedded = false }: { embedded?: boolean }) {
  const [profile] = useState(readFanProfile);
  const [fansTeam, setFansTeam] = useState<TeamId | "all">("all");
  const topFans = useMemo(() => SAMPLE_FANS
    .filter((fan) => fansTeam === "all" || fan.team === fansTeam)
    .sort((a, b) => b.points - a.points || a.nickname.localeCompare(b.nickname))
    .slice(0, 5), [fansTeam]);

  return <FanQuestLayout profile={profile} pageId="leaderboard" embedded={embedded}>
    <div className="fanquest-body lb-page">
      {!embedded && <h1 className="display lb-title quest-page-title">Every fan <span>counts.</span></h1>}
      <div className="lb-rankings-grid">
        <section className="lb-fan-ranking" aria-labelledby="lb-fan-heading">
          <div className="lb-ranking-heading">
            <h2 id="lb-fan-heading" className="display">Fan ranking</h2>
            <div className="lb-ranking-controls">
              <span className="lb-demo-label">Demo rankings</span>
              <span className="lb-filter-context" role="status">{fansTeam === "all" ? "All teams" : TEAM_THEMES[fansTeam].name}</span>
            </div>
          </div>
          <div className="lb-team-filter" role="group" aria-label="Filter fan ranking by team">
            {TEAMS.map((team) => <button type="button" key={team.id} aria-label={team.name} title={team.name} aria-pressed={fansTeam === team.id} onClick={() => setFansTeam((current) => current === team.id ? "all" : team.id)}>
              <img src={team.logo} alt="" /><span>{team.name}</span>
            </button>)}
          </div>
          <table className="lb-fan-table">
            <caption className="sr-only">Top five simulated fans {fansTeam === "all" ? "across all teams" : `for ${TEAM_THEMES[fansTeam].name}`}. These are sample accounts, not real player rankings.</caption>
            <thead><tr><th scope="col">Rank</th><th scope="col">Fan</th><th scope="col">Team</th><th scope="col">Points</th></tr></thead>
            <tbody>{topFans.map((fan, index) => <tr key={fan.id}>
              <td>{String(index + 1).padStart(2, "0")}</td>
              <th scope="row">{fan.nickname}</th>
              <td><abbr title={TEAM_THEMES[fan.team].name}>{fan.team.toUpperCase()}</abbr></td>
              <td>{fan.points}</td>
            </tr>)}</tbody>
          </table>
          <p className="lb-demo-note">Top 5 · Sample fans and scores. Your account is not included in these demo rankings.</p>
        </section>
        <section className="lb-team-ranking" aria-labelledby="lb-team-heading">
          <h2 id="lb-team-heading" className="display">Team ranking</h2>
          <p className="lb-team-explainer">Ranked by average points per participating fan.</p>
          <ol className="lb-team-list">
            {STANDINGS.map(({ team, average }, index) => <li key={team.id} className={team.id === profile.team ? "lb-selected-team" : undefined}>
              <span className="sr-only">Rank {index + 1}: </span>
              <img src={team.logo} alt="" />
              <abbr title={team.name}>{team.short}</abbr>
              <span className="lb-team-bar" aria-hidden="true"><span style={{ width: `${average / STANDINGS[0].average * 100}%` }} /></span>
              <strong>{average.toFixed(1)}<span className="sr-only"> average demo points{team.id === profile.team ? ", your team" : ""}</span></strong>
            </li>)}
          </ol>
        </section>
      </div>
      <section className="lb-banner" aria-label="Join the challenges">
        <QuestPhoto team={profile.team} kind="leaderboard-banner" alt="" />
        <div><h2 className="display">Your calls. Your team.</h2><Link to="/challenges" className="lb-banner-cta">Play a challenge</Link></div>
      </section>
      {!embedded && <QuestFooter />}
    </div>
  </FanQuestLayout>;
}
