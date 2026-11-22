import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Link } from "react-router";
import QuestPhoto from "./QuestPhoto";
import { answerLearn, fetchDaily, LEARN_KIND_LABEL, type Daily, type DailyGame, type LearnKind, type LearnResult } from "../lib/daily";
import { errorText } from "../lib/fanApi";
import type { TeamId } from "../lib/fanProfile";
import type { QuestPhotoKind } from "../lib/questPhotos";
import { QuizOptions, type QuizOption, type QuizResolution } from "../pages/fanquest/challenges/QuizParts";
// The cards are the Challenges cards (ch-card, ch-points, ch-meta …), so Today looks like the rest.
import "../pages/fanquest/ChallengesPage.css";
import "./TodaySection.css";

const LOGIN_TO_PLAY = "/register?mode=login&next=%2Fhome";
const LEARN_PHOTO: Record<LearnKind, QuestPhotoKind> = {
  rule: "rule-flash", hockey_history: "game-chronicle", spengler_history: "leaderboard",
};

const kickoff = (startsAt: string) =>
  new Date(startsAt).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Zurich" });

function toResolution(result: LearnResult, options: QuizOption[]): QuizResolution {
  const right = options.find((option) => option.id === result.answer);
  return {
    points: result.points, correct: result.correct,
    solution: { correct: result.answer, answer: right?.label ?? result.answer, explanation: result.explanation },
  };
}

/** The read and its question, in a modal so the home page stays a dashboard. */
function LearnDialog({ learn, signedIn, onDone, onClose }: {
  learn: Daily["learn"]; signedIn: boolean; onDone: (result: LearnResult) => void; onClose: () => void;
}) {
  const { topic } = learn;
  const dialog = useRef<HTMLDialogElement>(null);
  const [choice, setChoice] = useState<string | null>(learn.done ? learn.your_answer : null);
  const [error, setError] = useState("");
  const resolution = learn.done ? toResolution(learn, topic.options) : null;

  useLayoutEffect(() => {
    const panel = dialog.current;
    panel?.showModal(); // Native Escape, focus containment and inert background.
    return () => panel?.close();
  }, []);

  async function choose(option: QuizOption) {
    setChoice(option.id);
    setError("");
    try {
      onDone(await answerLearn(topic.id, option.id));
    } catch (cause) {
      setChoice(null);
      setError(errorText(cause, "Your answer could not be saved. Please try again.", {
        409: "Today's task has changed or is already done. Please reload the page.",
      }));
    }
  }

  return <dialog ref={dialog} className="ch today-dialog" aria-labelledby="today-learn-title"
    onCancel={(event) => { event.preventDefault(); onClose(); }}
    onClick={(event) => { if (event.target === event.currentTarget) onClose(); }}>
    <div className="today-dialog-inner">
      <div className="today-dialog-head">
        <p className="ch-meta"><span>Learn</span><span>{LEARN_KIND_LABEL[topic.kind]}</span></p>
        <button type="button" className="today-dialog-close" aria-label="Close" autoFocus onClick={onClose}>×</button>
      </div>
      <h2 id="today-learn-title" className="display">{topic.title}</h2>
      <div className="today-dialog-text">{topic.paragraphs.map((paragraph) => <p key={paragraph}>{paragraph}</p>)}</div>
      <p id="today-learn-question" className="today-dialog-question">{topic.question}</p>
      <QuizOptions labelledBy="today-learn-question" options={topic.options} choice={choice} resolution={resolution}
        disabled={!signedIn} onChoose={(option) => void choose(option)} />
      {resolution && <div className="qz-reveal" data-correct={resolution.correct || undefined} aria-live="polite">
        <p className="font-extrabold">
          {resolution.correct ? `Right! +${resolution.points} points` : `Not quite. It was ${resolution.solution.answer}. +${resolution.points} points for reading.`}
        </p>
        <p className="mt-1 text-paper/80">{resolution.solution.explanation}</p>
      </div>}
      {error && <p role="alert" className="today-error">{error}</p>}
      {!signedIn && <Link to={LOGIN_TO_PLAY} className="ch-button ch-button-wide">Log in to earn points <span aria-hidden="true">→</span></Link>}
    </div>
  </dialog>;
}

function gameState(game: DailyGame): string {
  if (game.finished) return game.points != null ? `+${game.points} pts` : game.predicted ? "Scoring soon" : "Missed";
  if (game.predicted) return game.open ? "Predicted" : "Locked in";
  return game.open ? "Open" : "Closed";
}

function TodayCard({ team, photo, chip, meta, title, children, footer }: {
  team: TeamId | null; photo: QuestPhotoKind; chip: string; meta: [string, string];
  title: string; children: React.ReactNode; footer: React.ReactNode;
}) {
  return <article className="ch-card today-card">
    <div className="ch-card-photo"><QuestPhoto team={team} kind={photo} alt="" /><span className="ch-points">{chip}</span></div>
    <div className="ch-card-body">
      <p className="ch-meta"><span>{meta[0]}</span><span>{meta[1]}</span></p>
      <h3 className="display">{title}</h3>
      {children}
      {footer}
    </div>
  </article>;
}

/** Daily tasks on the home page; each earns points once per day for the fan and their team. */
export default function TodaySection({ signedIn, team }: { signedIn: boolean; team: TeamId | null }) {
  const [daily, setDaily] = useState<Daily | null>(null);
  const [failed, setFailed] = useState(false);
  const [reading, setReading] = useState(false);

  useEffect(() => {
    let active = true;
    fetchDaily().then((data) => { if (active) setDaily(data); }, () => { if (active) setFailed(true); });
    return () => { active = false; };
    // Reload when the login state changes: done states and points belong to the account.
  }, [signedIn]);

  const learn = daily?.learn;
  const games = daily?.prediction.games ?? [];
  const toPredict = games.some((game) => game.open && !game.predicted);
  const predicted = games.reduce((sum, game) => sum + (game.points ?? 0), 0);

  return <section className="ch quest-today" aria-labelledby="today-heading">
    <div className="ch-more-head">
      <h2 id="today-heading" className="ch-section-title">Today</h2>
      <span>Once a day · points for you and your team</span>
    </div>
    {failed ? <p role="alert" className="today-note">Today's tasks could not be loaded. Please reload the page.</p>
      : !daily || !learn ? <p role="status" className="today-note">Loading today's tasks …</p>
        : <div className="ch-grid today-grid">
          <TodayCard team={team} photo={LEARN_PHOTO[learn.topic.kind]}
            chip={learn.done ? `Done · +${learn.points}` : `Up to ${learn.read_points + learn.right_points} pts`}
            meta={["Learn", LEARN_KIND_LABEL[learn.topic.kind]]} title={learn.topic.title}
            footer={<button type="button" className="ch-card-link today-card-button" onClick={() => setReading(true)}>
              {learn.done ? "Review answer" : "Read & answer"} <span aria-hidden="true">→</span>
            </button>}>
            <p className="ch-card-summary today-clamp">{learn.topic.paragraphs[0]}</p>
          </TodayCard>

          <TodayCard team={team} photo="prediction" chip={predicted > 0 ? `+${predicted} pts` : "Up to 10 pts"}
            meta={["Prediction", games.length ? `${games.length} ${games.length === 1 ? "game" : "games"} today` : "No game today"]}
            title="Call the score"
            footer={<Link className="ch-card-link" to={signedIn ? "/challenges/predictions" : LOGIN_TO_PLAY}>
              {!signedIn ? "Log in to predict" : toPredict ? "Predict now" : "View predictions"} <span aria-hidden="true">→</span>
            </Link>}>
            {games.length === 0
              ? <p className="ch-card-summary">Predictions open for each game of the Spengler Cup, <span className="whitespace-nowrap">26–31 December</span>.</p>
              : <ul className="today-games">
                {games.map((game) => <li key={game.match_id}>
                  <span className="today-game-time">{kickoff(game.starts_at)}</span>
                  <span className="today-game-teams">{game.home_team} – {game.away_team}</span>
                  <span className="today-game-state" data-open={(game.open && !game.predicted) || undefined}>{gameState(game)}</span>
                </li>)}
              </ul>}
          </TodayCard>

          <TodayCard team={team} photo="goal-or-not" chip="Coming soon" meta={["Goalscorer", "Before puck drop"]}
            title="Who scores today?"
            footer={<span className="ch-card-link ch-card-link-muted">Coming soon</span>}>
            <p className="ch-card-summary">Pick one player before the game and earn points if they score.</p>
          </TodayCard>
        </div>}
    {reading && learn && <LearnDialog learn={learn} signedIn={signedIn} onClose={() => setReading(false)}
      onDone={(result) => setDaily((current) => current && { ...current, learn: { ...current.learn, ...result } })} />}
  </section>;
}
