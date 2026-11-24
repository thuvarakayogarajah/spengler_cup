import FanQuestLayout from "../../components/FanQuestLayout";
import QuestFooter from "../../components/QuestFooter";
import { useEffect, useState } from "react";
import { Link } from "react-router";
import { readFanProfile, type TeamId } from "../../lib/fanProfile";
import { request } from "../../lib/fanApi";
import { useSignedIn } from "../../lib/useSignedIn";
import { CHALLENGES, CHALLENGE_ROUTES, MAX_POINTS, PHASE_LABEL, type ChallengeId } from "../../lib/challengeCatalog";
import { TEAMS, teamByName } from "../../lib/leaderboardTeams";
import "./LeaderboardPage.css";

// Ranking in the layout of the Paper redesign (Fans | Teams, a podium, the table, "Your place"
// beside it), drawn in this app's style. Real rankings from the API: equal points share a place
// (1, 2, 2, 4), shown as the same number repeated.

type TopFan = { nickname: string; team: string; points: number; place: number; tied: boolean; played: number };
type TeamRow = { team: string; participants: number; avg_points: number; place: number; tied: boolean };
type Standing = { place: number; tied: boolean; of: number; ahead: { place: number; points_needed: number } | null };
type Me = { nickname: string; team: string; points: number; overall: Standing; in_team: Standing };
// undefined while loading, null when it could not be loaded.
type Loaded<T> = T | null | undefined;
// Why there is no own standing: a guest, or an account whose email is not verified yet.
type NoStanding = "guest" | "unverified";
type View = "fans" | "teams";
type Step = { key: string; name: string; logo?: string; value: string; place: number; mine: boolean };

// Challenges to earn points with, in the order of the Paper design.
const EARN: ChallengeId[] = ["predict", "goal", "tempo"];

function ordinal(place: number) {
  const tens = place % 100;
  const suffix = tens >= 11 && tens <= 13 ? "th" : ["th", "st", "nd", "rd"][place % 10] ?? "th";
  return `${place}${suffix}`;
}

export default function LeaderboardPage({ embedded = false }: { embedded?: boolean }) {
  const [profile] = useState(readFanProfile);
  const signedIn = useSignedIn();
  const [view, setView] = useState<View>("fans");
  const [fansTeam, setFansTeam] = useState<TeamId | "all">("all");
  const [top, setTop] = useState<Loaded<TopFan[]>>(undefined);
  const [teams, setTeams] = useState<Loaded<TeamRow[]>>(undefined);
  const [me, setMe] = useState<Loaded<Me | NoStanding>>(undefined);
  const [attempt, setAttempt] = useState(0);
  const filterName = fansTeam === "all" ? null : TEAMS.find((team) => team.id === fansTeam)!.name;
  const retry = () => setAttempt((value) => value + 1);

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
      .then((rows) => { if (active) setTeams(rows.map((row) => ({ ...row, avg_points: Number(row.avg_points) }))); })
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
  const myTeam = mine?.team ?? TEAMS.find((item) => item.id === profile.team)?.name;
  // My place in the list being shown: overall, in my team, or none when another team is filtered.
  const myStanding = !mine ? null : fansTeam === "all" ? mine.overall : filterName === mine.team ? mine.in_team : null;

  const fanSteps: Step[] = (top ?? []).slice(0, 3).map((fan) => ({
    key: `${fan.team}|${fan.nickname}`, name: fan.nickname, logo: teamByName(fan.team)?.logo, value: String(fan.points), place: fan.place, mine: isMe(fan),
  }));
  const teamSteps: Step[] = (teams ?? []).slice(0, 3).map((row) => ({
    key: row.team, name: teamByName(row.team)?.short ?? row.team, logo: teamByName(row.team)?.logo, value: row.avg_points.toFixed(1), place: row.place, mine: row.team === myTeam,
  }));

  return <FanQuestLayout profile={profile} pageId="leaderboard" embedded={embedded}>
    <div className="fanquest-body lb-page">
      <div className="lb-layout">
        <section className="lb-board" aria-labelledby="lb-heading">
          <header className="lb-head">
            <div>
              {/* Inside the challenges page its own title says "Leaderboard": this one is for screen readers only there. */}
              {embedded ? <h2 id="lb-heading" className="sr-only">Ranking</h2> : <h1 id="lb-heading" className="display lb-heading">Ranking</h1>}
              {view === "teams" && <p className="lb-sub">By average points per fan</p>}
            </div>
            <div className="lb-controls">
              <div className="lb-switch" role="tablist" aria-label="Ranking">
                {(["fans", "teams"] as const).map((item) => <button type="button" key={item} role="tab" aria-selected={view === item} onClick={() => setView(item)}>{item === "fans" ? "Fans" : "Teams"}</button>)}
              </div>
              {view === "fans" && <label className="lb-select">
                <span className="sr-only">Team</span>
                <select value={fansTeam} onChange={(event) => setFansTeam(event.target.value as TeamId | "all")}>
                  <option value="all">All teams</option>
                  {TEAMS.map((team) => <option key={team.id} value={team.id}>{team.name}</option>)}
                </select>
              </label>}
            </div>
          </header>

          {view === "fans"
            ? top === undefined ? <div className="lb-loading" aria-label="Loading the fan ranking" />
              : top === null ? <LoadError onRetry={retry} />
              : top.length === 0 ? <p className="lb-empty">No points yet{filterName ? ` for ${filterName}` : ""}. Play a challenge to open the ranking.</p>
              : <>
                {top.length >= 3 && <Podium steps={fanSteps} label="Top three fans" unit="points" />}
                {top.length > 3 && <table className="lb-table">
                  <caption className="sr-only">Fans 4 to {top.length}{filterName ? ` of ${filterName}` : ""}. Equal points share a place.</caption>
                  <thead><tr><th scope="col">#</th><th scope="col">Fan</th><th scope="col">Team</th><th scope="col" className="lb-col-played">Challenges</th><th scope="col">Points</th></tr></thead>
                  <tbody>{top.slice(top.length >= 3 ? 3 : 0).map((fan) => {
                    const team = teamByName(fan.team);
                    return <tr key={`${fan.team}|${fan.nickname}`} data-me={isMe(fan) || undefined}>
                      <td>{fan.place}</td>
                      <th scope="row">{fan.nickname}{isMe(fan) && <span className="lb-you">You</span>}</th>
                      <td><span className="lb-team-full">{fan.team}</span><abbr className="lb-team-short" title={fan.team}>{team?.short ?? fan.team}</abbr></td>
                      <td className="lb-col-played">{fan.played}</td>
                      <td>{fan.points}</td>
                    </tr>;
                  })}</tbody>
                </table>}
              </>
            : teams === undefined ? <div className="lb-loading" aria-label="Loading the team ranking" />
              : teams === null ? <LoadError onRetry={retry} />
              : teams.length === 0 ? <p className="lb-empty">No teams with fans yet.</p>
              : <>
                {teams.length >= 3 && <Podium steps={teamSteps} label="Top three teams" unit="average points" />}
                {teams.length > 3 && <table className="lb-table">
                  <caption className="sr-only">Teams 4 to {teams.length}, by average points per fan. The same average shares a place.</caption>
                  <thead><tr><th scope="col">#</th><th scope="col">Team</th><th scope="col" className="lb-col-played">Fans</th><th scope="col">Avg points</th></tr></thead>
                  <tbody>{teams.slice(3).map((row) => <tr key={row.team} data-me={row.team === myTeam || undefined}>
                    <td>{row.place}</td>
                    <th scope="row">{row.team}{row.team === myTeam && <span className="lb-you">Your team</span>}</th>
                    <td className="lb-col-played">{row.participants}</td>
                    <td>{row.avg_points.toFixed(1)}</td>
                  </tr>)}</tbody>
                </table>}
              </>}
        </section>

        <aside className="lb-aside" aria-label="Your place and ways to earn points">
          <YourPlace me={me} standing={myStanding} filterName={filterName} />
          <section className="lb-earn" aria-labelledby="lb-earn-heading">
            <h2 id="lb-earn-heading" className="lb-earn-title">Earn more points</h2>
            <ul>
              {EARN.map((id) => {
                const challenge = CHALLENGES.find((item) => item.id === id)!;
                const route = CHALLENGE_ROUTES[id];
                return <li key={id}>
                  {route ? <Link to={route}><strong>{challenge.title}</strong><span>{PHASE_LABEL[challenge.unlock]}</span></Link>
                    : <span><strong>{challenge.title}</strong><span>{PHASE_LABEL[challenge.unlock]}</span></span>}
                  <b>+{MAX_POINTS[id]}</b>
                </li>;
              })}
            </ul>
            <Link to="/challenges" className="lb-earn-all">All challenges</Link>
          </section>
        </aside>
      </div>
      {!embedded && <QuestFooter />}
    </div>
  </FanQuestLayout>;
}

/** The top three as a podium: second, first, third from the left; the number on a step is its real place. */
function Podium({ steps, label, unit }: { steps: Step[]; label: string; unit: string }) {
  return <ol className="lb-podium" aria-label={label}>
    {steps.map((step, at) => <li key={step.key} className="lb-step" data-step={at + 1} data-me={step.mine || undefined}>
      <span className="lb-step-avatar">{step.logo ? <img src={step.logo} alt="" /> : <span aria-hidden="true">{step.name[0]}</span>}</span>
      <strong className="lb-step-name" title={step.name}>{step.name}</strong>
      <span className="lb-step-block">
        <span className="lb-step-place"><span className="sr-only">Place </span>{step.place}</span>
        <span className="lb-step-value">{step.value}<span className="sr-only"> {unit}{step.mine ? ", you" : ""}</span></span>
      </span>
    </li>)}
  </ol>;
}

/** "Your place": the place as an ordinal, a bar towards the place above, and the points. */
function YourPlace({ me, standing, filterName }: { me: Loaded<Me | NoStanding>; standing: Standing | null; filterName: string | null }) {
  if (me === undefined) return <div className="lb-place lb-loading lb-place-loading" aria-label="Loading your place" />;
  if (me === null) return null;
  if (me === "guest") return <section className="lb-place">
    <p className="lb-place-label">Your place</p>
    <p className="lb-place-note"><Link to="/register?mode=login&next=%2Fchallenges%3Ftab%3Dleaderboard">Log in</Link> to see where you stand.</p>
  </section>;
  if (me === "unverified") return <section className="lb-place">
    <p className="lb-place-label">Your place</p>
    <p className="lb-place-note">Verify your email address to collect points and get a place.</p>
  </section>;
  if (!standing) return <section className="lb-place">
    <p className="lb-place-label">Your place</p>
    <p className="lb-place-note">You play for {me.team}. Pick it as the team to see your place in it.</p>
  </section>;
  const share = standing.ahead ? me.points / (me.points + standing.ahead.points_needed) : 1;
  return <section className="lb-place" aria-live="polite">
    <p className="lb-place-label">Your place{filterName ? ` in ${filterName}` : ""}</p>
    <p className="lb-place-rank"><strong>{ordinal(standing.place)}</strong><span>of {standing.of}{standing.tied ? " · shared" : ""}</span></p>
    <span className="lb-place-bar" aria-hidden="true"><span style={{ width: `${Math.max(4, share * 100)}%` }} /></span>
    <p className="lb-place-points">
      <span>{me.points} points</span>
      <span>{standing.ahead ? `${standing.ahead.points_needed} to ${ordinal(standing.ahead.place)}` : standing.place <= 10 ? "In the top 10" : ""}</span>
    </p>
  </section>;
}

function LoadError({ onRetry }: { onRetry: () => void }) {
  return <div className="lb-empty" role="alert">
    <p>The ranking could not be loaded.</p>
    <button type="button" className="lb-retry" onClick={onRetry}>Try again</button>
  </div>;
}
