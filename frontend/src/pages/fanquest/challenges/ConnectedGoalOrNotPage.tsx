import FanQuestHeader from "../../../components/FanQuestHeader";
import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router";
import { fanThemeStyle, getFanTheme, readFanProfile } from "../../../lib/fanProfile";
import { TOKEN_KEY, fetchFan, guestToken, logout, request, startGuest, type Fan } from "../../../lib/fanApi";

type Round = {
  round_id: number;
  game_code: string;
  level: string;
  period: number | null;
  question: {
    has_clip?: boolean;
    period?: number;
    shooting_team?: string;
    shot?: { x?: number; y?: number };
    goalie?: { x?: number; y?: number };
    distance_m?: number;
    angle_deg?: number;
  };
};
type Resolution = {
  correct: boolean;
  points: number;
  solution: { is_goal: boolean; xg?: number; shooter?: string; shot_result?: string };
};
type TeamStanding = { team: string; participants: number; avg_points: number };

function profileFromStorage() {
  const saved = readFanProfile();
  return { nickname: saved.nickname, team: saved.team ? getFanTheme(saved.team).name : "Neutral", level: saved.level };
}

function fieldCoordinate(value: number | undefined, min: number, max: number, extent: number): number {
  if (value == null || !Number.isFinite(value)) return extent / 2;
  return Math.max(20, Math.min(extent - 20, ((value - min) / (max - min)) * extent));
}

function prefersReducedMotion(): boolean {
  return window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
}

// <video src> cannot send the X-Fan-Token header, so the clip is fetched as a blob.
async function fetchClip(path: string, token: string, signal: AbortSignal): Promise<string> {
  // Fans with an account are recognised by their session cookie instead.
  const response = await fetch(path, { headers: token ? { "X-Fan-Token": token } : {}, signal });
  if (!response.ok) throw new Error(`Clip could not be loaded (${response.status})`);
  return URL.createObjectURL(await response.blob());
}

/** Plays a round clip; render with key={path} so every clip starts fresh. */
function RoundClip({ path, token, label, withSound, onEnded }: {
  path: string;
  token: string;
  label: string;
  withSound: boolean;
  onEnded?: () => void;
}) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [src, setSrc] = useState("");
  const [failed, setFailed] = useState(false);
  const [ended, setEnded] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    let objectUrl = "";
    fetchClip(path, token, controller.signal)
      .then((url) => { objectUrl = url; setSrc(url); })
      .catch(() => { if (!controller.signal.aborted) setFailed(true); });
    return () => {
      controller.abort();
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [path, token, attempt]);

  useEffect(() => {
    const video = videoRef.current;
    if (!src || !video || prefersReducedMotion()) return;
    // Browsers sometimes block autoplay with sound; play muted then rather than not at all.
    video.play().catch(() => {
      video.muted = true;
      void video.play().catch(() => undefined);
    });
  }, [src]);

  function handleEnded() {
    setEnded(true);
    onEnded?.();
  }

  function replay() {
    const video = videoRef.current;
    if (!video) return;
    setEnded(false);
    video.currentTime = 0;
    void video.play().catch(() => undefined);
  }

  if (failed) {
    return <div role="alert" className="mt-5 rounded-md border border-white/20 bg-red-950/40 p-4 text-sm text-red-100">
      <p>The clip could not be loaded.</p>
      <div className="mt-3 flex flex-wrap gap-2">
        <button type="button" onClick={() => { setFailed(false); setAttempt((value) => value + 1); }} className="rounded-md bg-white/10 px-3 py-2 font-bold hover:bg-white/15">Try again</button>
        {onEnded && <button type="button" onClick={onEnded} className="rounded-md border border-white/25 px-3 py-2 font-bold hover:bg-white/10">Answer without video</button>}
      </div>
    </div>;
  }

  return <div className="mt-5">
    <div className="aspect-video overflow-hidden rounded-md border border-white/20 bg-black">
      {src
        ? <video ref={videoRef} src={src} controls playsInline muted={!withSound} onEnded={handleEnded} aria-label={label} className="h-full w-full object-contain" />
        : <p className="grid h-full place-items-center text-sm text-paper/75">Loading clip …</p>}
    </div>
    {ended && <button type="button" onClick={replay} className="mt-3 rounded-md bg-white/10 px-4 py-2 text-sm font-bold hover:bg-white/15">Watch again</button>}
  </div>;
}

export default function ConnectedGoalOrNotPage() {
  const navigate = useNavigate();
  const [personalization] = useState(readFanProfile);
  const [profile] = useState(profileFromStorage);
  // undefined while checking, null when the backend knows neither a session nor a guest token.
  const [fan, setFan] = useState<Fan | null | undefined>(undefined);
  const [skip, setSkip] = useState(0);
  const [round, setRound] = useState<Round | null>(null);
  const [resolution, setResolution] = useState<Resolution | null>(null);
  const [watched, setWatched] = useState(false);
  const [standings, setStandings] = useState<TeamStanding[]>([]);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const token = guestToken();
  const guest = fan ? !fan.registered : false;
  const hint = !fan ? "" : fan.registered
    ? "Your answer is saved once. The solution stays hidden until you answer."
    : "Preview: you can watch the scenes. Create an account to answer and see the reveal.";
  const signUp = () => navigate(`/register?next=${encodeURIComponent("/challenges/goal-or-not")}`);

  const loadStandings = useCallback(async () => {
    try {
      setStandings(await request<TeamStanding[]>("/api/v1/leaderboard/teams"));
    } catch {
      // The challenge still works if the public leaderboard is temporarily unavailable.
    }
  }, []);

  const loadRound = useCallback(async (offset: number) => {
    setBusy(true);
    setError("");
    setResolution(null);
    setWatched(false);
    setStatus("");
    try {
      setRound(await request<Round>(`/api/v1/rounds/next?game_code=K1&skip=${offset}`));
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : "Round could not be loaded.";
      setRound(null);
      // The backend reports a missing round with this exact (German) detail.
      setError(message === "Keine offene Runde verfügbar"
        ? "No new scenes right now. Check back soon."
        : message);
    } finally {
      setBusy(false);
    }
  }, []);

  useEffect(() => {
    void loadStandings();
    void fetchFan().then((current) => {
      // A guest token the backend no longer knows is of no use.
      if (!current) localStorage.removeItem(TOKEN_KEY);
      setFan(current);
    });
  }, [loadStandings]);

  useEffect(() => {
    if (!fan) return;
    void loadRound(fan.registered ? 0 : skip);
  }, [fan, skip, loadRound]);

  async function watchAsGuest() {
    setBusy(true);
    setError("");
    try {
      await startGuest();
      setFan(await fetchFan());
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not connect. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  async function submitAnswer(isGoal: boolean) {
    if (!fan?.registered || !round) return;
    setBusy(true);
    setError("");
    try {
      const result = await request<Resolution>(`/api/v1/rounds/${round.round_id}/answers`, {
        method: "POST",
        body: JSON.stringify({ answer: { is_goal: isGoal } }),
      });
      setResolution(result);
      setStatus("Answer saved. Your points count for your team.");
      await loadStandings();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Your answer could not be saved.");
    } finally {
      setBusy(false);
    }
  }

  async function endSession() {
    await logout();
    setFan(null); setRound(null); setResolution(null); setError(""); setSkip(0);
    setStatus(guest ? "Preview ended." : "Signed out.");
  }

  const shot = round?.question.shot;
  const goalie = round?.question.goalie;
  const shotX = fieldCoordinate(shot?.x, -30, 30, 600);
  const shotY = fieldCoordinate(shot?.y, 15, -15, 255);
  const goalieX = fieldCoordinate(goalie?.x, -30, 30, 600);
  const goalieY = fieldCoordinate(goalie?.y, 15, -15, 255);

  return (
    <main style={fanThemeStyle(getFanTheme(personalization.team))} className="min-h-svh bg-[var(--page)] px-4 py-5 text-paper sm:px-7 lg:px-10">
      <div className="stagger mx-auto max-w-6xl">
        <FanQuestHeader profile={personalization} />
        <header className="mb-6 flex items-center justify-between gap-4">
          <div>
            <button type="button" onClick={() => navigate("/challenges")} className="mb-3 text-sm font-semibold text-paper/75 hover:text-paper">← Challenges</button>
            <p className="tag text-[var(--accent-soft)]">Challenge · K1</p>
            <h1 className="display mt-1 text-3xl sm:text-4xl">Goal or not?</h1>
          </div>
          {fan && <button type="button" onClick={() => void endSession()} className="rounded-md border border-white/20 px-3 py-2 text-sm font-bold hover:bg-white/10">{guest ? "End preview" : "Sign out"}</button>}
        </header>

        <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1.5fr)_minmax(270px,.8fr)]">
          <section className="rounded-md border border-white/15 bg-[var(--surface)] p-5 sm:p-7">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="rounded-full bg-[var(--accent)] px-3 py-1 text-xs font-black text-ink">{fan?.team ?? profile.team}</span>
              <span className="text-sm font-semibold text-paper/75">{fan?.nickname ?? profile.nickname} · {(fan?.level ?? profile.level) === "expert" ? "Expert" : "Rookie"}{guest ? " · Preview" : ""}</span>
            </div>

            {fan === undefined ? <p className="py-12 text-center text-paper/75">Loading …</p>
            : fan === null ? <div className="py-12 text-center">
              <h2 className="display text-2xl">Ready for a round?</h2>
              <p className="mx-auto mt-2 max-w-md text-paper/75">Create an account to answer, collect points for your team and see every reveal. Or just watch the scenes first.</p>
              <div className="mt-6 flex flex-wrap justify-center gap-3">
                <button type="button" onClick={signUp} className="rounded-full bg-[var(--accent)] px-6 py-3 font-extrabold text-ink">Sign up to play</button>
                <button type="button" onClick={() => void watchAsGuest()} disabled={busy} className="rounded-full border border-white/25 px-6 py-3 font-bold hover:bg-white/10 disabled:opacity-60">{busy ? "Connecting …" : "Just watch"}</button>
              </div>
            </div> : round ? <>
              <p className="mt-7 tag text-[var(--accent-soft)]">{round.period ? `Period ${round.period}` : "K1 · Shot scene"} · Question</p>
              <h2 className="display mt-2 text-2xl sm:text-3xl">Will this shot be a goal?</h2>
              {round.question.has_clip ? (resolution
                ? <RoundClip key={`reveal-${round.round_id}`} path={`/api/v1/rounds/${round.round_id}/reveal`} token={token} label="Reveal of the scene" withSound />
                : <RoundClip key={`clip-${round.round_id}`} path={`/api/v1/rounds/${round.round_id}/clip`} token={token} label="Game scene up to just before the shot" withSound={false} onEnded={() => setWatched(true)} />
              ) : <div className="mt-5 overflow-hidden rounded-md border border-white/20 bg-paper p-3 sm:p-5">
                <svg viewBox="0 0 600 255" role="img" aria-label="Rink with shot and goalie" className="h-auto w-full">
                  <rect x="13" y="13" width="574" height="229" rx="52" fill="#F6FCFE" stroke="#739FB7" strokeWidth="4" />
                  <path d="M300 15v225M153 20v215M447 20v215" stroke="#9ABBC8" strokeWidth="4" />
                  <circle cx="300" cy="128" r="40" fill="none" stroke="#D55561" strokeWidth="3" />
                  <path d="M33 98h9v60h-9M558 98h9v60h-9" fill="none" stroke="#D55561" strokeWidth="5" />
                  <circle cx={goalieX} cy={goalieY} r="13" fill="#E6B93D" stroke="#704B08" strokeWidth="4" />
                  <circle cx={shotX} cy={shotY} r="11" fill="#DA515C" stroke="white" strokeWidth="4" />
                  <text x="300" y="231" textAnchor="middle" fontSize="11" fill="#476278">Shot · Goalie</text>
                </svg>
              </div>}
              <div className="mt-3 flex flex-wrap gap-2 text-xs font-semibold text-paper/75">
                {round.question.shooting_team && <span className="rounded-md bg-white/10 px-3 py-2">Shooting team: {round.question.shooting_team}</span>}
                {round.question.distance_m != null && <span className="rounded-md bg-white/10 px-3 py-2">Distance: {round.question.distance_m} m</span>}
                {round.question.angle_deg != null && <span className="rounded-md bg-white/10 px-3 py-2">Angle: {round.question.angle_deg}°</span>}
              </div>
              {!resolution && round.question.has_clip && !watched ? <p className="mt-6 text-sm text-paper/75">Watch the scene to the end, then make your call.</p>
              : guest ? <div className="mt-6 rounded-md border border-white/15 bg-white/5 p-5">
                <p className="font-bold">Want to make your call?</p>
                <p className="mt-1 text-sm text-paper/75">Create an account to answer, collect points for your team and see how the scene ends.</p>
                <div className="mt-4 flex flex-wrap gap-2">
                  <button type="button" onClick={signUp} className="rounded-full bg-[var(--accent)] px-5 py-2 font-extrabold text-ink">Sign up to play</button>
                  <button type="button" disabled={busy} onClick={() => setSkip((value) => value + 1)} className="rounded-md bg-white/10 px-4 py-2 font-bold hover:bg-white/15 disabled:opacity-60">Next scene</button>
                </div>
              </div>
              : !resolution ? <div className="mt-6 grid grid-cols-2 gap-3">
                <button type="button" disabled={busy} onClick={() => void submitAnswer(true)} className="min-h-14 rounded-full bg-[var(--accent)] text-lg font-black text-ink disabled:opacity-60">Yes, goal</button>
                <button type="button" disabled={busy} onClick={() => void submitAnswer(false)} className="min-h-14 rounded-md border border-white/25 bg-white/10 text-lg font-black hover:bg-white/15 disabled:opacity-60">No</button>
              </div> : <div className="rise mt-6 rounded-md border border-ice/40 bg-[var(--surface)] p-5" aria-live="polite">
                <p className="tag text-[var(--accent-soft)]">Reveal</p>
                <h3 className="mt-2 text-2xl font-black">{resolution.solution.is_goal ? "Goal!" : "No goal."}</h3>
                {resolution.solution.shooter && <p className="mt-1 text-paper/75">Shooter: {resolution.solution.shooter}</p>}
                {resolution.solution.xg != null && <p className="mt-1 text-paper/75">xG: {resolution.solution.xg.toFixed(3)}</p>}
                <p className="mt-3 text-xl font-extrabold text-[var(--accent)]">{resolution.correct ? "Correct" : "Close, but no"} · +{resolution.points} points</p>
                <button type="button" disabled={busy} onClick={() => void loadRound(0)} className="mt-4 rounded-md bg-white/10 px-4 py-2 font-bold hover:bg-white/15">Next scene</button>
              </div>}
            </> : <div className="py-12 text-center">
              <h2 className="display text-xl">No playable scene yet</h2>
              <p className="mt-2 text-paper/75">{error || "You have played every scene for now."}</p>
              <button type="button" onClick={() => void loadRound(guest ? skip : 0)} disabled={busy} className="mt-5 rounded-md border border-white/25 px-4 py-2 font-bold hover:bg-white/10">Try again</button>
            </div>}
            {error && round && <p role="alert" className="mt-4 rounded-md bg-red-950/50 p-3 text-sm text-red-200">{error}</p>}
            {(status || hint) && <p role="status" className="mt-4 text-sm text-paper/75">{status || hint}</p>}
          </section>

          <aside className="rounded-md border border-white/15 bg-[var(--surface)] p-5">
            <p className="tag text-[var(--accent-soft)]">Fan duel · Live data</p>
            <h2 className="display mt-1 text-xl">Team standings</h2>
            <p className="mt-2 text-sm text-paper/75">Average points per registered fan.</p>
            {standings.length ? <ol className="mt-4 space-y-2">{standings.map((row, index) => <li key={row.team} className="flex items-center justify-between gap-3 rounded-md bg-white/5 px-3 py-3 text-sm"><span className="font-bold"><span className="mr-2 text-[var(--accent)]">{index + 1}.</span>{row.team}</span><span className="whitespace-nowrap text-paper/75">{Number(row.avg_points).toFixed(1)} P · {row.participants}</span></li>)}</ol> : <p className="mt-4 text-sm text-paper/75">Loading standings, or there are no answers yet.</p>}
          </aside>
        </div>
        {error && fan === null && <p role="alert" className="mt-4 rounded-md bg-red-950/50 p-3 text-sm text-red-200">{error}</p>}
      </div>
    </main>
  );
}
