import FanQuestLayout from "../../components/FanQuestLayout";
import QuestFooter from "../../components/QuestFooter";
import { useMemo, useState } from "react";
import { Link } from "react-router";
import { TEAM_THEMES, readFanProfile, type TeamId } from "../../lib/fanProfile";
import { SAMPLE_FANS, STANDINGS, TEAMS } from "../../lib/leaderboardDemo";
import { CHALLENGES, MAX_POINTS } from "../../lib/challengeCatalog";
import { useSignedIn } from "../../lib/useSignedIn";
import { useFanProgress } from "../../lib/fanPoints";
import "./LeaderboardPage.css";

type View = "fans" | "teams";
type Entry = { id: string; name: string; logo: string; team: string; teamShort: string; count: number; points: string; mine?: boolean };

const ordinal = (n: number) => `${n}${n % 100 >= 11 && n % 100 <= 13 ? "th" : ["th", "st", "nd", "rd"][n % 10] ?? "th"}`;
const loginPath = `/register?mode=login&next=${encodeURIComponent("/challenges?tab=leaderboard")}`;
const TEAM_LOGO = Object.fromEntries(TEAMS.map((team) => [team.id, team.logo])) as Record<TeamId, string>;

export default function LeaderboardPage({ embedded = false }: { embedded?: boolean }) {
  const [profile] = useState(readFanProfile);
  const signedIn = useSignedIn();
  const { progress } = useFanProgress();
  const [view, setView] = useState<View>("fans");
  const [fansTeam, setFansTeam] = useState<TeamId | "all">("all");

  const entries: Entry[] = useMemo(() => view === "teams"
    ? STANDINGS.map(({ team, fans, average }) => ({
      id: team.id, name: team.name, logo: team.logo, team: team.name, teamShort: team.short,
      count: fans.length, points: average.toFixed(1), mine: team.id === profile.team,
    }))
    : SAMPLE_FANS
      .filter((fan) => fansTeam === "all" || fan.team === fansTeam)
      .sort((a, b) => b.points - a.points || a.nickname.localeCompare(b.nickname))
      .slice(0, 10)
      .map((fan) => ({
        id: fan.id, name: fan.nickname, logo: TEAM_LOGO[fan.team], team: TEAM_THEMES[fan.team].name, teamShort: fan.team.toUpperCase(),
        // Demo only: a made-up but stable count of played challenges for each sample fan.
        count: 9 + (Number(fan.id.split("-")[1]) * 7 + fan.points) % 8, points: String(fan.points),
      })), [view, fansTeam, profile.team]);

  const podium = entries.slice(0, 3);
  const rest = entries.slice(3);
  const myPoints = signedIn && progress ? progress.total_points : null;
  // Where the fan's real points would land among the sample fans (they are not part of the demo data).
  const myPlace = myPoints == null ? null : SAMPLE_FANS.filter((fan) => fan.points > myPoints).length + 1;
  const topTen = [...SAMPLE_FANS].sort((a, b) => b.points - a.points)[9]?.points ?? 0;
  const myTeam = profile.team ? TEAM_THEMES[profile.team].name : null;

  return <FanQuestLayout profile={profile} pageId="leaderboard" embedded={embedded}>
    <div className="rd-page lb">
      <div className="rd-two-col">
        <section className="lb-main" aria-labelledby="lb-title">
          <div className="lb-head">
            <div>
              <h1 id="lb-title" className="rd-title lb-title">Ranking</h1>
              <p className="rd-sub">Demo ranking with sample fans · {view === "teams" ? "average points per fan" : "top 10"}</p>
            </div>
            <div className="rd-segmented lb-switch" role="tablist" aria-label="Rank by">
              {(["fans", "teams"] as const).map((id) => <button type="button" key={id} role="tab" aria-selected={view === id} aria-controls="lb-board" onClick={() => setView(id)}>{id === "fans" ? "Fans" : "Teams"}</button>)}
            </div>
          </div>

          <div id="lb-board" role="tabpanel" aria-label={view === "fans" ? "Fan ranking" : "Team ranking"}>
            {view === "fans" && <label className="lb-filter">
              <span>Team</span>
              <select value={fansTeam} onChange={(event) => setFansTeam(event.target.value as TeamId | "all")}>
                <option value="all">All teams</option>
                {TEAMS.map((team) => <option key={team.id} value={team.id}>{team.name}</option>)}
              </select>
            </label>}

            <ol className="lb-podium" aria-label="Top three">
              {podium.map((entry, index) => <li key={entry.id} className={`lb-step lb-step-${index + 1}`} data-mine={entry.mine || undefined}>
                <span className="lb-avatar"><img src={entry.logo} alt="" /></span>
                <span className="lb-step-name" title={entry.name}>{entry.name}</span>
                <span className="lb-step-block">
                  <span className="lb-step-rank"><span className="sr-only">Rank </span>{index + 1}</span>
                  <span className="lb-step-points">{entry.points}<span className="sr-only">{view === "teams" ? " average points" : " points"}</span></span>
                </span>
              </li>)}
            </ol>

            <table className="lb-table">
              <caption className="sr-only">{view === "teams" ? "Teams ranked by average sample points per participating fan." : `Sample fans ${fansTeam === "all" ? "across all teams" : `of ${TEAM_THEMES[fansTeam].name}`}, ranks 4 to 10. Not real accounts.`}</caption>
              <thead><tr>
                <th scope="col">#</th>
                <th scope="col">{view === "teams" ? "Team" : "Fan"}</th>
                {view === "fans" && <th scope="col">Team</th>}
                <th scope="col" className="lb-col-count">{view === "teams" ? "Fans" : "Challenges"}</th>
                <th scope="col">{view === "teams" ? "Avg points" : "Points"}</th>
              </tr></thead>
              <tbody>{rest.map((entry, index) => <tr key={entry.id} data-mine={entry.mine || undefined}>
                <td>{index + 4}</td>
                <th scope="row">{entry.name}{entry.mine && <span className="lb-you-tag"> · your team</span>}</th>
                {view === "fans" && <td><span className="lb-team-full">{entry.team}</span><abbr className="lb-team-short" title={entry.team}>{entry.teamShort}</abbr></td>}
                <td className="lb-col-count">{entry.count}</td>
                <td>{entry.points}</td>
              </tr>)}</tbody>
            </table>
          </div>

          {/* Phones show the fan's own line under the table; wide screens use the side panel. */}
          <div className="lb-you">
            {myPlace != null
              ? <p className="lb-you-row"><span>{myPlace}</span><strong>You · {profile.nickname}</strong><span>{profile.team?.toUpperCase() ?? ""}</span><span>{myPoints}</span></p>
              : <p className="lb-you-hint">{signedIn ? "Loading your place…" : <><Link className="rd-link" to={loginPath}>Log in</Link> to see your place.</>}</p>}
          </div>
        </section>

        <aside className="lb-side" aria-label="Your place and open challenges">
          <section className="rd-panel lb-place" aria-labelledby="lb-place-title">
            <h2 id="lb-place-title" className="lb-place-label">Your place</h2>
            {myPlace != null && myPoints != null ? <>
              <p className="lb-place-value"><strong>{ordinal(myPlace)}</strong><span>{profile.nickname}{myTeam ? ` · ${myTeam}` : ""}</span></p>
              <div className="lb-bar" role="progressbar" aria-label="Points towards the top 10" aria-valuemin={0} aria-valuemax={topTen} aria-valuenow={Math.min(myPoints, topTen)}><span style={{ width: `${Math.min(100, topTen ? myPoints / topTen * 100 : 0)}%` }} /></div>
              <p className="lb-place-foot"><span>{myPoints} points</span><span>{myPoints >= topTen ? "In the top 10" : `${topTen - myPoints} to the top 10`}</span></p>
              <p className="lb-place-note">Compared with the sample fans.</p>
            </> : <p className="lb-place-guest">{signedIn ? "Loading your points…" : <><Link className="rd-link" to={loginPath}>Log in</Link> to play and get a place in the ranking.</>}</p>}
          </section>

          <section className="lb-open" aria-labelledby="lb-open-title">
            <h2 id="lb-open-title" className="rd-section-title">Open now</h2>
            <ul>{CHALLENGES.slice(0, 3).map((challenge) => <li key={challenge.id}>
              <Link to={`/challenges/${challenge.id}`} className="rd-row lb-open-row">
                <span className="rd-row-main"><span className="rd-row-title">{challenge.title}</span><span className="rd-row-meta">{challenge.when}</span></span>
                <span className="rd-points-plus" aria-label={`Up to ${MAX_POINTS[challenge.id]} points`}>+{MAX_POINTS[challenge.id]}</span>
              </Link>
            </li>)}</ul>
            <Link to="/challenges" className="rd-link lb-all">All challenges</Link>
          </section>
        </aside>
      </div>
    </div>
    {!embedded && <QuestFooter />}
  </FanQuestLayout>;
}
