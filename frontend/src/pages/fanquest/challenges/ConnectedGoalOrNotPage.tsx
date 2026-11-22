import type { PreviewTransport } from "../../../lib/challengePreview";
import FanQuestLayout from "../../../components/FanQuestLayout";
import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router";
import { readFanProfile } from "../../../lib/fanProfile";
import { TOKEN_KEY, errorText, fetchFan as apiFetchFan, guestToken, logout as apiLogout, profileFromStorage, request as apiRequest, startWatching, watchParams, type Fan } from "../../../lib/fanApi";
import RoundClip from "./RoundClip";
import { ChallengeIntro, EmptyState, GameError, GameFoot, GameFrame, GameStatus, GuestPrompt, HitschSays, JoinGate, PrimaryButton } from "./ChallengeKit";
import { openSteps, useRunningPoints, useTrail } from "./gameSteps";
import GameThanks from "./GameThanks";
import { RevealLine, ShotCallButtons } from "./ShotCall";
import { revealText, type ShotAnswer, type ShotResolution as Resolution } from "./shotScoring";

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
    team_strength?: string;
  };
};

function fieldCoordinate(value: number | undefined, min: number, max: number, extent: number): number {
  if (value == null || !Number.isFinite(value)) return extent / 2;
  return Math.max(20, Math.min(extent - 20, ((value - min) / (max - min)) * extent));
}

export default function ConnectedGoalOrNotPage({ preview }: { preview?: PreviewTransport } = {}) {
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
  const [resolution, setResolution] = useState<Resolution | null>(null);
  const [watched, setWatched] = useState(false);
  // What the fan answered, as shown in the reveal line ("goal", "no goal", "blocked" …).
  const [choice, setChoice] = useState<string | null>(null);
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
    ? "Your answer is saved once. The solution stays hidden until you answer."
    : "Preview: you can watch the scenes. Sign up or log in to answer and see the reveal.";
  const signUp = () => navigate(`/register?next=${encodeURIComponent("/challenges/goal-or-not")}`);
  const logIn = () => navigate(`/register?mode=login&next=${encodeURIComponent("/challenges/goal-or-not")}`);
  const verify = () => navigate(`/verify-email?next=${encodeURIComponent("/challenges/goal-or-not")}`);

  const loadRound = useCallback(async (offset: number) => {
    setBusy(true);
    setFinished(false);
    setError("");
    setResolution(null);
    setWatched(false);
    setChoice(null);
    setStatus("");
    try {
      setRound(await request<Round>(`/api/v1/rounds/next?game_code=K1&skip=${offset}&${watchParams()}`));
    } catch (cause) {
      setRound(null);
      setFinished((cause as { status?: number } | null)?.status === 404);
      setError(errorText(cause, "The round could not be loaded.", { 404: "No new scenes right now. Check back soon." }));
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

  async function submitAnswer(answer: ShotAnswer, label: string) {
    if (!player || !round) return;
    setBusy(true);
    setError("");
    try {
      const result = await request<Resolution>(`/api/v1/rounds/${round.round_id}/answers`, {
        method: "POST",
        body: JSON.stringify({ answer }),
      });
      setChoice(label);
      setResolution(result);
      setStatus("Answer saved. Your points count for your team.");
    } catch (cause) {
      setError(errorText(cause, "Your answer could not be saved.", {
        403: "Sign up or log in to make your call.",
        409: "You have already answered this scene.",
        422: "That answer does not fit your knowledge level. Reload the page and try again.",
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

  const shot = round?.question.shot;
  const goalie = round?.question.goalie;
  const shotX = fieldCoordinate(shot?.x, -30, 30, 600);
  const shotY = fieldCoordinate(shot?.y, 15, -15, 255);
  const goalieX = fieldCoordinate(goalie?.x, -30, 30, 600);
  const goalieY = fieldCoordinate(goalie?.y, 15, -15, 255);

  // Neutral fans play for HC Davos (see fanApi), so they also get the HC Davos logo and mascot.
  const teamId = personalization.team ?? "hcd";
  const team = fan?.team ?? profile.team;
  const level = fan?.level ?? profile.level;
  const locked = Boolean(round?.question.has_clip && !watched && !resolution);
  const expert = level === "expert";
  const question = expert ? "How does this shot end?" : "Will this shot be a goal?";
  const points = useRunningPoints(resolution && round ? round.round_id : null, resolution?.points);
  const trail = useTrail(resolution && round ? round.round_id : null, resolution ? (resolution.correct ? "right" : "wrong") : null);
  const facts = round ? [
    round.period ? `Period ${round.period}` : null,
    round.question.shooting_team ? `${round.question.shooting_team} shooting` : null,
    round.question.distance_m != null ? `${round.question.distance_m} m out` : null,
    round.question.angle_deg != null ? `${round.question.angle_deg}° angle` : null,
    round.question.team_strength ?? null,
  ].filter(Boolean).join(" · ") : "";

  return (
    <FanQuestLayout profile={personalization} pageId="challenges" pageTitle="Goal or Not?">
      <GameFrame game="goal" points={player ? points : null} steps={!introOpen && fan && round ? openSteps(trail, round.round_id) : null} onHelp={introOpen ? undefined : () => setIntroOpen(true)}>
        {introOpen ? <ChallengeIntro
          teamId={teamId}
          pose={2}
          poseAlt="Hitsch waving hello"
          lead="Every scene stops just before the shot. Will the puck go in? Trust your hockey instinct and make the call."
          steps={[
            { title: "Watch the scene", text: "A real attack from the 2025 Spengler Cup. The clip stops just before the shot." },
            { title: "Make your call", text: expert ? "Goal, saved, blocked or missed? Decide before you see what happens." : "Goal or no goal? Decide before you see what happens." },
            { title: "See the reveal", text: `Watch how the scene ends. A right call is worth 10 points for ${team}, a wrong one earns nothing.` },
          ]}
          note={level === "expert"
            ? "Expert mode: you call the exact outcome and see the shot distance, angle and team strength. After the reveal you also get the shot's expected goals (xG)." : undefined}
          onStart={() => setIntroOpen(false)}
        />
        : fan === undefined ? <p className="gf-text">Loading …</p>
        : fan === null ? <JoinGate title="Ready for a round?" text={`Sign up or log in to make your calls and score for ${team}. Or just watch the scenes first.`} busy={busy} onSignUp={signUp} onLogIn={logIn} onWatch={() => void watchAsGuest()} />
        : round ? <>
          <div>
            {round.question.has_clip ? (resolution
              ? <RoundClip key={`reveal-${round.round_id}`} path={`/api/v1/rounds/${round.round_id}/reveal`} token={token} label="Reveal of the scene" withSound />
              : <RoundClip key={`clip-${round.round_id}`} path={`/api/v1/rounds/${round.round_id}/clip?${watchParams()}`} token={token} label="Game scene up to just before the shot" withSound={false} onEnded={() => setWatched(true)} />
            ) : <div className="gf-rink">
              <svg viewBox="0 0 600 255" role="img" aria-label="Rink with shot and goalie">
                <rect x="13" y="13" width="574" height="229" rx="52" fill="#F6FCFE" stroke="#739FB7" strokeWidth="4" />
                <path d="M300 15v225M153 20v215M447 20v215" stroke="#9ABBC8" strokeWidth="4" />
                <circle cx="300" cy="128" r="40" fill="none" stroke="#D55561" strokeWidth="3" />
                <path d="M33 98h9v60h-9M558 98h9v60h-9" fill="none" stroke="#D55561" strokeWidth="5" />
                <circle cx={goalieX} cy={goalieY} r="13" fill="#E6B93D" stroke="#704B08" strokeWidth="4" />
                <circle cx={shotX} cy={shotY} r="11" fill="#DA515C" stroke="white" strokeWidth="4" />
                <text x="300" y="231" textAnchor="middle" fontSize="11" fill="#476278">Shot · Goalie</text>
              </svg>
            </div>}
            <h2 className="gf-question">{question}</h2>
            {facts && <p className="gf-facts">{facts}</p>}
            {resolution && <div className="mt-5"><RevealLine resolution={resolution} expert={expert} team={round.question.shooting_team} /></div>}
            {error && <GameError>{error}</GameError>}
          </div>

          {!resolution && guest && !locked ? <GuestPrompt
            title={expert ? "Goal, saved, blocked or missed?" : "Goal or no goal?"}
            text={`${unverified ? "Verify your email address to make" : "Sign up or log in to make"} your call, score for ${team} and see how the scene ends.`}
            unverified={unverified} busy={busy} onVerify={verify} onSignUp={signUp} onLogIn={logIn}
            skipLabel="Next scene" onSkip={() => setSkip((value) => value + 1)}
          />
          : !resolution ? <GameFoot>
            <ShotCallButtons expert={expert} disabled={busy || locked} onAnswer={(answer, label) => void submitAnswer(answer, label)} />
            {locked && <p className="gf-calls-note">Watch the scene to the end, then make your call.</p>}
          </GameFoot>
          : <GameFoot>
            <HitschSays tone={resolution.correct ? "right" : "wrong"} title={resolution.correct ? `Right. +${resolution.points}` : "Not this time."}>{revealText(resolution, choice, expert)}</HitschSays>
            <PrimaryButton disabled={busy} onClick={() => void loadRound(0)}>Next scene</PrimaryButton>
          </GameFoot>}
        </> : <EmptyState title="No scene to play yet" text={error || "You have played every scene for now."}
          action={<button type="button" onClick={() => void loadRound(guest ? skip : 0)} disabled={busy} className="rd-btn is-ghost">Try again</button>} />}
        {error && fan === null && <GameError>{error}</GameError>}
        {fan && !introOpen && <GameStatus text={status || hint} registered={Boolean(fan?.registered)} onEnd={() => void endSession()} />}
      </GameFrame>
      <GameThanks play={resolution && round ? { key: round.round_id, game: "goal", points: resolution.points, right: resolution.correct ? 1 : 0 } : null} finished={finished} team={team} teamId={teamId} />
    </FanQuestLayout>
  );
}
