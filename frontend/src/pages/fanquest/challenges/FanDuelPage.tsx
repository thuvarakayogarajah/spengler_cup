import type { PreviewTransport } from "../../../lib/challengePreview";
import FanQuestLayout from "../../../components/FanQuestLayout";
import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router";
import { CUP_LOGO, TEAM_IDS, TEAM_THEMES, readFanProfile } from "../../../lib/fanProfile";
import { TOKEN_KEY, errorText, fetchFan as apiFetchFan, guestToken, profileFromStorage, request as apiRequest, startWatching, watchParams, type Fan } from "../../../lib/fanApi";
import RoundClip from "./RoundClip";
import { ChallengeTitle, ChallengeIntro, HowToPlayButton, PlayingFor, ScoringPanel } from "./ChallengeKit";
import GameThanks from "./GameThanks";
import { RevealLine, ShotCallButtons } from "./ShotCall";
import { cardStyle, teamLook } from "./playerCardLook";
import { RATINGS, REACTION_POSE, tiersFor, type ShotAnswer, type ShotResolution } from "./shotScoring";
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
  return <section className={`fd-side-${standing.side} pk-frame ck-panel p-4`} style={cardStyle(teamLook(standing.team))} aria-label={`${standing.team} standing`}>
    <div className="flex items-center gap-3">
      <img src={teamLogo(standing.team)} alt="" className="h-10 w-10 shrink-0 rounded-lg bg-white p-1 object-contain" />
      <div className="min-w-0">
        <p className="truncate font-extrabold leading-tight">{standing.team}</p>
        <p className="text-xs text-paper/70">{standing.participants} {standing.participants === 1 ? "player" : "players"}{own && " · your team"}</p>
      </div>
    </div>

    {standing.enough_players ? <>
      <p className="mt-4 font-mono text-3xl font-semibold tabular-nums">{standing.avg_points?.toFixed(1)}<span className="ml-1 text-sm font-normal text-paper/70">pts avg</span></p>
      <div className="fd-track mt-2" title={`${standing.team}: ${standing.avg_points?.toFixed(1)} of ${maxPoints} points on average`}>
        <div className="fd-bar" style={{ width: `${share * 100}%` }} />
      </div>
    </> : <div className="mt-4">
      <p className="font-bold">Too few players</p>
      <p className="text-sm text-paper/70">{standing.participants} of {minPlayers} needed before the team score counts.</p>
      <div className="fd-track fd-track-empty mt-2" />
    </div>}

    {expert && standing.enough_players && distribution && <div className="mt-4 border-t border-white/10 pt-3 text-sm">
      <dl className="grid grid-cols-2 gap-2">
        <div><dt className="text-xs text-paper/70">Hit rate</dt><dd className="font-mono font-semibold">{Math.round((standing.hit_rate ?? 0) * 100)} %</dd></div>
        <div><dt className="text-xs text-paper/70">Spread</dt><dd className="font-mono font-semibold">± {standing.spread?.toFixed(1)} pts</dd></div>
      </dl>
      <figure className="mt-3">
        <figcaption className="text-xs text-paper/70">Players by right calls</figcaption>
        <div className="fd-histogram mt-2" role="img" aria-label={distribution.map((fans, hits) => `${hits} right: ${fans}`).join(", ")}>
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
  return <section className="fan-glass rounded-md border border-white/15 bg-[var(--surface)] p-5 sm:p-7" aria-live="polite">
    <p className="tag text-[var(--accent-soft)]">FINAL · END OF THE BREAK</p>
    <h3 className="display mt-2 text-3xl sm:text-4xl">{headline}</h3>
    {!result.winner && !result.draw && <p className="mt-2 text-paper/75">A team needs at least {result.min_players} players for its score to count.</p>}
    {result.top_player && <p className="mt-4 text-paper/85">Top player: <strong className="text-paper">{result.top_player.nickname}</strong> ({result.top_player.team}) with <span className="font-mono">{result.top_player.points}</span> points.</p>}
    <div className="mt-6 grid gap-6 sm:grid-cols-2">
      {result.teams.map((standing) => <div key={standing.team} className={`fd-side-${standing.side}`}>
        <h4 className="fd-list-heading font-extrabold"><span className="fd-list-dot" aria-hidden="true" />Top {standing.top_fans?.length ?? 0} · {standing.team}</h4>
        {standing.top_fans?.length ? <ol className="mt-2 space-y-0.5">
          {standing.top_fans.map((entry) => <li key={entry.rank} className={`flex items-center justify-between gap-3 rounded-md px-3 py-1.5 text-sm odd:bg-white/5 ${entry.nickname === nickname ? "ring-1 ring-[var(--accent)]" : ""}`}>
            <span className="min-w-0 truncate"><span className="mr-2 inline-block w-6 font-mono text-paper/60">{entry.rank}</span>{entry.nickname}</span>
            <span className="font-mono tabular-nums text-paper/80">{entry.points}</span>
          </li>)}
        </ol> : <p className="mt-2 text-sm text-paper/70">Nobody played for this team.</p>}
      </div>)}
    </div>
  </section>;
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
      ? "Expert mode: you call the exact outcome and also see each team's hit rate, spread and how the right calls are distributed."
      : "Beginner mode: you call goal or no goal and follow the duel with two simple bars."}
    onStart={() => setIntroOpen(false)}
  />
    : fan === undefined || duel === undefined ? <p className="py-10 text-paper/75">Loading …</p>
    : duel === null ? <div className="py-10">
      <h3 className="display text-2xl sm:text-3xl">No Fan Duel right now</h3>
      <p className="mt-3 max-w-md text-paper/75">The duel starts in the next intermission. Warm up with Goal or Not until then.</p>
      <button type="button" onClick={() => navigate("/challenges/goal-or-not")} className="mt-6 min-h-12 rounded-md bg-[var(--accent)] px-6 font-extrabold text-ink hover:bg-[var(--accent-hover)]">Play Goal or Not</button>
    </div>
    : !running ? (result ? <ResultView result={result} nickname={fan?.nickname ?? ""} /> : <p className="py-10 text-paper/75">The break is over. Counting the points …</p>)
    : fan === null ? <div className="py-10">
      <div className="flex items-start justify-between gap-4">
        <h3 className="display text-2xl sm:text-3xl">Join the duel</h3>
        <HowToPlayButton game="Fan Duel" onClick={() => setIntroOpen(true)} />
      </div>
      <p className="mt-3 max-w-md text-paper/75">Sign up or log in to call the scenes and score for {team}. Or just watch the scenes.</p>
      <div className="mt-6 flex flex-wrap gap-3">
        <button type="button" onClick={() => navigate(`/register?next=${next}`)} className="ck-primary min-h-12 rounded-md bg-[var(--accent)] px-6 font-extrabold text-ink hover:bg-[var(--accent-hover)]">Sign up to play</button>
        <button type="button" onClick={() => navigate(`/register?mode=login&next=${next}`)} className="min-h-12 rounded-md border border-white/25 px-6 font-bold hover:bg-white/10">Log in</button>
        <button type="button" onClick={() => void watchAsGuest()} disabled={busy} className="min-h-12 rounded-md border border-white/25 px-6 font-bold hover:bg-white/10 disabled:opacity-60">{busy ? "Connecting …" : "Just watch"}</button>
      </div>
    </div>
    : roundsDone || (!round && player && duel.answered >= scenes) ? <div className="py-10">
      <h3 className="display text-2xl sm:text-3xl">{player ? "All scenes played!" : "That was every scene"}</h3>
      {player && <p className="mt-3 text-paper/85">Your duel score: <strong className="font-mono text-paper">{duel.points}</strong> of {maxPoints} points.</p>}
      <p className="mt-2 max-w-md text-paper/75">The winner, the top player and the top 20 of each team appear when the break ends in {clock(remaining)}.</p>
      {!player && <button type="button" onClick={() => setSkip(0)} className="mt-5 min-h-12 rounded-md border border-white/25 px-5 font-bold hover:bg-white/10">Watch from the start</button>}
    </div>
    : round ? <>
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="font-mono text-sm text-[var(--accent-soft)]">Scene {round.position} of {scenes}</p>
          <h3 className="display mt-1 text-2xl sm:text-3xl">{expert ? "How does this shot end?" : "Will this shot be a goal?"}</h3>
        </div>
        <HowToPlayButton game="Fan Duel" onClick={() => setIntroOpen(true)} />
      </div>
      <ol className="fd-progress mt-3" aria-label={`${duel.answered} of ${scenes} scenes answered`}>
        {Array.from({ length: scenes }, (_, index) => <li key={index} data-done={index < duel.answered || undefined} data-current={index + 1 === round.position || undefined} />)}
      </ol>
      {facts && <p className="mt-3 text-sm text-paper/70">{facts}</p>}
      {round.question.has_clip && (resolution
        ? <RoundClip key={`reveal-${round.round_id}`} path={`/api/v1/rounds/${round.round_id}/reveal`} token={token} label="Reveal of the scene" withSound />
        : <RoundClip key={`clip-${round.round_id}`} path={`/api/v1/rounds/${round.round_id}/clip?${watchParams()}`} token={token} label="Game scene up to just before the shot" withSound={false} onEnded={() => setWatched(true)} />)}

      {!resolution && !player && !locked ? <div className="mt-6 rounded-md border border-white/15 bg-white/5 p-5">
        <p className="font-bold">{unverified ? "Verify your email address to make your call." : "Sign up or log in to make your call and score for your team."}</p>
        <div className="mt-4 flex flex-wrap gap-3">
          {unverified
            ? <button type="button" onClick={() => navigate(`/verify-email?next=${next}`)} className="ck-primary min-h-12 rounded-md bg-[var(--accent)] px-6 font-extrabold text-ink hover:bg-[var(--accent-hover)]">Verify email</button>
            : <button type="button" onClick={() => navigate(`/register?next=${next}`)} className="ck-primary min-h-12 rounded-md bg-[var(--accent)] px-6 font-extrabold text-ink hover:bg-[var(--accent-hover)]">Sign up to play</button>}
          <button type="button" disabled={busy} onClick={() => setSkip((value) => value + 1)} className="min-h-12 rounded-md bg-white/10 px-5 font-bold hover:bg-white/15 disabled:opacity-60">Next scene</button>
        </div>
      </div>
      : !resolution ? <>
        <ShotCallButtons expert={expert} disabled={busy || locked} onAnswer={(answer, label) => void submitAnswer(answer, label)} />
        {locked && <p className="mt-3 text-center text-sm text-paper/70">Watch the scene to the end, then make your call.</p>}
      </>
      : <div className="mt-6 flex flex-wrap items-center justify-between gap-4" aria-live="polite">
        <div>
          <p className="font-mono text-sm text-[var(--accent)]">{RATINGS[resolution.points] ?? "Answered"} · +{resolution.points} points · {duel.points} in total</p>
          <div className="mt-1 grid gap-3"><RevealLine resolution={resolution} choice={choice} expert={expert} team={round.question.shooting_team} /></div>
        </div>
        <button type="button" disabled={busy} onClick={() => void loadRound(duel.session_id, 0)} className="ck-primary min-h-12 rounded-md bg-[var(--accent)] px-6 font-extrabold text-ink hover:bg-[var(--accent-hover)] disabled:opacity-60">{duel.answered >= scenes ? "See my score" : "Next scene"}</button>
      </div>}
    </>
    : <div className="py-10">
      <h3 className="display text-2xl">The scene did not load</h3>
      <p className="mt-3 max-w-md text-paper/75">{error || "Please try again."}</p>
      <button type="button" onClick={() => void loadRound(duel.session_id, player ? 0 : skip)} disabled={busy} className="mt-5 min-h-12 rounded-md border border-white/25 px-5 font-bold hover:bg-white/10">Try again</button>
    </div>;

  const teams = standings?.teams ?? (duel ? [
    { team: duel.team_left, side: "left" as const, participants: 0, enough_players: false, avg_points: null, spread: null, hit_rate: null, hits_distribution: null },
    { team: duel.team_right, side: "right" as const, participants: 0, enough_players: false, avg_points: null, spread: null, hit_rate: null, hits_distribution: null },
  ] : []);
  const showTeams = Boolean(duel && running && !introOpen);
  // After the break the result takes the full width.
  const finished = Boolean(duel && !running && !introOpen);

  return (
    <FanQuestLayout profile={personalization} pageId="challenges" pageTitle="Fan Duel">
      <div className="fanquest-body ck-game-page fd-page stagger mx-auto max-w-[1280px]">
        <div className="ck-game-header">
          <div className="min-w-0">
            <button type="button" onClick={() => navigate("/challenges")} className="text-sm font-semibold text-paper/75 hover:text-paper">← All challenges</button>
            <ChallengeTitle game="duel" />
            {duel && <p className="mt-2 text-base text-paper/75">{duel.team_left} vs {duel.team_right}</p>}
          </div>
          <div className="ck-game-meta"><PlayingFor teamId={teamId} team={team} game="duel" />
          {running && <div className="fan-glass rounded-md border border-white/15 bg-[var(--surface)] px-4 py-2 text-right">
            <p className="text-xs text-paper/70">Break ends in</p>
            <p className="font-mono text-2xl font-semibold tabular-nums" aria-live="off">{clock(remaining)}</p>
          </div>}</div>
        </div>

        {showTeams && <p className="mb-4 text-sm text-paper/80">
          {expert
            ? `Team score = average duel points per player (max ${maxPoints}). Spread shows how far players are from that average; a team needs ${standings?.min_players ?? 5} players to count.`
            : "Your team's score is the average points per player, so the team with the most fans doesn't win automatically."}
        </p>}
        {showTeams && fan && !inDuel && <p className="mb-4 rounded-md border border-white/15 bg-white/5 p-3 text-sm text-paper/80">
          This duel is {duel?.team_left} vs {duel?.team_right}. You can play along; your points count for your own total, not for either team.
        </p>}

        <div className={finished ? "ck-game-layout ck-game-finished" : "ck-game-layout"} data-stage={introOpen ? "rules" : "playing"}>
          <section className="ck-main fan-glass rounded-md border border-white/15 bg-[var(--surface)] p-5 sm:p-7">
            {scenePanel}
            {error && round && <p role="alert" className="mt-4 rounded-md bg-red-950/50 p-3 text-sm text-red-200">{error}</p>}
          </section>
          {!finished && <div className="ck-sidebar">
            <ScoringPanel
              tiers={tiersFor(level)}
              intro="Every scene counts. Your points go into your team's average."
              result={resolution ? { points: resolution.points, rating: RATINGS[resolution.points] ?? "Answered", pose: REACTION_POSE[resolution.points] ?? 3 } : undefined}
              teamId={teamId}
              team={team}
            />
            {showTeams && teams.map((standing) => <div key={standing.team} className={standing.side === "left" ? "fd-left" : "fd-right"}><TeamPanel standing={standing} minPlayers={standings?.min_players ?? 5} maxPoints={maxPoints} expert={expert} own={standing.team === team} /></div>)}
          </div>}
        </div>
        {error && !round && fan === null && <p role="alert" className="mt-4 rounded-md bg-red-950/50 p-3 text-sm text-red-200">{error}</p>}
      </div>
      <GameThanks play={result && duel && (duel.answered > 0 || roundsDone) ? { key: duel.session_id, game: "duel", points: 0, won: result.winner === team, message: result.draw ? "The Fan Duel ended in a draw." : result.winner === team ? `${team} won the Fan Duel!` : "Your team did not win this one. The next duel is yours." } : null} team={team} teamId={teamId} delay={900} />
    </FanQuestLayout>
  );
}
