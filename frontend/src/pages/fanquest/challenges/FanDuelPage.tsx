import type { PreviewTransport } from "../../../lib/challengePreview";
import FanQuestLayout from "../../../components/FanQuestLayout";
import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router";
import { CUP_LOGO, TEAM_IDS, TEAM_THEMES, readFanProfile } from "../../../lib/fanProfile";
import { TOKEN_KEY, errorText, fetchFan as apiFetchFan, guestToken, profileFromStorage, request as apiRequest, startWatching, watchParams, type Fan } from "../../../lib/fanApi";
import RoundClip from "./RoundClip";
import { ChallengeIntro, EmptyState, GameError, GameFoot, GameFrame, GuestPrompt, HitschSays, JoinGate, PrimaryButton } from "./ChallengeKit";
import { fixedSteps, useTrail } from "./gameSteps";
import GameThanks from "./GameThanks";
import { RevealLine, ShotCallButtons } from "./ShotCall";
import { revealText, type ShotAnswer, type ShotResolution } from "./shotScoring";
import "./FanDuel.css";

// L2 Fan Duel: five K1 scenes during the break, two teams, scored as average points per player.
// Every number on this page comes from the server; the page only shows it.

type Duel = {
  session_id: number;
  team_left: string;
  team_right: string;
  closes_at: string;
  open: boolean;
  scenes: number;
  // The fan's own progress in this duel; zero for visitors.
  answered: number;
  points: number;
};
type TeamStanding = {
  team: string;
  side: "left" | "right";
  participants: number;
  enough_players: boolean;
  // null while the team has fewer players than min_players.
  avg_points: number | null;
  spread: number | null;
  hit_rate: number | null;
  hits_distribution: number[] | null;
  top_fans?: { rank: number; nickname: string; points: number }[];
};
type Standings = { min_players: number; teams: TeamStanding[] };
type DuelResult = Standings & {
  winner: string | null;
  draw: boolean;
  top_player: { nickname: string; team: string; points: number } | null;
};
type Round = {
  round_id: number;
  position: number;
  question: { has_clip?: boolean; shooting_team?: string; distance_m?: number; angle_deg?: number; team_strength?: string };
};

const POLL_MS = 5000;
// Five scenes at 10 points each: the end of every team bar.
const MAX_POINTS_PER_SCENE = 10;

function teamLogo(name: string): string {
  const id = TEAM_IDS.find((teamId) => TEAM_THEMES[teamId].name === name);
  return id ? `/images/logos/${id}_logo.png` : CUP_LOGO;
}

function secondsUntil(iso: string, now: number): number {
  return Math.max(0, Math.round((new Date(iso).getTime() - now) / 1000));
}

function clock(seconds: number): string {
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}

function TeamPanel({ standing, minPlayers, maxPoints, expert, own }: {
  standing: TeamStanding;
  minPlayers: number;
  maxPoints: number;
  expert: boolean;
  own: boolean;
}) {
  const share = standing.avg_points == null ? 0 : Math.min(1, standing.avg_points / maxPoints);
  const distribution = standing.hits_distribution;
  const mostFans = distribution ? Math.max(1, ...distribution) : 1;
  return <section className={`fd-team fd-side-${standing.side}`} aria-label={`${standing.team} standing`}>
    <div className="fd-team-row">
      <img src={teamLogo(standing.team)} alt="" className="fd-logo" />
      <div className="rd-row-main">
        <p className="rd-row-title truncate">{standing.team}</p>
        <p className="rd-row-meta">{standing.participants} {standing.participants === 1 ? "player" : "players"}{own && " · your team"}</p>
      </div>
      {standing.enough_players
        ? <p className="fd-avg">{standing.avg_points?.toFixed(1)}<span> pts avg</span></p>
        : <p className="rd-row-meta text-right">{standing.participants} of {minPlayers}<br />needed</p>}
    </div>
    <div className={standing.enough_players ? "fd-track" : "fd-track fd-track-empty"} title={standing.enough_players ? `${standing.team}: ${standing.avg_points?.toFixed(1)} of ${maxPoints} points on average` : "Too few players before the team score counts"}>
      {standing.enough_players && <div className="fd-bar" style={{ width: `${share * 100}%` }} />}
    </div>

    {expert && standing.enough_players && distribution && <div className="fd-expert">
      <dl>
        <div><dt>Hit rate</dt><dd>{Math.round((standing.hit_rate ?? 0) * 100)} %</dd></div>
        <div><dt>Spread</dt><dd>± {standing.spread?.toFixed(1)} pts</dd></div>
      </dl>
      <figure>
        <figcaption>Players by right calls</figcaption>
        <div className="fd-histogram" role="img" aria-label={distribution.map((fans, hits) => `${hits} right: ${fans}`).join(", ")}>
          {distribution.map((fans, hits) => <div key={hits} className="fd-column" title={`${hits} of ${distribution.length - 1} right: ${fans} ${fans === 1 ? "player" : "players"}`}>
            <div className="fd-column-bar" style={{ height: `${(fans / mostFans) * 100}%` }} />
          </div>)}
        </div>
        <div className="fd-histogram-axis" aria-hidden="true">{distribution.map((_, hits) => <span key={hits}>{hits}</span>)}</div>
      </figure>
    </div>}
  </section>;
}

function ResultView({ result, nickname }: { result: DuelResult; nickname: string }) {
  const headline = result.winner ? `${result.winner} win the Fan Duel!`
    : result.draw ? "It's a draw!"
    : "No winner this time";
  return <div aria-live="polite">
    <p className="gf-kicker">Final · end of the break</p>
    <h2 className="gf-question">{headline}</h2>
    {!result.winner && !result.draw && <p className="gf-text">A team needs at least {result.min_players} players for its score to count.</p>}
    {result.top_player && <p className="gf-text">Top player: <strong className="text-paper">{result.top_player.nickname}</strong> ({result.top_player.team}) with {result.top_player.points} points.</p>}
    {result.teams.map((standing) => <section key={standing.team} className={`gf-section fd-side-${standing.side}`}>
      <h3 className="gf-section-title fd-list-heading">Top {standing.top_fans?.length ?? 0} · {standing.team}</h3>
      {standing.top_fans?.length ? <ol className="fd-list">
        {standing.top_fans.map((entry) => <li key={entry.rank} className="rd-row" data-me={entry.nickname === nickname || undefined}>
          <span className="fd-rank">{entry.rank}</span>
          <span className="rd-row-main"><span className="rd-row-title truncate">{entry.nickname}</span></span>
          <span className="fd-points">{entry.points}</span>
        </li>)}
      </ol> : <p className="gf-note">Nobody played for this team.</p>}
    </section>)}
  </div>;
}

export default function FanDuelPage({ preview }: { preview?: PreviewTransport } = {}) {
  const request = preview?.request ?? apiRequest;
  const fetchFan = preview?.fetchFan ?? apiFetchFan;
  const navigate = useNavigate();
  const [personalization] = useState(readFanProfile);
  const [profile] = useState(profileFromStorage);
  // undefined while checking, null when the backend knows neither a session nor a guest token.
  const [fan, setFan] = useState<Fan | null | undefined>(undefined);
  // undefined while loading, null when no duel has started yet.
  const [duel, setDuel] = useState<Duel | null | undefined>(undefined);
  const [standings, setStandings] = useState<Standings | null>(null);
  const [result, setResult] = useState<DuelResult | null>(null);
  const [round, setRound] = useState<Round | null>(null);
  const [roundsDone, setRoundsDone] = useState(false);
  const [skip, setSkip] = useState(0);
  const [resolution, setResolution] = useState<ShotResolution | null>(null);
  const [choice, setChoice] = useState<string | null>(null);
  const [watched, setWatched] = useState(false);
  const [introOpen, setIntroOpen] = useState(true);
  const [now, setNow] = useState(Date.now());
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const token = guestToken();
  const player = Boolean(fan?.registered && fan.email_verified);
  const unverified = Boolean(fan?.registered && !fan.email_verified);
  const next = encodeURIComponent("/challenges/fan-duel");

  const team = fan?.team ?? profile.team;
  const level = fan?.level ?? profile.level;
  const expert = level === "expert";
  const teamId = personalization.team ?? "hcd";
  const remaining = duel ? secondsUntil(duel.closes_at, now) : 0;
  const running = Boolean(duel?.open && remaining > 0);
  const inDuel = Boolean(duel && (team === duel.team_left || team === duel.team_right));
  const scenes = duel?.scenes ?? 5;
  const maxPoints = scenes * MAX_POINTS_PER_SCENE;

  const loadDuel = useCallback(async () => {
    try {
      setDuel(await request<Duel>("/api/v1/duels/current"));
    } catch (cause) {
      setDuel(null);
      if ((cause as { status?: number }).status !== 404) setError(errorText(cause, "The Fan Duel could not be loaded."));
    }
  }, [request]);

  const loadRound = useCallback(async (sessionId: number, offset: number) => {
    setBusy(true);
    setError("");
    setResolution(null);
    setChoice(null);
    setWatched(false);
    try {
      setRound(await request<Round>(`/api/v1/duels/${sessionId}/next?skip=${offset}&${watchParams()}`));
      setRoundsDone(false);
    } catch (cause) {
      setRound(null);
      const status = (cause as { status?: number }).status;
      if (status === 404) setRoundsDone(true);
      else if (status !== 409) setError(errorText(cause, "The scene could not be loaded."));
    } finally {
      setBusy(false);
    }
  }, [request]);

  useEffect(() => {
    void loadDuel();
    void fetchFan().then((current) => {
      if (!current) localStorage.removeItem(TOKEN_KEY);
      setFan(current);
    });
  }, [loadDuel, fetchFan]);

  // The countdown drives the switch from the duel to the result.
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  // Live standings while the break runs.
  useEffect(() => {
    if (!duel || !running) return;
    let cancelled = false;
    const poll = async () => {
      try {
        const latest = await request<Standings>(`/api/v1/duels/${duel.session_id}/standings`);
        if (!cancelled) setStandings(latest);
      } catch {
        // Keep the last standings; the next poll tries again.
      }
    };
    void poll();
    const timer = window.setInterval(poll, POLL_MS);
    return () => { cancelled = true; window.clearInterval(timer); };
  }, [duel, running, request]);

  // After the break: the server only hands out the result once closes_at has passed on its clock.
  useEffect(() => {
    if (!duel || running || result) return;
    let cancelled = false;
    let retry = 0;
    const load = async () => {
      try {
        const final = await request<DuelResult>(`/api/v1/duels/${duel.session_id}/result`);
        if (!cancelled) setResult(final);
      } catch {
        if (!cancelled) retry = window.setTimeout(load, 2000);
      }
    };
    void load();
    return () => { cancelled = true; window.clearTimeout(retry); };
  }, [duel, running, result, request]);

  useEffect(() => {
    if (!fan || !duel || !running) return;
    void loadRound(duel.session_id, player ? 0 : skip);
    // Only a new fan, duel or skipped scene loads the next scene; the countdown must not.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fan, duel?.session_id, skip, loadRound]);

  async function watchAsGuest() {
    setBusy(true);
    setError("");
    try {
      startWatching();
      setFan(await fetchFan());
    } catch (cause) {
      setError(errorText(cause, "Could not connect. Please try again."));
    } finally {
      setBusy(false);
    }
  }

  async function submitAnswer(answer: ShotAnswer, label: string) {
    if (!player || !round || !duel) return;
    setBusy(true);
    setError("");
    try {
      const outcome = await request<ShotResolution>(`/api/v1/rounds/${round.round_id}/answers`, {
        method: "POST",
        body: JSON.stringify({ answer }),
      });
      setChoice(label);
      setResolution(outcome);
      setDuel({ ...duel, answered: duel.answered + 1, points: duel.points + outcome.points });
    } catch (cause) {
      setError(errorText(cause, "Your answer could not be saved.", {
        403: "Sign up or log in to make your call.",
        409: "This scene is closed: you already answered it, or the break is over.",
        422: "That answer does not fit your knowledge level. Reload the page and try again.",
      }));
      if ((cause as { status?: number }).status === 409) void loadDuel();
    } finally {
      setBusy(false);
    }
  }

  const locked = Boolean(round?.question.has_clip && !watched && !resolution);
  const facts = round && expert ? [
    round.question.shooting_team ? `${round.question.shooting_team} shooting` : null,
    round.question.distance_m != null ? `${round.question.distance_m} m out` : null,
    round.question.angle_deg != null ? `${round.question.angle_deg}° angle` : null,
    round.question.team_strength ?? null,
  ].filter(Boolean).join(" · ") : round?.question.shooting_team ? `${round.question.shooting_team} shooting` : "";

  const trail = useTrail(resolution && round ? round.position : null, resolution ? (resolution.correct ? "right" : "wrong") : null);
  const teams = standings?.teams ?? (duel ? [
    { team: duel.team_left, side: "left" as const, participants: 0, enough_players: false, avg_points: null, spread: null, hit_rate: null, hits_distribution: null },
    { team: duel.team_right, side: "right" as const, participants: 0, enough_players: false, avg_points: null, spread: null, hit_rate: null, hits_distribution: null },
  ] : []);
  const showTeams = Boolean(duel && running && !introOpen);
  const standingsPanel = showTeams && <section className="gf-section" aria-labelledby="fd-standings">
    <h3 id="fd-standings" className="gf-section-title">{duel?.team_left} vs {duel?.team_right}</h3>
    <p className="gf-note mt-0">
      {expert
        ? `Team score = average duel points per player (max ${maxPoints}). Spread shows how far players are from that average; a team needs ${standings?.min_players ?? 5} players to count.`
        : "Your team's score is the average points per player, so the team with the most fans doesn't win automatically."}
    </p>
    {fan && !inDuel && <p className="gf-note">This duel is {duel?.team_left} vs {duel?.team_right}. You can play along; your points count for your own total, not for either team.</p>}
    {teams.map((standing) => <TeamPanel key={standing.team} standing={standing} minPlayers={standings?.min_players ?? 5} maxPoints={maxPoints} expert={expert} own={standing.team === team} />)}
  </section>;
  const countdown = running && <span className="fd-clock" aria-live="off">Break ends in {clock(remaining)}</span>;

  const scenePanel = introOpen ? <ChallengeIntro
    teamId={teamId}
    pose={2}
    poseAlt="Hitsch waving hello"
    lead="Two teams, five scenes, one break. Call every shot and help your team win the Fan Duel."
    steps={[
      { title: "Call five scenes", text: expert ? "Goal, saved, blocked or missed? Each clip stops just before the shot." : "Goal or no goal? Each clip stops just before the shot." },
      { title: "Score for your team", text: "A right call is worth 10 points, a wrong one earns nothing. You see your points after every scene." },
      { title: "Win together", text: "The team with the higher average per player wins. The final ranking shows the top 20 fans of each team." },
    ]}
    note={expert
      ? "Expert mode: you call the exact outcome and also see each team's hit rate, spread and how the right calls are distributed." : undefined}
    onStart={() => setIntroOpen(false)}
  />
    : fan === undefined || duel === undefined ? <p className="gf-text">Loading …</p>
    : duel === null ? <>
      <EmptyState title="No Fan Duel right now" text="The duel starts in the next intermission. Warm up with Goal or Not until then." />
      <GameFoot><PrimaryButton onClick={() => navigate("/challenges/goal-or-not")}>Play Goal or Not</PrimaryButton></GameFoot>
    </>
    : !running ? (result ? <ResultView result={result} nickname={fan?.nickname ?? ""} /> : <p className="gf-text">The break is over. Counting the points …</p>)
    : fan === null ? <>
      <JoinGate title="Join the duel" text={<>Sign up or log in to call the scenes and score for {team}. Or just watch the scenes. {countdown}.</>} busy={busy} onSignUp={() => navigate(`/register?next=${next}`)} onLogIn={() => navigate(`/register?mode=login&next=${next}`)} onWatch={() => void watchAsGuest()} />
      {standingsPanel}
    </>
    : roundsDone || (!round && player && duel.answered >= scenes) ? <>
      <EmptyState title={player ? "All scenes played!" : "That was every scene"}
        text={<>{player && <>Your duel score: <strong className="text-paper">{duel.points}</strong> of {maxPoints} points. </>}The winner, the top player and the top 20 of each team appear when the break ends in {clock(remaining)}.</>}
        action={!player && <button type="button" onClick={() => setSkip(0)} className="rd-btn is-ghost">Watch from the start</button>} />
      {standingsPanel}
    </>
    : round ? <>
      <div>
        <p className="gf-kicker">Scene {round.position} of {scenes} · {countdown}</p>
        {round.question.has_clip && (resolution
          ? <RoundClip key={`reveal-${round.round_id}`} path={`/api/v1/rounds/${round.round_id}/reveal`} token={token} label="Reveal of the scene" withSound />
          : <RoundClip key={`clip-${round.round_id}`} path={`/api/v1/rounds/${round.round_id}/clip?${watchParams()}`} token={token} label="Game scene up to just before the shot" withSound={false} onEnded={() => setWatched(true)} />)}
        <h2 className={round.question.has_clip ? "gf-question mt-5" : "gf-question"}>{expert ? "How does this shot end?" : "Will this shot be a goal?"}</h2>
        {facts && <p className="gf-facts">{facts}</p>}
        {resolution && <div className="mt-5"><RevealLine resolution={resolution} expert={expert} team={round.question.shooting_team} /></div>}
        {error && <GameError>{error}</GameError>}
      </div>

      {!resolution && !player && !locked ? <GuestPrompt
        title={unverified ? "Verify your email address to make your call." : "Want to make the call?"}
        text={unverified ? "Then your points count for your team." : "Sign up or log in to make your call and score for your team."}
        unverified={unverified} busy={busy} onVerify={() => navigate(`/verify-email?next=${next}`)} onSignUp={() => navigate(`/register?next=${next}`)}
        skipLabel="Next scene" onSkip={() => setSkip((value) => value + 1)}
      />
      : !resolution ? <GameFoot>
        <ShotCallButtons expert={expert} disabled={busy || locked} onAnswer={(answer, label) => void submitAnswer(answer, label)} />
        {locked && <p className="gf-calls-note">Watch the scene to the end, then make your call.</p>}
      </GameFoot>
      : <GameFoot>
        <HitschSays tone={resolution.correct ? "right" : "wrong"} title={resolution.correct ? `Right. +${resolution.points}` : "Not this time."}>{revealText(resolution, choice, expert)} {duel.points} points in total.</HitschSays>
        <PrimaryButton disabled={busy} onClick={() => void loadRound(duel.session_id, 0)}>{duel.answered >= scenes ? "See my score" : "Next scene"}</PrimaryButton>
      </GameFoot>}
      {standingsPanel}
    </>
    : <>
      <EmptyState title="The scene did not load" text={error || "Please try again."}
        action={<button type="button" onClick={() => void loadRound(duel.session_id, player ? 0 : skip)} disabled={busy} className="rd-btn is-ghost">Try again</button>} />
      {standingsPanel}
    </>;

  const steps = !introOpen && running && round && duel ? fixedSteps(scenes, round.position, trail, (at) => at) : null;

  return (
    <FanQuestLayout profile={personalization} pageId="challenges" pageTitle="Fan Duel">
      <GameFrame game="duel" points={player && duel ? duel.points : null} steps={steps} onHelp={introOpen || !running ? undefined : () => setIntroOpen(true)}>
        {scenePanel}
        {error && !round && fan === null && <GameError>{error}</GameError>}
      </GameFrame>
      <GameThanks play={result && duel && (duel.answered > 0 || roundsDone) ? { key: duel.session_id, game: "duel", points: 0, won: result.winner === team, message: result.draw ? "The Fan Duel ended in a draw." : result.winner === team ? `${team} won the Fan Duel!` : "Your team did not win this one. The next duel is yours." } : null} team={team} teamId={teamId} delay={900} />
    </FanQuestLayout>
  );
}
