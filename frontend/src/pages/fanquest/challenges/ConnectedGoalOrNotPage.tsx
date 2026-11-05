import FanQuestLayout from "../../../components/FanQuestLayout";
import { FillText } from "../../../components/Motion";
import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router";
import { readFanProfile } from "../../../lib/fanProfile";
import { TOKEN_KEY, errorText, fetchFan, guestToken, logout, profileFromStorage, request, startWatching, watchParams, type Fan, type TeamStanding } from "../../../lib/fanApi";
import RoundClip from "./RoundClip";
import { ChallengeIntro, FanDuelPanel, HowToPlayButton, PlayingFor, ScoringPanel } from "./ChallengeKit";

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
type Resolution = {
  correct: boolean;
  points: number;
  solution: { is_goal: boolean; xg?: number; shooter?: string; shot_result?: Outcome };
};
// Experts call the exact outcome; the values match ShotResult in the pipeline and K1_OUTCOMES in the API.
type Outcome = "Goal" | "Saved" | "Blocked" | "Missed";
const OUTCOMES: { value: Outcome; hint: string }[] = [
  { value: "Goal", hint: "it goes in" },
  { value: "Saved", hint: "by the goalie" },
  { value: "Blocked", hint: "by a skater" },
  { value: "Missed", hint: "off target" },
];

// Same rule as the backend's K1 scoring; shown here for transparency only.
function tiersFor(level: "beginner" | "expert") {
  const call = level === "expert" ? "outcome" : "call";
  return [
    { label: `Right ${call}`, points: 10 },
    { label: `Wrong ${call}, for taking part`, points: 2 },
  ];
}
const RATINGS: Record<number, string> = { 10: "Right call!", 2: "Not this time" };
// Hitsch's reaction: cheering for a right call, thumbs up for taking part.
const REACTION_POSE: Record<number, number> = { 10: 5, 2: 1 };

function fieldCoordinate(value: number | undefined, min: number, max: number, extent: number): number {
  if (value == null || !Number.isFinite(value)) return extent / 2;
  return Math.max(20, Math.min(extent - 20, ((value - min) / (max - min)) * extent));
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
  // What the fan answered, as shown in the reveal line ("goal", "no goal", "blocked" …).
  const [choice, setChoice] = useState<string | null>(null);
  // Hitsch explains the game every time it is opened; the info button brings it back.
  const [introOpen, setIntroOpen] = useState(true);
  const [standings, setStandings] = useState<TeamStanding[]>([]);
  const [busy, setBusy] = useState(false);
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
    setChoice(null);
    setStatus("");
    try {
      setRound(await request<Round>(`/api/v1/rounds/next?game_code=K1&skip=${offset}&${watchParams()}`));
    } catch (cause) {
      setRound(null);
      setError(errorText(cause, "The round could not be loaded.", { 404: "No new scenes right now. Check back soon." }));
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
    void loadRound(player ? 0 : skip);
  }, [fan, skip, loadRound]);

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

  async function submitAnswer(answer: { is_goal: boolean } | { shot_result: Outcome }, label: string) {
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
      await loadStandings();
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
  const facts = round ? [
    round.period ? `Period ${round.period}` : null,
    round.question.shooting_team ? `${round.question.shooting_team} shooting` : null,
    round.question.distance_m != null ? `${round.question.distance_m} m out` : null,
    round.question.angle_deg != null ? `${round.question.angle_deg}° angle` : null,
    round.question.team_strength ?? null,
  ].filter(Boolean).join(" · ") : "";

  return (
    <FanQuestLayout profile={personalization} pageId="challenges" pageTitle="Goal or Not?">
      <div className="fanquest-body stagger mx-auto max-w-[1180px]">
        <div className="mb-6 grid grid-cols-[minmax(0,1fr)_auto] items-end gap-3">
          <div className="min-w-0">
            <button type="button" onClick={() => navigate("/challenges")} className="text-sm font-semibold text-paper/75 hover:text-paper">← All challenges</button>
            <h2 className="fanquest-page-title display mt-2 text-3xl sm:text-5xl"><span>Goal</span>{" "}<FillText outline>or Not?</FillText></h2>
            <p className="mt-2 text-base text-paper/75">Watch the attack. Call it before the puck flies.</p>
          </div>
          <PlayingFor teamId={teamId} team={team} />
        </div>

        <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1.6fr)_minmax(290px,.8fr)]">
          <section className="fan-glass rounded-md border border-white/15 bg-[var(--surface)] p-5 sm:p-7">
            {introOpen ? <ChallengeIntro
              teamId={teamId}
              pose={2}
              poseAlt="Hitsch waving hello"
              lead="Every scene stops just before the shot. Will the puck go in? Trust your hockey instinct and make the call."
              steps={[
                { title: "Watch the scene", text: "A real attack from the 2025 Spengler Cup. The clip stops just before the shot." },
                { title: "Make your call", text: expert ? "Goal, saved, blocked or missed? Decide before you see what happens." : "Goal or no goal? Decide before you see what happens." },
                { title: "See the reveal", text: `Watch how the scene ends. A right call is worth 10 points for ${team}, taking part still earns 2.` },
              ]}
              note={level === "expert"
                ? "Expert mode: you call the exact outcome and see the shot distance, angle and team strength. After the reveal you also get the shot's expected goals (xG)."
                : "Beginner mode: you see the scene and which team is shooting. Just go with your gut."}
              onStart={() => setIntroOpen(false)}
            />
            : fan === undefined ? <p className="py-10 text-paper/75">Loading …</p>
            : fan === null ? <div className="py-10">
              <div className="flex items-start justify-between gap-4">
                <h3 className="display text-2xl sm:text-3xl">Ready for a round?</h3>
                <HowToPlayButton game="Goal or Not" onClick={() => setIntroOpen(true)} />
              </div>
              <p className="mt-3 max-w-md text-paper/75">Sign up or log in to make your calls and score for {team} in the Fan Duel. Or just watch the scenes first.</p>
              <div className="mt-6 flex flex-wrap gap-3">
                <button type="button" onClick={signUp} className="min-h-12 rounded-md bg-[var(--accent)] px-6 font-extrabold text-ink hover:bg-[var(--accent-hover)]">Sign up to play</button>
                <button type="button" onClick={logIn} className="min-h-12 rounded-md border border-white/25 px-6 font-bold hover:bg-white/10">Log in</button>
                <button type="button" onClick={() => void watchAsGuest()} disabled={busy} className="min-h-12 rounded-md border border-white/25 px-6 font-bold hover:bg-white/10 disabled:opacity-60">{busy ? "Connecting …" : "Just watch"}</button>
              </div>
            </div> : round ? <>
              <div className="flex items-start justify-between gap-4">
                <h3 className="display text-2xl sm:text-3xl">{question}</h3>
                <HowToPlayButton game="Goal or Not" onClick={() => setIntroOpen(true)} />
              </div>
              {facts && <p className="mt-2 text-sm text-paper/70">{facts}</p>}
              {round.question.has_clip ? (resolution
                ? <RoundClip key={`reveal-${round.round_id}`} path={`/api/v1/rounds/${round.round_id}/reveal`} token={token} label="Reveal of the scene" withSound />
                : <RoundClip key={`clip-${round.round_id}`} path={`/api/v1/rounds/${round.round_id}/clip?${watchParams()}`} token={token} label="Game scene up to just before the shot" withSound={false} onEnded={() => setWatched(true)} />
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

              {!resolution && guest && !locked ? <div className="mt-6 rounded-md border border-white/15 bg-white/5 p-5">
                <p className="font-bold">{expert ? "Goal, saved, blocked or missed?" : "Goal or no goal?"}</p>
                <p className="mt-1 text-sm text-paper/75">{unverified ? "Verify your email address to make" : "Sign up or log in to make"} your call, score for {team} and see how the scene ends.</p>
                <div className="mt-4 flex flex-wrap gap-3">
                  {unverified ? <button type="button" onClick={verify} className="min-h-12 rounded-md bg-[var(--accent)] px-6 font-extrabold text-ink hover:bg-[var(--accent-hover)]">Verify email</button> : <>
                    <button type="button" onClick={signUp} className="min-h-12 rounded-md bg-[var(--accent)] px-6 font-extrabold text-ink hover:bg-[var(--accent-hover)]">Sign up to play</button>
                    <button type="button" onClick={logIn} className="min-h-12 rounded-md border border-white/25 px-6 font-bold hover:bg-white/10">Log in</button>
                  </>}
                  <button type="button" disabled={busy} onClick={() => setSkip((value) => value + 1)} className="min-h-12 rounded-md bg-white/10 px-5 font-bold hover:bg-white/15 disabled:opacity-60">Next scene</button>
                </div>
              </div>
              : !resolution ? <>
                {expert ? <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
                  {OUTCOMES.map((outcome) => <button
                    key={outcome.value}
                    type="button"
                    disabled={busy || locked}
                    onClick={() => void submitAnswer({ shot_result: outcome.value }, outcome.value.toLowerCase())}
                    className={`flex min-h-16 flex-col items-center justify-center rounded-md px-2 py-2 disabled:opacity-50 ${outcome.value === "Goal" ? "bg-[var(--accent)] text-ink hover:bg-[var(--accent-hover)]" : "border border-white/25 bg-white/10 hover:bg-white/15"}`}
                  >
                    <span className="text-lg font-extrabold">{outcome.value}</span>
                    <span className={`text-xs ${outcome.value === "Goal" ? "text-ink/75" : "text-paper/70"}`}>{outcome.hint}</span>
                  </button>)}
                </div> : <div className="mt-6 grid grid-cols-2 gap-3">
                  <button type="button" disabled={busy || locked} onClick={() => void submitAnswer({ is_goal: true }, "goal")} className="min-h-14 rounded-md bg-[var(--accent)] text-lg font-extrabold text-ink hover:bg-[var(--accent-hover)] disabled:opacity-50">Goal</button>
                  <button type="button" disabled={busy || locked} onClick={() => void submitAnswer({ is_goal: false }, "no goal")} className="min-h-14 rounded-md border border-white/25 bg-white/10 text-lg font-extrabold hover:bg-white/15 disabled:opacity-50">No goal</button>
                </div>}
                {locked && <p className="mt-3 text-center text-sm text-paper/70">Watch the scene to the end, then make your call.</p>}
              </>
              : <div className="mt-6 flex flex-wrap items-center justify-between gap-4" aria-live="polite">
                <p className="w-full font-mono text-sm text-[var(--accent)] lg:hidden">{RATINGS[resolution.points] ?? "Answered"} · +{resolution.points} points</p>
                <p className="text-base text-paper/80">
                  <strong className="text-paper">{expert && resolution.solution.shot_result
                    ? `${resolution.solution.shot_result}${resolution.solution.shot_result === "Goal" ? "!" : "."}`
                    : resolution.solution.is_goal ? "Goal!" : "No goal."}</strong>
                  {choice != null && ` You said ${choice}.`}
                  {resolution.solution.shooter ? ` Shot by ${resolution.solution.shooter}.` : ""}
                  {level === "expert" && resolution.solution.xg != null && ` Expected goals (xG): ${resolution.solution.xg.toFixed(2)}.`}
                </p>
                <button type="button" disabled={busy} onClick={() => void loadRound(0)} className="min-h-12 rounded-md bg-[var(--accent)] px-6 font-extrabold text-ink hover:bg-[var(--accent-hover)] disabled:opacity-60">Next scene</button>
              </div>}
            </> : <div className="py-10">
              <h3 className="display text-2xl">No scene to play yet</h3>
              <p className="mt-3 max-w-md text-paper/75">{error || "You have played every scene for now."}</p>
              <button type="button" onClick={() => void loadRound(guest ? skip : 0)} disabled={busy} className="mt-5 min-h-12 rounded-md border border-white/25 px-5 font-bold hover:bg-white/10">Try again</button>
            </div>}
            {error && round && <p role="alert" className="mt-4 rounded-md bg-red-950/50 p-3 text-sm text-red-200">{error}</p>}
            {fan && !introOpen && <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-4 text-sm text-paper/60">
              <p role="status">{status || hint}</p>
              <button type="button" onClick={() => void endSession()} className="font-semibold text-paper/75 underline-offset-4 hover:text-paper hover:underline">{fan?.registered ? "Log out" : "End preview"}</button>
            </div>}
          </section>

          <div className="grid gap-5 lg:sticky lg:top-6">
            <ScoringPanel
              tiers={tiersFor(level)}
              intro="Make the right call and score for your team. Every answer counts."
              result={resolution ? { points: resolution.points, rating: RATINGS[resolution.points] ?? "Answered", pose: REACTION_POSE[resolution.points] ?? 3 } : undefined}
              teamId={teamId}
              team={team}
            />
            <FanDuelPanel standings={standings} />
          </div>
        </div>
        {error && fan === null && <p role="alert" className="mt-4 rounded-md bg-red-950/50 p-3 text-sm text-red-200">{error}</p>}
      </div>
    </FanQuestLayout>
  );
}
