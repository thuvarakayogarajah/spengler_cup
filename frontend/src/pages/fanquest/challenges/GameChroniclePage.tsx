import type { PreviewTransport } from "../../../lib/challengePreview";
import FanQuestLayout from "../../../components/FanQuestLayout";
import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router";
import { TOKEN_KEY, errorText, fetchFan as apiFetchFan, logout as apiLogout, profileFromStorage, request as apiRequest, startWatching, watchParams, type Fan, type TeamStanding } from "../../../lib/fanApi";
import { readFanProfile } from "../../../lib/fanProfile";
import { prefersReducedMotion } from "../../../lib/motion";
import { ChallengeTitle, ChallengeIntro, FanDuelPanel, HowToPlayButton, PlayingFor, ScoringPanel } from "./ChallengeKit";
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

// Same rule as chronicle_points in the backend; shown here for transparency only.
// With five cards, four in place is impossible: the fifth is then in place too.
const TIERS = [
  { label: "Perfect order (with bonus)", points: 16 },
  { label: "3 cards in place", points: 6 },
  { label: "2 cards in place", points: 4 },
  { label: "1 card in place", points: 2 },
  { label: "None in place", points: 0 },
];
// Hitsch's reaction by points: trophy, cheering, thumbs up, pointing at the next round.
const REACTION_POSE: Record<number, number> = { 16: 6, 6: 5, 4: 1, 2: 1, 0: 3 };
const RATINGS: Record<number, string> = { 16: "Perfect chronicle!", 6: "Nearly there", 4: "Half the story", 2: "One in place", 0: "Mixed up" };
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
  const [standings, setStandings] = useState<TeamStanding[]>([]);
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

  const loadStandings = useCallback(async () => {
    try {
      setStandings(await request<TeamStanding[]>("/api/v1/leaderboard/teams"));
    } catch {
      // The challenge still works if the public leaderboard is temporarily unavailable.
    }
  }, [request]);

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
      await loadStandings();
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
      <div className="fanquest-body ck-game-page gc-page stagger mx-auto max-w-[1180px]">
        <div className="ck-game-header">
          <div className="min-w-0">
            <button type="button" onClick={() => navigate("/challenges")} className="text-sm font-semibold text-paper/75 hover:text-paper">← All challenges</button>
            <ChallengeTitle game="chronicle" />
            <p className="mt-2 text-base text-paper/75">Put the goals and penalties back in the order they happened.</p>
          </div>
          <PlayingFor teamId={teamId} team={team} game="chronicle" />
        </div>

        <div className="ck-game-layout" data-stage={introOpen ? "rules" : "playing"}>
          <section className="ck-main fan-glass min-w-0 rounded-md border border-white/15 bg-[var(--surface)] p-5 sm:p-7">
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
                : "Beginner mode: no score on the cards. Think back to the goals and penalties as you saw them."}
              onStart={() => setIntroOpen(false)}
            />
            : fan === undefined ? <p className="py-10 text-paper/75">Loading …</p>
            : fan === null ? <div className="py-10">
              <div className="flex items-start justify-between gap-4">
                <h3 className="display text-2xl sm:text-3xl">Ready for a round?</h3>
                <HowToPlayButton game="Game Chronicle" onClick={() => setIntroOpen(true)} />
              </div>
              <p className="mt-3 max-w-md text-paper/75">Sign up or log in to lock in your order and score for {team} in the Fan Duel. Or just try sorting first.</p>
              <div className="mt-6 flex flex-wrap gap-3">
                <button type="button" onClick={signUp} className="ck-primary min-h-12 rounded-md bg-[var(--accent)] px-6 font-extrabold text-ink hover:bg-[var(--accent-hover)]">Sign up to play</button>
                <button type="button" onClick={logIn} className="min-h-12 rounded-md border border-white/25 px-6 font-bold hover:bg-white/10">Log in</button>
                <button type="button" onClick={() => void watchAsGuest()} disabled={busy} className="min-h-12 rounded-md border border-white/25 px-6 font-bold hover:bg-white/10 disabled:opacity-60">{busy ? "Connecting …" : "Just watch"}</button>
              </div>
            </div> : round ? <>
              <div className="flex items-start justify-between gap-4">
                <h3 className="display text-2xl sm:text-3xl">{resolution ? "How it really went" : "Rebuild the game"}</h3>
                <HowToPlayButton game="Game Chronicle" onClick={() => setIntroOpen(true)} />
              </div>

              <ul className="gc-strip" aria-label="Round details">
                <li>{periods}</li>
                <li>{cards.length} cards</li>
                <li data-locked={resolution || locking ? true : undefined}>{resolution ? "Locked" : locking ? "Locking …" : "Locked after you submit"}</li>
                {cards.some((card) => card.score) && <li>Score {round.question.home_team} : {round.question.away_team}, after each event</li>}
              </ul>

              {resolution && <div className="mt-6 flex flex-wrap items-center justify-between gap-4" aria-live="polite">
                  {revealDone && <>
                    <p className="gc-total"><span className="gc-total-points">+<CountUp value={resolution.points} /></span> points · {resolution.correct ? "every card in the right place" : `${hits} of ${cards.length} in the right place`}</p>
                    <button type="button" disabled={busy} onClick={() => void loadRound(0)} className="ck-primary min-h-12 rounded-md bg-[var(--accent)] px-6 font-extrabold text-ink hover:bg-[var(--accent-hover)] disabled:opacity-60">Next chronicle</button>
                  </>}
                </div>}

              <div className="mt-6">
                {resolution ? <RevealTimeline cards={cards} moments={resolution.solution.events} fanOrder={order} step={step} />
                  : <SortableTimeline cards={cards} order={order} onChange={setOrder} disabled={busy} locked={locking} upToPeriod={upTo} />}
              </div>

              {resolution && <div className="mt-6">
                <GameTimeline cards={cards} moments={resolution.solution.events} upToPeriod={upTo} homeTeam={round.question.home_team} awayTeam={round.question.away_team} step={step} />
              </div>}

              {!resolution && guest ? <div className="mt-5 rounded-md border border-white/15 bg-white/5 p-5">
                <p className="font-bold">Happy with your order?</p>
                <p className="mt-1 text-sm text-paper/75">{unverified ? "Verify your email address to lock" : "Sign up or log in to lock"} in your order, score for {team} and see when everything happened.</p>
                <div className="mt-4 flex flex-wrap gap-3">
                  {unverified ? <button type="button" onClick={verify} className="ck-primary min-h-12 rounded-md bg-[var(--accent)] px-6 font-extrabold text-ink hover:bg-[var(--accent-hover)]">Verify email</button> : <>
                    <button type="button" onClick={signUp} className="ck-primary min-h-12 rounded-md bg-[var(--accent)] px-6 font-extrabold text-ink hover:bg-[var(--accent-hover)]">Sign up to play</button>
                    <button type="button" onClick={logIn} className="min-h-12 rounded-md border border-white/25 px-6 font-bold hover:bg-white/10">Log in</button>
                  </>}
                  <button type="button" disabled={busy} onClick={() => setSkip((value) => value + 1)} className="min-h-12 rounded-md bg-white/10 px-5 font-bold hover:bg-white/15 disabled:opacity-60">Next chronicle</button>
                </div>
              </div>
              : !resolution
                ? <button type="button" disabled={busy} onClick={() => void submitOrder()} className="gc-submit mt-5 min-h-12 w-full rounded-md bg-[var(--accent)] text-base font-extrabold text-ink hover:bg-[var(--accent-hover)] disabled:opacity-50" data-locking={locking || undefined}>{locking ? "Locking in …" : busy ? "Sending …" : "Lock in my order"}</button>
                : null}
              <ChroniclePlayers cards={cards} collect={Boolean(resolution && revealDone && !preview)} />
            </> : <div className="py-10">
              <h3 className="display text-2xl">All caught up</h3>
              <p className="mt-3 max-w-md text-paper/75">{error || "You have sorted every chronicle for now."}</p>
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
              intro="Every card in its place scores. A perfect order earns a bonus."
              // Hitsch reacts once the last card is revealed, not before.
              result={resolution && revealDone ? { points: resolution.points, rating: RATINGS[resolution.points] ?? "Sorted", pose: REACTION_POSE[resolution.points] ?? 3 } : undefined}
              teamId={teamId}
              team={team}
            />
            <FanDuelPanel standings={standings} teamId={teamId} />
          </div>
        </div>
        {error && fan === null && <p role="alert" className="mt-4 rounded-md bg-red-950/50 p-3 text-sm text-red-200">{error}</p>}
      </div>
      <GameThanks play={revealDone && resolution && round ? { key: round.round_id, game: "chronicle", points: resolution.points } : null} team={team} teamId={teamId} delay={1200} />
    </FanQuestLayout>
  );
}
