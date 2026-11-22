import type { PreviewTransport } from "../../../lib/challengePreview";
import FanQuestLayout from "../../../components/FanQuestLayout";
import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router";
import { TOKEN_KEY, errorText, fetchFan as apiFetchFan, guestToken, logout as apiLogout, profileFromStorage, request as apiRequest, startWatching, watchParams, type Fan } from "../../../lib/fanApi";
import { readFanProfile } from "../../../lib/fanProfile";
import RoundClip from "./RoundClip";
import PuckTrack from "./PuckTrack";
import { ChallengeIntro, EmptyState, GameError, GameFoot, GameFrame, GameStatus, GuestPrompt, HitschSays, JoinGate, PrimaryButton } from "./ChallengeKit";
import { openSteps, useRunningPoints, useTrail } from "./gameSteps";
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
    void fetchFan().then((current) => {
      // A guest token the backend no longer knows is of no use.
      if (!current) localStorage.removeItem(TOKEN_KEY);
      setFan(current);
    });
  }, [fetchFan]);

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

  // Neutral fans play for HC Davos (see fanApi), so they also get the HC Davos logo and mascot.
  const teamId = personalization.team ?? "hcd";
  const team = fan?.team ?? profile.team;
  const level = fan?.level ?? profile.level;
  const locked = Boolean(round?.question.has_clip && !watched && !resolution);
  const points = useRunningPoints(resolution && round ? round.round_id : null, resolution?.points);
  // Any points count as a hit on the progress bar; a guess worth nothing as a miss.
  const trail = useTrail(resolution && round ? round.round_id : null, resolution ? (resolution.points > 0 ? "right" : "wrong") : null);

  return (
    <FanQuestLayout profile={personalization} pageId="challenges" pageTitle="Tempo Check">
      <GameFrame game="tempo" points={player ? points : null} steps={!introOpen && fan && round ? openSteps(trail, round.round_id) : null} onHelp={introOpen ? undefined : () => setIntroOpen(true)}>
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
            ? "Expert mode: you guess to 0.1 km/h, and afterwards you'll see how the shot compares with the fastest one of the game." : undefined}
          onStart={() => setIntroOpen(false)}
        />
        : fan === undefined ? <p className="gf-text">Loading …</p>
        : fan === null ? <JoinGate title="Ready for a round?" text={`Sign up or log in to lock in guesses and score for ${team}. Or just watch the shots first.`} busy={busy} onSignUp={signUp} onLogIn={logIn} onWatch={() => void watchAsGuest()} />
        : round && scale ? <>
          <div>
            {round.question.has_clip && <RoundClip key={`clip-${round.round_id}`} path={`/api/v1/rounds/${round.round_id}/clip?${watchParams()}`} token={token} label="Game scene with the shot, without its speed" withSound={false} onEnded={() => setWatched(true)} />}
            <h2 className="gf-question">How fast was the shot?</h2>
            <p className="gf-facts">{[round.period ? `Period ${round.period}` : null, round.question.shooting_team ? `${round.question.shooting_team} shooting` : null, level === "expert" ? "Expert · 0.1 km/h steps" : "Beginner · 10 km/h steps"].filter(Boolean).join(" · ")}</p>
            <div className="mt-6">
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
            {!resolution && round.question.hint && <p className="gf-note text-center">{round.question.hint}</p>}
            {resolution && <div className="mt-5"><ShooterCard
              team={round.question.shooting_team}
              shooter={resolution.solution.shooter}
              stats={[
                { label: "Speed", value: resolution.solution.shot_speed_kmh, title: `${resolution.solution.shot_speed_kmh} km/h`, highlight: true },
                { label: "Guess", value: formatKmh(guess, scale.step) },
                { label: "Off by", value: resolution.deviation_kmh },
                ...(fastest ? [{ label: "Fastest", value: fastest.speed_kmh, title: `Fastest shot of the game: ${fastest.speed_kmh} km/h` }] : []),
              ]}
            /></div>}
            {error && <GameError>{error}</GameError>}
          </div>

          {!resolution && guest && !locked ? <GuestPrompt
            title={`Want to lock in ${formatKmh(guess, scale.step)} km/h?`}
            text={`${unverified ? "Verify your email address to lock" : "Sign up or log in to lock"} in your guess, score for ${team} and see the real speed.`}
            unverified={unverified} busy={busy} onVerify={verify} onSignUp={signUp} onLogIn={logIn}
            skipLabel="Next shot" onSkip={() => setSkip((value) => value + 1)}
          />
          : !resolution ? <GameFoot>
            <PrimaryButton disabled={busy || locked} onClick={() => void submitGuess()} arrow={false}>{busy ? "Sending …" : locked ? "Watch the shot first" : `Lock in ${formatKmh(guess, scale.step)} km/h`}</PrimaryButton>
          </GameFoot>
          : <GameFoot>
            <HitschSays tone={resolution.points ? "right" : "wrong"} title={`${RATINGS[resolution.points] ?? "Guessed"} ${resolution.points ? `+${resolution.points}` : ""}`}>
              You guessed {formatKmh(guess, scale.step)} km/h{resolution.deviation_kmh === 0 ? ", exactly right." : `, ${resolution.deviation_kmh} km/h off.`}
            </HitschSays>
            <PrimaryButton disabled={busy} onClick={() => void loadRound(0)}>Next shot</PrimaryButton>
          </GameFoot>}
        </> : <EmptyState title="No shot to play yet" text={error || "You have played every shot for now."}
          action={<button type="button" onClick={() => void loadRound(guest ? skip : 0)} disabled={busy} className="rd-btn is-ghost">Try again</button>} />}
        {error && fan === null && <GameError>{error}</GameError>}
        {fan && !introOpen && <GameStatus text={status || hint} registered={Boolean(fan?.registered)} onEnd={() => void endSession()} />}
      </GameFrame>
      <GameThanks play={resolution && round ? { key: round.round_id, game: "tempo", points: resolution.points, right: resolution.points > 0 ? 1 : 0 } : null} finished={finished} team={team} teamId={teamId} />
    </FanQuestLayout>
  );
}
