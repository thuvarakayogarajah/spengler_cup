import QuestPhoto from "../../components/QuestPhoto";
import FanQuestLayout from "../../components/FanQuestLayout";
import QuestFooter from "../../components/QuestFooter";
import { useEffect, useState } from "react";
import { Link } from "react-router";
import { readFanProfile, type TeamId } from "../../lib/fanProfile";
import { request } from "../../lib/fanApi";
import { useSignedIn } from "../../lib/useSignedIn";
import { TEAMS, teamByName } from "../../lib/leaderboardTeams";
import "./LeaderboardPage.css";

// Real rankings from the API. Equal points share a place (1, 2, 2, 4); "tied" marks it, shown
// by the same number repeated (1, 2, 2, 4). The signed-in fan always sees their own place, also when they are not in the top ten.

type TopFan = { nickname: string; team: string; points: number; place: number; tied: boolean };
type TeamRow = { team: string; participants: number; avg_points: number; place: number; tied: boolean };
type Standing = { place: number; tied: boolean; of: number; ahead: { place: number; points_needed: number } | null };
type Me = { nickname: string; team: string; points: number; overall: Standing; in_team: Standing };
// undefined while loading, null when it could not be loaded.
type Loaded<T> = T | null | undefined;
// Why there is no own standing: a guest, or an account whose email is not verified yet.
type NoStanding = "guest" | "unverified";

const placeLabel = (place: number) => String(place);

export default function LeaderboardPage({ embedded = false }: { embedded?: boolean }) {
  const [profile] = useState(readFanProfile);
  const signedIn = useSignedIn();
  const [fansTeam, setFansTeam] = useState<TeamId | "all">("all");
  const [top, setTop] = useState<Loaded<TopFan[]>>(undefined);
  const [teams, setTeams] = useState<Loaded<TeamRow[]>>(undefined);
  const [me, setMe] = useState<Loaded<Me | NoStanding>>(undefined);
  const [attempt, setAttempt] = useState(0);
  const filterName = fansTeam === "all" ? null : TEAMS.find((team) => team.id === fansTeam)!.name;

  useEffect(() => {
    let active = true;
    setTop(undefined);
    request<TopFan[]>(filterName ? `/api/v1/leaderboard/teams/${encodeURIComponent(filterName)}/top` : "/api/v1/leaderboard/fans/top")
      .then((rows) => { if (active) setTop(rows); })
      .catch(() => { if (active) setTop(null); });
    return () => { active = false; };
  }, [filterName, attempt]);

  useEffect(() => {
    let active = true;
    request<TeamRow[]>("/api/v1/leaderboard/teams")
      .then((rows) => { if (active) setTeams(rows); })
      .catch(() => { if (active) setTeams(null); });
    return () => { active = false; };
  }, [attempt]);

  useEffect(() => {
    let active = true;
    if (!signedIn) { setMe("guest"); return; }
    request<Me>("/api/v1/leaderboard/me")
      .then((row) => { if (active) setMe(row); })
      .catch((cause: { status?: number }) => {
        if (!active) return;
        setMe(cause.status === 401 ? "guest" : cause.status === 403 ? "unverified" : null);
      });
    return () => { active = false; };
  }, [signedIn, attempt]);

  const mine = me && typeof me === "object" ? me : null;
  const isMe = (fan: TopFan) => !!mine && fan.nickname === mine.nickname && fan.team === mine.team;
  // My place in the list being shown: overall, in my team, or none when another team is filtered.
  const myStanding = !mine ? null : fansTeam === "all" ? mine.overall : filterName === mine.team ? mine.in_team : null;
  const meInList = !!top?.some(isMe);
  const best = Math.max(1, ...(teams ?? []).map((row) => Number(row.avg_points)));

  return <FanQuestLayout profile={profile} pageId="leaderboard" embedded={embedded}>
    <div className="fanquest-body lb-page">
      {!embedded && <h1 className="display lb-title quest-page-title">Every fan <span>counts.</span></h1>}
      <div className="lb-rankings-grid">
        <section className="lb-fan-ranking" aria-labelledby="lb-fan-heading">
          <div className="lb-ranking-heading">
            <h2 id="lb-fan-heading" className="display">Fan ranking</h2>
            <span className="lb-filter-context" role="status">{filterName ?? "All teams"}</span>
          </div>
          <div className="lb-team-filter" role="group" aria-label="Filter fan ranking by team">
            {TEAMS.map((team) => <button type="button" key={team.id} aria-label={team.name} title={team.name} aria-pressed={fansTeam === team.id} onClick={() => setFansTeam((current) => current === team.id ? "all" : team.id)}>
              <img src={team.logo} alt="" /><span>{team.name}</span>
            </button>)}
          </div>

          {top === undefined ? <div className="lb-loading" aria-label="Loading the fan ranking" />
            : top === null ? <LoadError onRetry={() => setAttempt((value) => value + 1)} />
            : top.length === 0 ? <p className="lb-empty">No points yet{filterName ? ` for ${filterName}` : ""}. Play a challenge to open the ranking.</p>
            : <table className="lb-fan-table">
              <caption className="sr-only">Top {top.length} fans {filterName ? `of ${filterName}` : "across all teams"}. Equal points share a place.</caption>
              <thead><tr><th scope="col">Place</th><th scope="col">Fan</th><th scope="col">Team</th><th scope="col">Points</th></tr></thead>
              <tbody>{top.map((fan) => <tr key={`${fan.team}|${fan.nickname}|${fan.place}`} data-me={isMe(fan) || undefined}>
                <td>{placeLabel(fan.place)}</td>
                <th scope="row">{fan.nickname}{isMe(fan) && <span className="lb-you">You</span>}</th>
                <td><abbr title={fan.team}>{teamByName(fan.team)?.short ?? fan.team}</abbr></td>
                <td>{fan.points}</td>
              </tr>)}</tbody>
            </table>}

          <MyPlace me={me} standing={myStanding} inList={meInList} otherTeam={!!mine && !myStanding} team={filterName} />
        </section>

        <section className="lb-team-ranking" aria-labelledby="lb-team-heading">
          <h2 id="lb-team-heading" className="display">Team ranking</h2>
          <p className="lb-team-explainer">Ranked by average points per fan. The same average shares a place; more fans behind it go first.</p>
          {teams === undefined ? <div className="lb-loading" aria-label="Loading the team ranking" />
            : teams === null ? <LoadError onRetry={() => setAttempt((value) => value + 1)} />
            : teams.length === 0 ? <p className="lb-empty">No teams with fans yet.</p>
            : <ol className="lb-team-list">
              {teams.map((row) => {
                const team = teamByName(row.team);
                const own = row.team === (mine?.team ?? TEAMS.find((item) => item.id === profile.team)?.name);
                return <li key={row.team} className={own ? "lb-selected-team" : undefined}>
                  <span className="lb-team-place">{placeLabel(row.place)}</span>
                  {team ? <img src={team.logo} alt="" /> : <span aria-hidden="true" />}
                  <abbr title={row.team}>{team?.short ?? row.team}</abbr>
                  <span className="lb-team-bar" aria-hidden="true"><span style={{ width: `${(Number(row.avg_points) / best) * 100}%` }} /></span>
                  <strong>{Number(row.avg_points).toFixed(1)}<span className="sr-only"> average points, {row.participants} fans{own ? ", your team" : ""}</span></strong>
                </li>;
              })}
            </ol>}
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

/** The fan's own place under the list: highlighted in it when in the top ten, as its own row otherwise. */
function MyPlace({ me, standing, inList, otherTeam, team }: {
  me: Loaded<Me | "guest" | "unverified">;
  standing: Standing | null;
  inList: boolean;
  otherTeam: boolean;
  team: string | null;
}) {
  if (me === undefined || me === null) return null;
  if (me === "guest") return <p className="lb-me lb-me-note"><Link to="/register?mode=login&next=%2Fchallenges%3Ftab%3Dleaderboard">Log in</Link> to see your place.</p>;
  if (me === "unverified") return <p className="lb-me lb-me-note">Verify your email address to collect points and get a place.</p>;
  if (otherTeam || !standing) return <p className="lb-me lb-me-note">You play for {me.team}. Pick it above to see your place in your team.</p>;
  const gap = standing.ahead
    ? `${standing.ahead.points_needed} ${standing.ahead.points_needed === 1 ? "point" : "points"} to place ${standing.ahead.place}`
    : standing.tied ? "Shared first place" : "Nobody is ahead of you";
  return <div className="lb-me" aria-live="polite">
    {!inList && <div className="lb-me-row">
      <span className="lb-me-place">{placeLabel(standing.place)}</span>
      <strong>{me.nickname}<span className="lb-you">You</span></strong>
      <span className="lb-me-points">{me.points} pts</span>
    </div>}
    <p className="lb-me-summary">
      {inList ? "You are in the top ten. " : ""}Place <strong>{placeLabel(standing.place)}</strong>{standing.tied ? " (shared)" : ""} of {standing.of}{team ? ` in ${team}` : ""} · {gap}.
    </p>
  </div>;
}

function LoadError({ onRetry }: { onRetry: () => void }) {
  return <div className="lb-empty" role="alert">
    <p>The ranking could not be loaded.</p>
    <button type="button" className="lb-retry" onClick={onRetry}>Try again</button>
  </div>;
}
