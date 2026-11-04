import FanQuestLayout from "../../../components/FanQuestLayout";
import { FillText } from "../../../components/Motion";
import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router";
import { TOKEN_KEY, errorText, profileFromStorage, request, type TeamStanding } from "../../../lib/fanApi";
import { readFanProfile } from "../../../lib/fanProfile";
import RoundClip from "./RoundClip";
import PuckTrack from "./PuckTrack";
import TempoIntro from "./TempoIntro";
import "../../../components/InfoQuest.css";
import { formatKmh } from "./tempoFormat";

type Scale = { min: number; max: number; step: number };
type Round = {
  round_id: number;
  game_code: string;
  level: string;
  period: number | null;
  question: {
    has_clip?: boolean;
    shooting_team?: string;
    scale: Scale;
    hint?: string;
    reference?: { speed_kmh: number; label: string };
  };
};
type Resolution = {
  points: number;
  deviation_kmh: number;
  solution: {
    shot_speed_kmh: number;
    shooter?: string;
    fastest_shot?: { speed_kmh: number; shooter?: string };
  };
};

// Same rule as TEMPO_POINTS in the backend; shown here for transparency only.
const TIERS = [
  { label: "Within 5 km/h", points: 10 },
  { label: "Within 10 km/h", points: 7 },
  { label: "Within 20 km/h", points: 4 },
  { label: "Further off", points: 0 },
];
const CUP_MASCOT = "/images/mascots/cup_mascot3.png";
// Hitsch's reaction by points: trophy, cheering, thumbs up, pointing at the next shot.
const REACTION_POSE: Record<number, number> = { 10: 6, 7: 5, 4: 1, 0: 3 };
const INTRO_SEEN_KEY = "hitsch-fan-quest.tempo-intro-seen";

function introSeen(): boolean {
  try { return localStorage.getItem(INTRO_SEEN_KEY) === "true"; } catch { return false; }
}

function markIntroSeen() {
  try { localStorage.setItem(INTRO_SEEN_KEY, "true"); } catch { /* The intro just shows again next time. */ }
}

/** Reopens Hitsch's intro; it shows by itself on the first visit. */
function HowToPlayButton({ onClick }: { onClick: () => void }) {
  return <span className="info-quest tc-info">
    <button type="button" onClick={onClick} className="info-quest-trigger" aria-label="How to play Tempo Check" title="How to play">
      <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="M12 11v6m0-10v.1" /></svg>
    </button>
  </span>;
}
const RATINGS: Record<number, string> = { 10: "Spot on!", 7: "Very close", 4: "Good eye", 0: "Missed" };

/** Rounds to the step size without float leftovers such as 120.00000000000001. */
function snap(value: number, step: number): number {
  return Number((Math.round(value / step) * step).toFixed(step < 1 ? 1 : 0));
}

function scaleStart({ min, max, step }: Scale): number {
  return snap(min + (max - min) / 2, step);
}

export default function TempoCheckPage() {
  const navigate = useNavigate();
  const [personalization] = useState(readFanProfile);
  const [profile] = useState(profileFromStorage);
  const [token, setToken] = useState(() => localStorage.getItem(TOKEN_KEY) ?? "");
  const [round, setRound] = useState<Round | null>(null);
  const [guess, setGuess] = useState(120);
  const [resolution, setResolution] = useState<Resolution | null>(null);
  const [watched, setWatched] = useState(false);
  const [introOpen, setIntroOpen] = useState(() => !introSeen());
  const [standings, setStandings] = useState<TeamStanding[]>([]);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");

  const loadStandings = useCallback(async () => {
    try {
      setStandings(await request<TeamStanding[]>("/api/v1/leaderboard/teams"));
    } catch {
      // The challenge still works if the public leaderboard is temporarily unavailable.
    }
  }, []);

  const loadNextRound = useCallback(async (activeToken: string) => {
    setBusy(true);
    setError("");
    setResolution(null);
    setWatched(false);
    try {
      const next = await request<Round>("/api/v1/rounds/next?game_code=K2", activeToken);
      setRound(next);
      setGuess(scaleStart(next.question.scale));
      setStatus("Your guess is saved once. The real speed stays hidden until then.");
    } catch (cause) {
      setRound(null);
      setError(errorText(cause, "The round could not be loaded.", {
        401: "Your session has expired. End the session and connect again.",
        404: "There are no open Tempo Check rounds yet. Scenes need to be imported and K2 rounds generated first.",
      }));
    } finally {
      setBusy(false);
    }
  }, []);

  useEffect(() => {
    void loadStandings();
    if (token) void loadNextRound(token);
  }, [loadNextRound, loadStandings, token]);

  async function startSession() {
    setBusy(true);
    setError("");
    try {
      const fan = await request<{ token: string }>("/api/v1/fans", undefined, {
        method: "POST",
        body: JSON.stringify(profile),
      });
      localStorage.setItem(TOKEN_KEY, fan.token);
      setToken(fan.token);
      await loadStandings();
    } catch (cause) {
      setError(errorText(cause, "The backend is not reachable."));
      setBusy(false);
    }
  }

  async function submitGuess() {
    if (!token || !round) return;
    setBusy(true);
    setError("");
    try {
      const result = await request<Resolution>(`/api/v1/rounds/${round.round_id}/answers`, token, {
        method: "POST",
        body: JSON.stringify({ answer: { speed_kmh: guess } }),
      });
      setResolution(result);
      setStatus("The API checked your guess and saved your points in PostgreSQL.");
      await loadStandings();
    } catch (cause) {
      setError(errorText(cause, "Your guess could not be saved.", {
        403: "This round does not match your knowledge level.",
        409: "You have already answered this round.",
        422: `Your guess must be between ${round.question.scale.min} and ${round.question.scale.max} km/h.`,
      }));
    } finally {
      setBusy(false);
    }
  }

  async function closeIntro() {
    markIntroSeen();
    setIntroOpen(false);
    if (!token) await startSession();
  }

  function endSession() {
    localStorage.removeItem(TOKEN_KEY);
    setToken(""); setRound(null); setResolution(null); setError("");
    setStatus("Local session token removed.");
  }

  const scale = round?.question.scale;
  const reference = round?.question.reference;
  const fastest = resolution?.solution.fastest_shot;
  const fastestShare = fastest && resolution
    ? Math.min(100, Math.round((resolution.solution.shot_speed_kmh / fastest.speed_kmh) * 100))
    : 0;

  // Neutral fans play for HC Davos (see fanApi), so they also get the HC Davos logo and mascot.
  const teamId = personalization.team ?? "hcd";
  const locked = Boolean(round?.question.has_clip && !watched && !resolution);

  return (
    <FanQuestLayout profile={personalization} pageId="challenges" pageTitle="Tempo Check">
      <div className="fanquest-body stagger mx-auto max-w-[1180px]">
        <div className="mb-6 grid grid-cols-[minmax(0,1fr)_auto] items-end gap-3">
          <div className="min-w-0">
            <button type="button" onClick={() => navigate("/challenges")} className="text-sm font-semibold text-paper/75 hover:text-paper">← All challenges</button>
            <h2 className="fanquest-page-title display mt-2 text-3xl sm:text-5xl"><span>Tempo</span>{" "}<FillText outline>Check.</FillText></h2>
            <p className="mt-2 text-base text-paper/75">Watch the shot. Slide the puck to your guess.</p>
          </div>
          <div className="fan-glass flex items-center gap-2 rounded-md border border-white/15 bg-[var(--surface)] px-3 py-2">
            <img src={`/images/logos/${teamId}_logo.png`} alt="" className="h-9 w-9 shrink-0 object-contain" />
            <div className="min-w-0"><p className="text-xs text-paper/75">Playing for</p><p className="text-sm font-bold">{profile.team}</p></div>
          </div>
        </div>

        <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1.6fr)_minmax(290px,.8fr)]">
          <section className="fan-glass rounded-md border border-white/15 bg-[var(--surface)] p-5 sm:p-7">
            {introOpen ? <TempoIntro teamId={teamId} team={profile.team} level={profile.level} busy={busy} onStart={() => void closeIntro()} />
            : !token ? <div className="py-10">
              <div className="flex items-start justify-between gap-4">
                <h3 className="display text-2xl sm:text-3xl">Ready for a round?</h3>
                <HowToPlayButton onClick={() => setIntroOpen(true)} />
              </div>
              <p className="mt-3 max-w-md text-paper/75">You play as {profile.nickname} ({profile.level === "expert" ? "Expert" : "Beginner"}). Your guesses count for {profile.team} in the Fan Duel.</p>
              <button type="button" onClick={startSession} disabled={busy} className="mt-6 min-h-12 rounded-md bg-[var(--accent)] px-6 font-extrabold text-ink hover:bg-[var(--accent-hover)] disabled:opacity-60">{busy ? "Connecting …" : "Start playing"}</button>
            </div> : round && scale ? <>
              <div className="flex items-start justify-between gap-4">
                <h3 className="display text-2xl sm:text-3xl">How fast was the shot?</h3>
                <HowToPlayButton onClick={() => setIntroOpen(true)} />
              </div>
              <p className="mt-2 text-sm text-paper/70">{[round.period ? `Period ${round.period}` : null, round.question.shooting_team ? `${round.question.shooting_team} shooting` : null, profile.level === "expert" ? "Expert · 0.1 km/h steps" : "Beginner · 10 km/h steps"].filter(Boolean).join(" · ")}</p>
              {round.question.has_clip && <RoundClip key={`clip-${round.round_id}`} path={`/api/v1/rounds/${round.round_id}/clip`} token={token} label="Game scene with the shot, without its speed" withSound={false} onEnded={() => setWatched(true)} />}

              <div className="mt-8">
                <PuckTrack
                  scale={scale}
                  guess={guess}
                  onChange={(value) => setGuess(snap(value, scale.step))}
                  disabled={busy}
                  locked={locked}
                  actual={resolution?.solution.shot_speed_kmh}
                  markers={[
                    ...(reference ? [{ value: reference.speed_kmh, label: `Car ${reference.speed_kmh}` }] : []),
                    ...(fastest ? [{ value: fastest.speed_kmh, label: `Fastest ${fastest.speed_kmh}` }] : []),
                  ]}
                />
              </div>
              {!resolution && round.question.hint && <p className="mt-4 text-center text-sm text-paper/75">{round.question.hint}</p>}

              {!resolution
                ? <button type="button" disabled={busy || locked} onClick={() => void submitGuess()} className="mt-5 min-h-12 w-full rounded-md bg-[var(--accent)] text-base font-extrabold text-ink hover:bg-[var(--accent-hover)] disabled:opacity-50">{busy ? "Sending …" : locked ? "Watch the shot first" : `Lock in ${formatKmh(guess, scale.step)} km/h`}</button>
                : <div className="mt-6 flex flex-wrap items-center justify-between gap-4">
                  <p className="w-full font-mono text-sm text-[var(--accent)] lg:hidden">{RATINGS[resolution.points] ?? "Guessed"} · {resolution.points ? `+${resolution.points} points` : "no points"}</p>
                  <p className="text-base text-paper/80">You guessed <strong className="text-paper">{formatKmh(guess, scale.step)} km/h</strong>{resolution.deviation_kmh === 0 ? ", exactly right." : <>, <strong className="text-paper">{resolution.deviation_kmh} km/h</strong> off.</>}{resolution.solution.shooter ? ` Shot by ${resolution.solution.shooter}.` : ""}</p>
                  <button type="button" disabled={busy} onClick={() => void loadNextRound(token)} className="min-h-12 rounded-md bg-[var(--accent)] px-6 font-extrabold text-ink hover:bg-[var(--accent-hover)] disabled:opacity-60">Next shot</button>
                </div>}
            </> : <div className="py-10">
              <h3 className="display text-2xl">No shot to play yet</h3>
              <p className="mt-3 max-w-md text-paper/75">{error || "The database has no open K2 rounds yet."}</p>
              <button type="button" onClick={() => void loadNextRound(token)} disabled={busy} className="mt-5 min-h-12 rounded-md border border-white/25 px-5 font-bold hover:bg-white/10">Try again</button>
            </div>}
            {error && round && <p role="alert" className="mt-4 rounded-md bg-red-950/50 p-3 text-sm text-red-200">{error}</p>}
            {token && !introOpen && <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-4 text-sm text-paper/60">
              <p role="status">{status}</p>
              <button type="button" onClick={endSession} className="font-semibold text-paper/75 underline-offset-4 hover:text-paper hover:underline">End session</button>
            </div>}
          </section>

          <div className="grid gap-5 lg:sticky lg:top-6">
            <section aria-labelledby="tc-scoring" className="fan-glass overflow-hidden rounded-md border border-white/15 bg-[var(--surface)] p-5">
              {resolution ? <div className="flex items-end justify-between gap-3">
                <div>
                  <h3 id="tc-scoring" className="display text-3xl">{RATINGS[resolution.points] ?? "Guessed"}</h3>
                  <p className="mt-1 font-mono text-sm text-[var(--accent-soft)]">{resolution.points ? `+${resolution.points} points for ${profile.team}` : "No points this time"}</p>
                </div>
                <img
                  src={`/images/mascots/${teamId}_mascot${REACTION_POSE[resolution.points] ?? 3}.png`}
                  onError={(event) => { const img = event.currentTarget; if (!img.src.endsWith(CUP_MASCOT)) img.src = CUP_MASCOT; }}
                  alt=""
                  className="tc-mascot -mb-5 h-28 w-auto shrink-0 object-contain"
                />
              </div> : <>
                <h3 id="tc-scoring" className="text-lg font-extrabold">How points work</h3>
                <p className="mt-1 text-sm text-paper/70">The closer your guess, the more you score for your team.</p>
              </>}
              <ol className="tc-tiers">
                {TIERS.map((tier) => <li key={tier.label} className="tc-tier" data-hit={resolution?.points === tier.points || undefined}>
                  <span>{tier.label}</span><span className="tc-tier-points">{tier.points} pts</span>
                </li>)}
              </ol>
              {fastest && resolution && <p className="mt-4 border-t border-white/10 pt-4 text-sm text-paper/75">
                Fastest shot of the game: <strong className="text-paper">{fastest.speed_kmh} km/h</strong>{fastest.shooter ? ` by ${fastest.shooter}` : ""}. This one reached {fastestShare} % of it.
              </p>}
            </section>

            <section aria-labelledby="tc-standings" className="fan-glass rounded-md border border-white/15 bg-[var(--surface)] p-5">
              <h3 id="tc-standings" className="text-lg font-extrabold">Fan Duel</h3>
              <p className="mt-1 text-sm text-paper/70">Average points per fan and team.</p>
              {standings.length ? <ol className="mt-4 space-y-1">{standings.map((row, index) => <li key={row.team} className="flex items-center justify-between gap-3 rounded-md px-3 py-2.5 text-sm odd:bg-white/5">
                <span className="min-w-0 truncate font-bold"><span className="mr-2 font-mono text-[var(--accent)]">{index + 1}</span>{row.team}</span>
                <span className="whitespace-nowrap font-mono text-paper/75">{Number(row.avg_points).toFixed(1)} pts · {row.participants} fans</span>
              </li>)}</ol> : <p className="mt-4 text-sm text-paper/75">No answers yet. Yours could be the first.</p>}
            </section>
          </div>
        </div>
        {error && !round && !token && <p role="alert" className="mt-4 rounded-md bg-red-950/50 p-3 text-sm text-red-200">{error}</p>}
      </div>
    </FanQuestLayout>
  );
}
