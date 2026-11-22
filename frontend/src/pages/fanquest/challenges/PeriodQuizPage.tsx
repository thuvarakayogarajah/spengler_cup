import FanQuestLayout from "../../../components/FanQuestLayout";
import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router";
import { TOKEN_KEY, errorText, fetchFan, logout, profileFromStorage, request, startWatching, watchParams, type Fan } from "../../../lib/fanApi";
import { readFanProfile } from "../../../lib/fanProfile";
import { ChallengeIntro, EmptyState, GameError, GameFoot, GameFrame, GameStatus, GuestPrompt, JoinGate, PrimaryButton } from "./ChallengeKit";
import { fixedSteps, useRunningPoints, useTrail } from "./gameSteps";
import GameThanks from "./GameThanks";
import { QuizOptions, QuizReveal, type QuizOption, type QuizResolution } from "./QuizParts";
import "./PeriodQuiz.css";

type Round = {
  round_id: number;
  level: string;
  period: number;
  question: { position: number; of: number; kind: string; text: string; options: QuizOption[]; home_team: string; away_team: string };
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


function periodName(period: number): string {
  return period > 3 ? "Overtime" : `Period ${period}`;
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
  const [resolution, setResolution] = useState<QuizResolution | null>(null);
  const [summary, setSummary] = useState<Summary | null>(null);
  // A fan coming back mid-quiz picks up at the next open question.
  const [resumed, setResumed] = useState(false);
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
    ? "Your answer locks as soon as you tap it. Leave any time: your points so far stay."
    : "Preview: you can read the questions. Sign up or log in to answer and see the solutions.";
  const signUp = () => navigate(`/register?next=${encodeURIComponent("/challenges/period-quiz")}`);
  const logIn = () => navigate(`/register?mode=login&next=${encodeURIComponent("/challenges/period-quiz")}`);
  const verify = () => navigate(`/verify-email?next=${encodeURIComponent("/challenges/period-quiz")}`);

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
    void fetchFan().then((current) => {
      // A guest token the backend no longer knows is of no use.
      if (!current) localStorage.removeItem(TOKEN_KEY);
      setFan(current);
    });
  }, []);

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

  async function answer(option: QuizOption) {
    if (choice || !round) return;
    // Locked on the tap itself, before the server has replied.
    setChoice(option.id);
    if (!player) return;
    setBusy(true);
    setError("");
    try {
      const result = await request<QuizResolution>(`/api/v1/rounds/${round.round_id}/answers`, {
        method: "POST",
        body: JSON.stringify({ answer: { choice: option.id } }),
      });
      setResolution(result);
      setStatus(result.correct ? "Right! Your points count for your team." : "Answer saved.");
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

  const roundKey = round && question ? `${round.period}-${question.position}` : null;
  const points = useRunningPoints(resolution ? roundKey : null, resolution?.points);
  const trail = useTrail(resolution ? roundKey : null, resolution ? (resolution.correct ? "right" : "wrong") : null);
  const steps = !introOpen && !summary && round && question ? fixedSteps(question.of, question.position, trail, (at) => `${round.period}-${at}`) : null;

  return (
    <FanQuestLayout profile={personalization} pageId="challenges" pageTitle="Period Quiz">
      <GameFrame game="period" points={player ? (summary ? summary.points : points) : null} steps={steps} onHelp={introOpen ? undefined : () => setIntroOpen(true)}>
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
            ? "Expert mode: ten questions, including expected goals (xG) and shots by team strength." : undefined}
          onStart={() => setIntroOpen(false)}
        />
        : fan === undefined ? <p className="gf-text">Loading …</p>
        : fan === null ? <JoinGate title="Ready for the quiz?" text={`Sign up or log in to answer and score for ${team}. Or just have a look at the questions first.`} busy={busy} onSignUp={signUp} onLogIn={logIn} onWatch={() => void watchAsGuest()} />
        : summary ? <>
          <div aria-live="polite">
            <p className="gf-kicker">{periodName(summary.period)} · Quiz done</p>
            <h2 className="gf-question">{summary.right_answers} of {summary.questions} right</h2>
            <ul className="pq-summary">
              <li><span className="pq-summary-value">+{summary.points}</span><span>of {summary.max_points} points for {summary.team}</span></li>
              <li><span className="pq-summary-value">{summary.team_place ? `#${summary.team_place}` : "–"}</span><span>{summary.team_place ? `of ${summary.teams} teams in the Fan Duel` : "Your team is not ranked yet"}</span></li>
              <li><span className="pq-summary-value">{sharePercent != null ? `${sharePercent}%` : "1st"}</span><span>{sharePercent != null
                ? `of the other ${summary.other_fans} ${summary.other_fans === 1 ? "fan" : "fans"} scored less · they averaged ${summary.others_avg_points} points`
                : "You are the first to finish this quiz"}</span></li>
            </ul>
            {summary.answered < summary.questions && <p className="gf-note">You answered {summary.answered} of {summary.questions} questions. Open questions earn no points.</p>}
            {error && <GameError>{error}</GameError>}
          </div>
          <GameFoot><PrimaryButton disabled={busy} onClick={() => void loadRound(0)}>Next quiz</PrimaryButton></GameFoot>
        </> : round && question ? <>
          <div>
            <p className="gf-kicker">{periodName(round.period)} · Question {question.position} of {question.of}</p>
            {resumed && question.position > 1 && <p className="gf-note mb-3">Picking up where you left off. Your earlier answers are saved.</p>}
            <h2 id="pq-question" className="gf-question">{question.text}</h2>
            <QuizOptions labelledBy="pq-question" options={question.options} choice={choice} resolution={resolution} disabled={busy} onChoose={(option) => void answer(option)} />
            {error && <GameError>{error}</GameError>}
          </div>
          {guest ? <GuestPrompt
            title={choice ? "Want to know if you were right?" : "Know the answer?"}
            text={`${unverified ? "Verify your email address to answer" : "Sign up or log in to answer"}, score for ${team} and see the solution with its explanation.`}
            unverified={unverified} busy={busy} onVerify={verify} onSignUp={signUp} onLogIn={logIn}
            skipLabel="Next question" onSkip={() => setSkip((value) => value + 1)}
          />
          : resolution && <GameFoot>
            <QuizReveal resolution={resolution} />
            {lastQuestion
              ? <PrimaryButton disabled={busy} onClick={() => void showSummary()}>See your result</PrimaryButton>
              : <PrimaryButton disabled={busy} onClick={() => void loadRound(0)}>Next question</PrimaryButton>}
          </GameFoot>}
        </> : <EmptyState title="All caught up" text={error || "You have answered every period quiz for now."}
          action={<button type="button" onClick={() => void loadRound(guest ? skip : 0)} disabled={busy} className="rd-btn is-ghost">Try again</button>} />}
        {error && fan === null && <GameError>{error}</GameError>}
        {fan && !introOpen && <GameStatus text={status || hint} registered={Boolean(fan?.registered)} onEnd={() => void endSession()} />}
      </GameFrame>
      <GameThanks play={summary ? { key: `period-${summary.period}`, game: "period", points: summary.points, maxPoints: summary.max_points, right: summary.right_answers, of: summary.questions } : null} team={team} teamId={teamId} delay={900} />
    </FanQuestLayout>
  );
}
