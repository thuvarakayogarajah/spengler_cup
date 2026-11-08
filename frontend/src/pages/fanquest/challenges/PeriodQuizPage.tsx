import FanQuestLayout from "../../../components/FanQuestLayout";
import { FillText } from "../../../components/Motion";
import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router";
import { TOKEN_KEY, errorText, fetchFan, logout, profileFromStorage, request, startWatching, watchParams, type Fan, type TeamStanding } from "../../../lib/fanApi";
import { readFanProfile } from "../../../lib/fanProfile";
import { ChallengeIntro, FanDuelPanel, HowToPlayButton, PlayingFor, ScoringPanel } from "./ChallengeKit";
import "./PeriodQuiz.css";

type Option = { id: string; label: string };
type Round = {
  round_id: number;
  level: string;
  period: number;
  question: { position: number; of: number; kind: string; text: string; options: Option[]; home_team: string; away_team: string };
};
type Resolution = {
  points: number;
  correct: boolean;
  solution: { correct: string; answer: string; explanation: string };
};
type Summary = {
  period: number;
  questions: number;
  answered: number;
  right_answers: number;
  points: number;
  max_points: number;
  team: string;
  team_place: number | null;
  teams: number;
  other_fans: number;
  others_avg_points: number | null;
  better_than_share: number | null;
};

// Same rule as QUIZ_HIT_POINTS in the backend; shown here for transparency only.
const TIERS = [
  { label: "Right answer", points: 10 },
  { label: "Wrong answer", points: 0 },
];

function periodName(period: number): string {
  return period > 3 ? "Overtime" : `Period ${period}`;
}

function optionState(option: Option, choice: string | null, resolution: Resolution | null): string | undefined {
  if (resolution) {
    if (option.id === resolution.solution.correct) return "right";
    if (option.id === choice) return "wrong";
    return "faded";
  }
  return option.id === choice ? "chosen" : undefined;
}

export default function PeriodQuizPage() {
  const navigate = useNavigate();
  const [personalization] = useState(readFanProfile);
  const [profile] = useState(profileFromStorage);
  // undefined while checking, null when the backend knows neither a session nor a guest token.
  const [fan, setFan] = useState<Fan | null | undefined>(undefined);
  const [skip, setSkip] = useState(0);
  const [round, setRound] = useState<Round | null>(null);
  const [choice, setChoice] = useState<string | null>(null);
  const [resolution, setResolution] = useState<Resolution | null>(null);
  const [summary, setSummary] = useState<Summary | null>(null);
  // A fan coming back mid-quiz picks up at the next open question.
  const [resumed, setResumed] = useState(false);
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
    ? "Your answer locks as soon as you tap it. Leave any time: your points so far stay."
    : "Preview: you can read the questions. Sign up or log in to answer and see the solutions.";
  const signUp = () => navigate(`/register?next=${encodeURIComponent("/challenges/period-quiz")}`);
  const logIn = () => navigate(`/register?mode=login&next=${encodeURIComponent("/challenges/period-quiz")}`);
  const verify = () => navigate(`/verify-email?next=${encodeURIComponent("/challenges/period-quiz")}`);

  const loadStandings = useCallback(async () => {
    try {
      setStandings(await request<TeamStanding[]>("/api/v1/leaderboard/teams"));
    } catch {
      // The challenge still works if the public leaderboard is temporarily unavailable.
    }
  }, []);

  const loadRound = useCallback(async (offset: number, first = false) => {
    setBusy(true);
    setError("");
    setChoice(null);
    setResolution(null);
    setSummary(null);
    setStatus("");
    try {
      const next = await request<Round>(`/api/v1/rounds/next?game_code=L1&skip=${offset}&${watchParams()}`);
      setRound(next);
      setResumed(first && next.question.position > 1);
    } catch (cause) {
      setRound(null);
      setError(errorText(cause, "The question could not be loaded.", {
        // A 404 means none is left for this fan: all played, or no period has ended yet.
        404: "You have answered every period quiz so far. A new one opens after the next period.",
      }));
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
    void loadRound(player ? 0 : skip, skip === 0);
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

  async function answer(option: Option) {
    if (choice || !round) return;
    // Locked on the tap itself, before the server has replied.
    setChoice(option.id);
    if (!player) return;
    setBusy(true);
    setError("");
    try {
      const result = await request<Resolution>(`/api/v1/rounds/${round.round_id}/answers`, {
        method: "POST",
        body: JSON.stringify({ answer: { choice: option.id } }),
      });
      setResolution(result);
      setStatus(result.correct ? "Right! Your points count for your team." : "Answer saved.");
      await loadStandings();
    } catch (cause) {
      setChoice(null);
      setError(errorText(cause, "Your answer could not be saved.", {
        403: "Sign up or log in to answer.",
        409: "You have already answered this question.",
        422: "Pick one of the answers.",
      }));
    } finally {
      setBusy(false);
    }
  }

  async function showSummary() {
    if (!round) return;
    setBusy(true);
    setError("");
    try {
      setSummary(await request<Summary>(`/api/v1/quiz/periods/${round.period}/summary`));
    } catch (cause) {
      setError(errorText(cause, "Your result could not be loaded."));
    } finally {
      setBusy(false);
    }
  }

  async function endSession() {
    await logout();
    // Same as Log out in the sidebar: back to Home with a fresh page.
    if (fan?.registered) return window.location.assign("/home");
    setFan(null); setRound(null); setChoice(null); setResolution(null); setSummary(null); setError(""); setSkip(0);
    setStatus("Preview ended.");
  }

  // Neutral fans play for HC Davos (see fanApi), so they also get the HC Davos logo and mascot.
  const teamId = personalization.team ?? "hcd";
  const team = fan?.team ?? profile.team;
  const level = fan?.level ?? profile.level;
  const question = round?.question;
  const lastQuestion = question != null && question.position === question.of;
  const sharePercent = summary?.better_than_share != null ? Math.round(summary.better_than_share * 100) : null;

  return (
    <FanQuestLayout profile={personalization} pageId="challenges" pageTitle="Period Quiz">
      <div className="fanquest-body stagger mx-auto max-w-[1180px]">
        <div className="mb-6 grid grid-cols-[minmax(0,1fr)_auto] items-end gap-3">
          <div className="min-w-0">
            <button type="button" onClick={() => navigate("/challenges")} className="text-sm font-semibold text-paper/75 hover:text-paper">← All challenges</button>
            <h2 className="fanquest-page-title display mt-2 text-3xl sm:text-5xl"><span>Period</span>{" "}<FillText outline>Quiz.</FillText></h2>
            <p className="mt-2 text-base text-paper/75">Intermission: how well do you know the period that just ended?</p>
          </div>
          <PlayingFor teamId={teamId} team={team} game="period" />
        </div>

        <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1.6fr)_minmax(290px,.8fr)]">
          <section className="fan-glass min-w-0 rounded-md border border-white/15 bg-[var(--surface)] p-5 sm:p-7">
            {introOpen ? <ChallengeIntro
              teamId={teamId}
              pose={2}
              poseAlt="Hitsch thinking back on the period"
              lead="Intermission! How well do you know the period that just ended? A few quick questions about goals, shots and penalties."
              steps={[
                { title: "Read the question", text: "Eight to ten questions about the last period, one at a time." },
                { title: "Tap your answer", text: "Your first tap counts: the answer locks straight away." },
                { title: "See the solution", text: `Every question shows the right answer with a short explanation. 10 points for every right one, for ${team}.` },
              ]}
              note={level === "expert"
                ? "Expert mode: ten questions, including expected goals (xG) and shots by team strength."
                : "Beginner mode: eight questions about goals, shots and penalties, with few numbers."}
              onStart={() => setIntroOpen(false)}
            />
            : fan === undefined ? <p className="py-10 text-paper/75">Loading …</p>
            : fan === null ? <div className="py-10">
              <div className="flex items-start justify-between gap-4">
                <h3 className="display text-2xl sm:text-3xl">Ready for the quiz?</h3>
                <HowToPlayButton game="Period Quiz" onClick={() => setIntroOpen(true)} />
              </div>
              <p className="mt-3 max-w-md text-paper/75">Sign up or log in to answer and score for {team} in the Fan Duel. Or just have a look at the questions first.</p>
              <div className="mt-6 flex flex-wrap gap-3">
                <button type="button" onClick={signUp} className="min-h-12 rounded-md bg-[var(--accent)] px-6 font-extrabold text-ink hover:bg-[var(--accent-hover)]">Sign up to play</button>
                <button type="button" onClick={logIn} className="min-h-12 rounded-md border border-white/25 px-6 font-bold hover:bg-white/10">Log in</button>
                <button type="button" onClick={() => void watchAsGuest()} disabled={busy} className="min-h-12 rounded-md border border-white/25 px-6 font-bold hover:bg-white/10 disabled:opacity-60">{busy ? "Connecting …" : "Just watch"}</button>
              </div>
            </div> : summary ? <div aria-live="polite">
              <p className="tag text-[var(--accent-soft)]">{periodName(summary.period)} · Quiz done</p>
              <h3 className="display mt-2 text-3xl sm:text-4xl">{summary.right_answers} of {summary.questions} right</h3>
              <ul className="pq-summary">
                <li><span className="pq-summary-value">+{summary.points}</span><span>of {summary.max_points} points for {summary.team}</span></li>
                <li><span className="pq-summary-value">{summary.team_place ? `#${summary.team_place}` : "–"}</span><span>{summary.team_place ? `of ${summary.teams} teams in the Fan Duel` : "Your team is not ranked yet"}</span></li>
                <li><span className="pq-summary-value">{sharePercent != null ? `${sharePercent}%` : "1st"}</span><span>{sharePercent != null
                  ? `of the other ${summary.other_fans} ${summary.other_fans === 1 ? "fan" : "fans"} scored less · they averaged ${summary.others_avg_points} points`
                  : "You are the first to finish this quiz"}</span></li>
              </ul>
              {summary.answered < summary.questions && <p className="mt-4 text-sm text-paper/70">You answered {summary.answered} of {summary.questions} questions. Open questions earn no points.</p>}
              <button type="button" disabled={busy} onClick={() => void loadRound(0)} className="mt-6 min-h-12 rounded-md bg-[var(--accent)] px-6 font-extrabold text-ink hover:bg-[var(--accent-hover)] disabled:opacity-60">Next quiz</button>
            </div> : round && question ? <>
              <div className="flex items-start justify-between gap-4">
                <p className="tag text-[var(--accent-soft)]">{periodName(round.period)} · Question {question.position} of {question.of}</p>
                <HowToPlayButton game="Period Quiz" onClick={() => setIntroOpen(true)} />
              </div>
              <div className="pq-progress" role="progressbar" aria-label="Quiz progress" aria-valuemin={1} aria-valuemax={question.of} aria-valuenow={question.position}>
                <span style={{ width: `${(question.position / question.of) * 100}%` }} />
              </div>
              {resumed && question.position > 1 && <p className="mt-3 text-sm text-paper/70">Picking up where you left off. Your earlier answers are saved.</p>}

              <h3 id="pq-question" className="display mt-5 text-2xl sm:text-3xl">{question.text}</h3>
              <ul className="pq-options" aria-labelledby="pq-question">
                {question.options.map((option) => <li key={option.id}>
                  <button
                    type="button"
                    className="pq-option"
                    data-state={optionState(option, choice, resolution)}
                    aria-pressed={option.id === choice}
                    disabled={choice != null || busy}
                    onClick={() => void answer(option)}
                  >
                    <span className="pq-option-id" aria-hidden="true">{option.id.toUpperCase()}</span>
                    <span className="min-w-0 [overflow-wrap:anywhere]">{option.label}</span>
                  </button>
                </li>)}
              </ul>

              {resolution && <div className="pq-reveal" data-correct={resolution.correct || undefined} aria-live="polite">
                <p className="font-extrabold">{resolution.correct ? `Right! +${resolution.points} points` : `Not quite. It was ${resolution.solution.answer}.`}</p>
                <p className="mt-1 text-paper/80">{resolution.solution.explanation}</p>
              </div>}

              {guest ? <div className="mt-5 rounded-md border border-white/15 bg-white/5 p-5">
                <p className="font-bold">{choice ? "Want to know if you were right?" : "Know the answer?"}</p>
                <p className="mt-1 text-sm text-paper/75">{unverified ? "Verify your email address to answer" : "Sign up or log in to answer"}, score for {team} and see the solution with its explanation.</p>
                <div className="mt-4 flex flex-wrap gap-3">
                  {unverified ? <button type="button" onClick={verify} className="min-h-12 rounded-md bg-[var(--accent)] px-6 font-extrabold text-ink hover:bg-[var(--accent-hover)]">Verify email</button> : <>
                    <button type="button" onClick={signUp} className="min-h-12 rounded-md bg-[var(--accent)] px-6 font-extrabold text-ink hover:bg-[var(--accent-hover)]">Sign up to play</button>
                    <button type="button" onClick={logIn} className="min-h-12 rounded-md border border-white/25 px-6 font-bold hover:bg-white/10">Log in</button>
                  </>}
                  <button type="button" disabled={busy} onClick={() => setSkip((value) => value + 1)} className="min-h-12 rounded-md bg-white/10 px-5 font-bold hover:bg-white/15 disabled:opacity-60">Next question</button>
                </div>
              </div>
              : resolution && <div className="mt-6 flex justify-end">
                {lastQuestion
                  ? <button type="button" disabled={busy} onClick={() => void showSummary()} className="min-h-12 rounded-md bg-[var(--accent)] px-6 font-extrabold text-ink hover:bg-[var(--accent-hover)] disabled:opacity-60">See your result</button>
                  : <button type="button" disabled={busy} onClick={() => void loadRound(0)} className="min-h-12 rounded-md bg-[var(--accent)] px-6 font-extrabold text-ink hover:bg-[var(--accent-hover)] disabled:opacity-60">Next question</button>}
              </div>}
            </> : <div className="py-10">
              <h3 className="display text-2xl">All caught up</h3>
              <p className="mt-3 max-w-md text-paper/75">{error || "You have answered every period quiz for now."}</p>
              <button type="button" onClick={() => void loadRound(guest ? skip : 0)} disabled={busy} className="mt-5 min-h-12 rounded-md border border-white/25 px-5 font-bold hover:bg-white/10">Try again</button>
            </div>}
            {error && (round || summary) && <p role="alert" className="mt-4 rounded-md bg-red-950/50 p-3 text-sm text-red-200">{error}</p>}
            {fan && !introOpen && <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-4 text-sm text-paper/60">
              <p role="status">{status || hint}</p>
              <button type="button" onClick={() => void endSession()} className="font-semibold text-paper/75 underline-offset-4 hover:text-paper hover:underline">{fan?.registered ? "Log out" : "End preview"}</button>
            </div>}
          </section>

          <div className="grid gap-5 lg:sticky lg:top-6">
            <ScoringPanel
              tiers={TIERS}
              intro="Every right answer scores for your team. Wrong answers cost nothing."
              // Hitsch cheers a right answer and points on to the next question after a wrong one.
              result={resolution ? { points: resolution.points, rating: resolution.correct ? "Right!" : "Not this time", pose: resolution.correct ? 5 : 3 } : undefined}
              teamId={teamId}
              team={team}
            />
            <FanDuelPanel standings={standings} teamId={teamId} />
          </div>
        </div>
        {error && fan === null && <p role="alert" className="mt-4 rounded-md bg-red-950/50 p-3 text-sm text-red-200">{error}</p>}
      </div>
    </FanQuestLayout>
  );
}
