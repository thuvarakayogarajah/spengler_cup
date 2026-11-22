import type { PreviewTransport } from "../../../lib/challengePreview";
import FanQuestLayout from "../../../components/FanQuestLayout";
import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router";
import { TOKEN_KEY, errorText, fetchFan as apiFetchFan, logout as apiLogout, profileFromStorage, request as apiRequest, startWatching, watchParams, type Fan } from "../../../lib/fanApi";
import { readFanProfile } from "../../../lib/fanProfile";
import { prefersReducedMotion } from "../../../lib/motion";
import { ChallengeIntro, EmptyState, GameError, GameFoot, GameFrame, GameStatus, GuestPrompt, HitschSays, JoinGate, PrimaryButton } from "./ChallengeKit";
import GameThanks from "./GameThanks";
import { CountUp, GameTimeline, RevealTimeline, SortableTimeline, type Card, type Moment } from "./ChronicleParts";
import ChroniclePlayers from "./ChroniclePlayers";
import "./GameChronicle.css";

type Round = {
  round_id: number;
  level: string;
  period: number | null;
  question: { cards: Card[]; up_to_period: number; home_team: string; away_team: string };
};
type Resolution = {
  points: number;
  correct: boolean;
  placed_right: boolean[];
  solution: { order: string[]; events: Moment[] };
};

// The lock clicks shut before the reveal starts; then one card every REVEAL_STEP_MS.
const LOCK_MS = 450;
const REVEAL_STEP_MS = 550;

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export default function GameChroniclePage({ preview }: { preview?: PreviewTransport } = {}) {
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
  const [order, setOrder] = useState<string[]>([]);
  const [resolution, setResolution] = useState<Resolution | null>(null);
  const [locking, setLocking] = useState(false);
  // Cards revealed so far; the points count up once all of them are shown.
  const [step, setStep] = useState(0);
  // Hitsch explains the game every time it is opened; the info button brings it back.
  const [introOpen, setIntroOpen] = useState(true);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  // Accounts play once their email is verified; until then they watch like guests.
  const player = Boolean(fan?.registered && fan.email_verified);
  const unverified = Boolean(fan?.registered && !fan.email_verified);
  const guest = fan ? !player : false;
  const hint = !fan ? "" : unverified
    ? "Verify your email address to play. Until then you can watch."
    : player
    ? "Your order is saved once. The times stay hidden until then."
    : "Preview: you can sort the cards. Sign up or log in to lock in your order.";
  const signUp = () => navigate(`/register?next=${encodeURIComponent("/challenges/game-chronicle")}`);
  const logIn = () => navigate(`/register?mode=login&next=${encodeURIComponent("/challenges/game-chronicle")}`);
  const verify = () => navigate(`/verify-email?next=${encodeURIComponent("/challenges/game-chronicle")}`);

  const loadRound = useCallback(async (offset: number) => {
    setBusy(true);
    setError("");
    setResolution(null);
    setStep(0);
    setStatus("");
    try {
      const next = await request<Round>(`/api/v1/rounds/next?game_code=L3&skip=${offset}&${watchParams()}`);
      setRound(next);
      setOrder(next.question.cards.map((card) => card.card_id));
    } catch (cause) {
      setRound(null);
      setError(errorText(cause, "The round could not be loaded.", {
        // A 404 means none is left for this fan: all played, or no period has ended yet.
        404: "You have sorted every chronicle so far. A new one opens after the next period.",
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

  // Reveal one card after the other; with reduced motion everything at once.
  const total = resolution?.solution.events.length ?? 0;
  useEffect(() => {
    if (!resolution || step >= total) return;
    const timer = setTimeout(() => setStep(prefersReducedMotion() ? total : step + 1), step === 0 ? 150 : REVEAL_STEP_MS);
    return () => clearTimeout(timer);
  }, [resolution, step, total]);
  const revealDone = resolution != null && step >= total;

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

  async function submitOrder() {
    if (!player || !round) return;
    setBusy(true);
    setLocking(true);
    setError("");
    try {
      const [result] = await Promise.all([
        request<Resolution>(`/api/v1/rounds/${round.round_id}/answers`, {
          method: "POST",
          body: JSON.stringify({ answer: { order } }),
        }),
        // The lock animation always plays to the end, even on a fast connection.
        wait(prefersReducedMotion() ? 0 : LOCK_MS),
      ]);
      setStep(0);
      setResolution(result);
      setStatus("Order saved. Your points count for your team.");
    } catch (cause) {
      setError(errorText(cause, "Your order could not be saved.", {
        403: "Sign up or log in to lock in your order.",
        409: "You have already sorted this chronicle.",
        422: "Every card needs exactly one place.",
      }));
    } finally {
      setLocking(false);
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

  // Neutral fans play for HC Davos (see fanApi), so they also get the HC Davos logo and mascot.
  const teamId = personalization.team ?? "hcd";
  const team = fan?.team ?? profile.team;
  const level = fan?.level ?? profile.level;
  const cards = round?.question.cards ?? [];
  const upTo = round?.question.up_to_period ?? 1;
  const hits = resolution?.placed_right.filter(Boolean).length ?? 0;
  const periods = upTo > 3 ? "Periods 1–3 + OT" : upTo > 1 ? `Periods 1–${upTo}` : "Period 1";

  return (
    <FanQuestLayout profile={personalization} pageId="challenges" pageTitle="Game Chronicle">
      <GameFrame game="chronicle" points={player && resolution && revealDone ? resolution.points : null} onHelp={introOpen ? undefined : () => setIntroOpen(true)}>
        {introOpen ? <ChallengeIntro
          teamId={teamId}
          pose={2}
          poseAlt="Hitsch thinking back on the game"
          lead="You just watched it all happen. But do you still know what came first? No video this time, just your memory of the game."
          steps={[
            { title: "Read the cards", text: "Five goals and penalties from the periods that have ended. The time is hidden." },
            { title: "Rebuild the game", text: "Drag a card by its handle, or tap Earlier and Later, from the faceoff at the top to the last event at the bottom." },
            { title: "Lock it in", text: `2 points for every card in the right place, and a bonus of 6 for a perfect order, for ${team}.` },
          ]}
          note={level === "expert"
            ? "Expert mode: each card also shows the score right after the event as a hint."
            : undefined}
          onStart={() => setIntroOpen(false)}
        />
        : fan === undefined ? <p className="gf-text">Loading …</p>
        : fan === null ? <JoinGate title="Ready for a round?" text={`Sign up or log in to lock in your order and score for ${team}. Or just try sorting first.`} busy={busy} onSignUp={signUp} onLogIn={logIn} onWatch={() => void watchAsGuest()} />
        : round ? <>
          <div>
            <h2 className="gf-question">{resolution ? "How it really went" : "Rebuild the game"}</h2>
            <ul className="gc-strip" aria-label="Round details">
              <li>{periods}</li>
              <li>{cards.length} cards</li>
              <li data-locked={resolution || locking ? true : undefined}>{resolution ? "Locked" : locking ? "Locking …" : "Locked after you submit"}</li>
              {cards.some((card) => card.score) && <li>Score {round.question.home_team} : {round.question.away_team}, after each event</li>}
            </ul>

            <div className="mt-6">
              {resolution ? <RevealTimeline cards={cards} moments={resolution.solution.events} fanOrder={order} step={step} />
                : <SortableTimeline cards={cards} order={order} onChange={setOrder} disabled={busy} locked={locking} upToPeriod={upTo} />}
            </div>

            {resolution && <div className="mt-6">
              <GameTimeline cards={cards} moments={resolution.solution.events} upToPeriod={upTo} homeTeam={round.question.home_team} awayTeam={round.question.away_team} step={step} />
            </div>}
            <ChroniclePlayers cards={cards} collect={Boolean(resolution && revealDone && !preview)} />
            {error && <GameError>{error}</GameError>}
          </div>

          {!resolution && guest ? <GuestPrompt
            title="Happy with your order?"
            text={`${unverified ? "Verify your email address to lock" : "Sign up or log in to lock"} in your order, score for ${team} and see when everything happened.`}
            unverified={unverified} busy={busy} onVerify={verify} onSignUp={signUp} onLogIn={logIn}
            skipLabel="Next chronicle" onSkip={() => setSkip((value) => value + 1)}
          />
          : !resolution ? <GameFoot>
            <button type="button" disabled={busy} onClick={() => void submitOrder()} className="rd-btn gf-primary gc-submit" data-locking={locking || undefined}>{locking ? "Locking in …" : busy ? "Sending …" : "Lock in my order"}</button>
          </GameFoot>
          : revealDone && <GameFoot>
            <HitschSays tone={resolution.correct || hits > 0 ? "right" : "wrong"} title={<>+<CountUp value={resolution.points} /> points</>}>
              {resolution.correct ? "Every card in the right place." : `${hits} of ${cards.length} in the right place.`}
            </HitschSays>
            <PrimaryButton disabled={busy} onClick={() => void loadRound(0)}>Next chronicle</PrimaryButton>
          </GameFoot>}
        </> : <EmptyState title="All caught up" text={error || "You have sorted every chronicle for now."}
          action={<button type="button" onClick={() => void loadRound(guest ? skip : 0)} disabled={busy} className="rd-btn is-ghost">Try again</button>} />}
        {error && fan === null && <GameError>{error}</GameError>}
        {fan && !introOpen && <GameStatus text={status || hint} registered={Boolean(fan?.registered)} onEnd={() => void endSession()} />}
      </GameFrame>
      <GameThanks play={revealDone && resolution && round ? { key: round.round_id, game: "chronicle", points: resolution.points, right: hits, of: cards.length } : null} team={team} teamId={teamId} delay={1200} />
    </FanQuestLayout>
  );
}
