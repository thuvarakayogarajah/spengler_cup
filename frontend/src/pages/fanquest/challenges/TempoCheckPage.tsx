import type { PreviewTransport } from "../../../lib/challengePreview";
import FanQuestLayout from "../../../components/FanQuestLayout";
import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router";
import { TOKEN_KEY, errorText, fetchFan as apiFetchFan, guestToken, logout as apiLogout, profileFromStorage, request as apiRequest, startWatching, watchParams, type Fan, type TeamStanding } from "../../../lib/fanApi";
import { readFanProfile } from "../../../lib/fanProfile";
import RoundClip from "./RoundClip";
import PuckTrack from "./PuckTrack";
import { ChallengeTitle, ChallengeIntro, FanDuelPanel, HowToPlayButton, PlayingFor, ScoringPanel } from "./ChallengeKit";
import GameThanks from "./GameThanks";
import { formatKmh } from "./tempoFormat";
import { ShooterCard } from "./PlayerCardKit";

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
// Hitsch's reaction by points: trophy, cheering, thumbs up, pointing at the next shot.
const REACTION_POSE: Record<number, number> = { 10: 6, 7: 5, 4: 1, 0: 3 };
const RATINGS: Record<number, string> = { 10: "Spot on!", 7: "Very close", 4: "Good eye", 0: "Missed" };

/** Rounds to the step size without float leftovers such as 120.00000000000001. */
function snap(value: number, step: number): number {
  return Number((Math.round(value / step) * step).toFixed(step < 1 ? 1 : 0));
}

function scaleStart({ min, max, step }: Scale): number {
  return snap(min + (max - min) / 2, step);
}

export default function TempoCheckPage({ preview }: { preview?: PreviewTransport } = {}) {
  const request = preview?.request ?? apiRequest;
  const fetchFan = preview?.fetchFan ?? apiFetchFan;
  const logout = preview?.logout ?? apiLogout;
  const navigate = useNavigate();
  const [personalization] = useState(readFanProfile);
  const [profile] = useState(profileFromStorage);
  // undefined while checking, null when the backend knows neither a session nor a guest token.
  const [fan, setFan] = useState<Fan | null | undefined>(undefined);
  const [skip, setSkip] = useState(0);
  const [round, setRound] = useState<Round | null>(null);
  const [guess, setGuess] = useState(120);
  const [resolution, setResolution] = useState<Resolution | null>(null);
  const [watched, setWatched] = useState(false);
  // Hitsch explains the game every time it is opened; the info button brings it back.
  const [introOpen, setIntroOpen] = useState(true);
  const [standings, setStandings] = useState<TeamStanding[]>([]);
  const [busy, setBusy] = useState(false);
  // Every round is played: the moment for the thank-you window.
  const [finished, setFinished] = useState(false);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const token = guestToken();
  // Accounts play once their email is verified; until then they watch like guests.
  const player = Boolean(fan?.registered && fan.email_verified);
  const unverified = Boolean(fan?.registered && !fan.email_verified);
  const guest = fan ? !player : false;
  const hint = !fan ? "" : unverified
    ? "Verify your email address to play. Until then you can watch."
    : player
    ? "Your guess is saved once. The real speed stays hidden until then."
    : "Preview: you can watch the shots and try the puck. Sign up or log in to lock in guesses.";
  const signUp = () => navigate(`/register?next=${encodeURIComponent("/challenges/tempo-check")}`);
  const logIn = () => navigate(`/register?mode=login&next=${encodeURIComponent("/challenges/tempo-check")}`);
  const verify = () => navigate(`/verify-email?next=${encodeURIComponent("/challenges/tempo-check")}`);

  const loadStandings = useCallback(async () => {
    try {
      setStandings(await request<TeamStanding[]>("/api/v1/leaderboard/teams"));
    } catch {
      // The challenge still works if the public leaderboard is temporarily unavailable.
    }
  }, [request]);

  const loadRound = useCallback(async (offset: number) => {
    setBusy(true);
    setFinished(false);
    setError("");
    setResolution(null);
    setWatched(false);
    setStatus("");
    try {
      const next = await request<Round>(`/api/v1/rounds/next?game_code=K2&skip=${offset}&${watchParams()}`);
      setRound(next);
      setGuess(scaleStart(next.question.scale));
    } catch (cause) {
      setRound(null);
      setFinished((cause as { status?: number } | null)?.status === 404);
      setError(errorText(cause, "The round could not be loaded.", {
        404: "No new shots right now. Check back soon.",
      }));
    } finally {
      setBusy(false);
    }
  }, [request]);

  useEffect(() => {
    void loadStandings();
    void fetchFan().then((current) => {
      // A guest token the backend no longer knows is of no use.
      if (!current) localStorage.removeItem(TOKEN_KEY);
      setFan(current);
    });
  }, [loadStandings, fetchFan]);

  useEffect(() => {
    if (!fan) return;
    void loadRound(player ? 0 : skip);
  }, [fan, player, skip, loadRound]);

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

  async function submitGuess() {
    if (!player || !round) return;
    setBusy(true);
    setError("");
    try {
      const result = await request<Resolution>(`/api/v1/rounds/${round.round_id}/answers`, {
        method: "POST",
        body: JSON.stringify({ answer: { speed_kmh: guess } }),
      });
      setResolution(result);
      setStatus("Guess saved. Your points count for your team.");
      await loadStandings();
    } catch (cause) {
      setError(errorText(cause, "Your guess could not be saved.", {
        403: "Sign up or log in to lock in your guess.",
        409: "You have already answered this shot.",
        422: `Your guess must be between ${round.question.scale.min} and ${round.question.scale.max} km/h.`,
      }));
    } finally {
      setBusy(false);
    }
  }

  async function endSession() {
    await logout();
    // Same as Log out in the sidebar: back to Home with a fresh page.
    if (fan?.registered) return window.location.assign("/home");
    setFan(null); setRound(null); setResolution(null); setError(""); setSkip(0);
    setStatus("Preview ended.");
  }

  const scale = round?.question.scale;
  const fastest = resolution?.solution.fastest_shot;
  const fastestShare = fastest && resolution
    ? Math.min(100, Math.round((resolution.solution.shot_speed_kmh / fastest.speed_kmh) * 100))
    : 0;

  // Neutral fans play for HC Davos (see fanApi), so they also get the HC Davos logo and mascot.
  const teamId = personalization.team ?? "hcd";
  const team = fan?.team ?? profile.team;
  const level = fan?.level ?? profile.level;
  const locked = Boolean(round?.question.has_clip && !watched && !resolution);

  return (
    <FanQuestLayout profile={personalization} pageId="challenges" pageTitle="Tempo Check">
      <div className="fanquest-body ck-game-page stagger mx-auto max-w-[1180px]">
        <div className="ck-game-header">
          <div className="min-w-0">
            <button type="button" onClick={() => navigate("/challenges")} className="text-sm font-semibold text-paper/75 hover:text-paper">← All challenges</button>
            <ChallengeTitle game="tempo" />
            <p className="mt-2 text-base text-paper/75">Watch the shot. Slide the puck to your guess.</p>
          </div>
          <PlayingFor teamId={teamId} team={team} game="tempo" />
        </div>

        <div className="ck-game-layout" data-stage={introOpen ? "rules" : "playing"}>
          <section className="ck-main fan-glass rounded-md border border-white/15 bg-[var(--surface)] p-5 sm:p-7">
            {introOpen ? <ChallengeIntro
              teamId={teamId}
              pose={4}
              poseAlt="Hitsch skating with a puck"
              lead="The tracking system measured the speed of every shot in the game. Can you guess it just by watching? Show me your eye for speed."
              steps={[
                { title: "Watch the shot", text: "A real shot from the 2025 Spengler Cup, without the speed." },
                { title: "Slide the puck", text: "Drag the puck along the ice to the speed you think it had." },
                { title: "Lock it in", text: `The closer you are, the more points for ${team}. Spot on within 5 km/h is worth 10.` },
              ]}
              note={level === "expert"
                ? "Expert mode: you guess to 0.1 km/h, and afterwards you'll see how the shot compares with the fastest one of the game."
                : "Beginner mode: you move in 10 km/h steps. For comparison, a car on a country road drives at 80 km/h."}
              onStart={() => setIntroOpen(false)}
            />
            : fan === undefined ? <p className="py-10 text-paper/75">Loading …</p>
            : fan === null ? <div className="py-10">
              <div className="flex items-start justify-between gap-4">
                <h3 className="display text-2xl sm:text-3xl">Ready for a round?</h3>
                <HowToPlayButton game="Tempo Check" onClick={() => setIntroOpen(true)} />
              </div>
              <p className="mt-3 max-w-md text-paper/75">Sign up or log in to lock in guesses and score for {team} in the Fan Duel. Or just watch the shots first.</p>
              <div className="mt-6 flex flex-wrap gap-3">
                <button type="button" onClick={signUp} className="min-h-12 rounded-md bg-[var(--accent)] px-6 font-extrabold text-ink hover:bg-[var(--accent-hover)]">Sign up to play</button>
                <button type="button" onClick={logIn} className="min-h-12 rounded-md border border-white/25 px-6 font-bold hover:bg-white/10">Log in</button>
                <button type="button" onClick={() => void watchAsGuest()} disabled={busy} className="min-h-12 rounded-md border border-white/25 px-6 font-bold hover:bg-white/10 disabled:opacity-60">{busy ? "Connecting …" : "Just watch"}</button>
              </div>
            </div> : round && scale ? <>
              <div className="flex items-start justify-between gap-4">
                <h3 className="display text-2xl sm:text-3xl">How fast was the shot?</h3>
                <HowToPlayButton game="Tempo Check" onClick={() => setIntroOpen(true)} />
              </div>
              <p className="mt-2 text-sm text-paper/70">{[round.period ? `Period ${round.period}` : null, round.question.shooting_team ? `${round.question.shooting_team} shooting` : null, level === "expert" ? "Expert · 0.1 km/h steps" : "Beginner · 10 km/h steps"].filter(Boolean).join(" · ")}</p>
              <div className={`tc-scene-layout ${round.question.has_clip ? "tc-scene-with-clip" : ""}`}>
              {round.question.has_clip && <RoundClip key={`clip-${round.round_id}`} path={`/api/v1/rounds/${round.round_id}/clip?${watchParams()}`} token={token} label="Game scene with the shot, without its speed" withSound={false} onEnded={() => setWatched(true)} />}

              <div className="mt-8">
                <PuckTrack
                  scale={scale}
                  guess={guess}
                  onChange={(value) => setGuess(snap(value, scale.step))}
                  disabled={busy}
                  locked={locked}
                  actual={resolution?.solution.shot_speed_kmh}
                  markers={fastest ? [{ value: fastest.speed_kmh, label: `Fastest ${fastest.speed_kmh}` }] : []}
                />
              </div>
              </div>
              {!resolution && round.question.hint && <p className="mt-4 text-center text-sm text-paper/75">{round.question.hint}</p>}

              {!resolution && guest && !locked ? <div className="mt-5 rounded-md border border-white/15 bg-white/5 p-5">
                <p className="font-bold">Want to lock in {formatKmh(guess, scale.step)} km/h?</p>
                <p className="mt-1 text-sm text-paper/75">{unverified ? "Verify your email address to lock" : "Sign up or log in to lock"} in your guess, score for {team} and see the real speed.</p>
                <div className="mt-4 flex flex-wrap gap-3">
                  {unverified ? <button type="button" onClick={verify} className="min-h-12 rounded-md bg-[var(--accent)] px-6 font-extrabold text-ink hover:bg-[var(--accent-hover)]">Verify email</button> : <>
                    <button type="button" onClick={signUp} className="min-h-12 rounded-md bg-[var(--accent)] px-6 font-extrabold text-ink hover:bg-[var(--accent-hover)]">Sign up to play</button>
                    <button type="button" onClick={logIn} className="min-h-12 rounded-md border border-white/25 px-6 font-bold hover:bg-white/10">Log in</button>
                  </>}
                  <button type="button" disabled={busy} onClick={() => setSkip((value) => value + 1)} className="min-h-12 rounded-md bg-white/10 px-5 font-bold hover:bg-white/15 disabled:opacity-60">Next shot</button>
                </div>
              </div>
              : !resolution
                ? <button type="button" disabled={busy || locked} onClick={() => void submitGuess()} className="mt-5 min-h-12 w-full rounded-md bg-[var(--accent)] text-base font-extrabold text-ink hover:bg-[var(--accent-hover)] disabled:opacity-50">{busy ? "Sending …" : locked ? "Watch the shot first" : `Lock in ${formatKmh(guess, scale.step)} km/h`}</button>
                : <div className="mt-6 flex flex-wrap items-center justify-between gap-4">
                  <p className="w-full font-mono text-sm text-[var(--accent)] lg:hidden">{RATINGS[resolution.points] ?? "Guessed"} · {resolution.points ? `+${resolution.points} points` : "no points"}</p>
                  <p className="text-base text-paper/80">You guessed <strong className="text-paper">{formatKmh(guess, scale.step)} km/h</strong>{resolution.deviation_kmh === 0 ? ", exactly right." : <>, <strong className="text-paper">{resolution.deviation_kmh} km/h</strong> off.</>}</p>
                  <ShooterCard
                    team={round.question.shooting_team}
                    shooter={resolution.solution.shooter}
                    stats={[
                      { label: "Speed", value: resolution.solution.shot_speed_kmh, title: `${resolution.solution.shot_speed_kmh} km/h`, highlight: true },
                      { label: "Guess", value: formatKmh(guess, scale.step) },
                      { label: "Off by", value: resolution.deviation_kmh },
                      ...(fastest ? [{ label: "Fastest", value: fastest.speed_kmh, title: `Fastest shot of the game: ${fastest.speed_kmh} km/h` }] : []),
                    ]}
                  />
                  <button type="button" disabled={busy} onClick={() => void loadRound(0)} className="min-h-12 rounded-md bg-[var(--accent)] px-6 font-extrabold text-ink hover:bg-[var(--accent-hover)] disabled:opacity-60">Next shot</button>
                </div>}
            </> : <div className="py-10">
              <h3 className="display text-2xl">No shot to play yet</h3>
              <p className="mt-3 max-w-md text-paper/75">{error || "You have played every shot for now."}</p>
              <button type="button" onClick={() => void loadRound(guest ? skip : 0)} disabled={busy} className="mt-5 min-h-12 rounded-md border border-white/25 px-5 font-bold hover:bg-white/10">Try again</button>
            </div>}
            {error && round && <p role="alert" className="mt-4 rounded-md bg-red-950/50 p-3 text-sm text-red-200">{error}</p>}
            {fan && !introOpen && <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-4 text-sm text-paper/60">
              <p role="status">{status || hint}</p>
              <button type="button" onClick={() => void endSession()} className="font-semibold text-paper/75 underline-offset-4 hover:text-paper hover:underline">{fan?.registered ? "Log out" : "End preview"}</button>
            </div>}
          </section>

          <div className="ck-sidebar">
            <ScoringPanel
              tiers={TIERS}
              intro="The closer your guess, the more you score for your team."
              result={resolution ? { points: resolution.points, rating: RATINGS[resolution.points] ?? "Guessed", pose: REACTION_POSE[resolution.points] ?? 3 } : undefined}
              teamId={teamId}
              team={team}
            >
              {fastest && resolution && <p className="mt-4 border-t border-white/10 pt-4 text-sm text-paper/75">
                Fastest shot of the game: <strong className="text-paper">{fastest.speed_kmh} km/h</strong>{fastest.shooter ? ` by ${fastest.shooter}` : ""}. This one reached {fastestShare} % of it.
              </p>}
            </ScoringPanel>
            <FanDuelPanel standings={standings} teamId={teamId} />
          </div>
        </div>
        {error && fan === null && <p role="alert" className="mt-4 rounded-md bg-red-950/50 p-3 text-sm text-red-200">{error}</p>}
      </div>
      <GameThanks play={resolution && round ? { key: round.round_id, game: "tempo", points: resolution.points } : null} finished={finished} team={team} teamId={teamId} />
    </FanQuestLayout>
  );
}
