import { useState } from "react";
import FanQuestLayout from "../../../components/FanQuestLayout";
import { getFanTheme, readFanProfile } from "../../../lib/fanProfile";
import { ChallengeTitle, ChallengeIntro, PlayingFor, ScoringPanel } from "./ChallengeKit";

const QUESTIONS = [
  { context: "Example period: the home team scores at 02:00 and 12:00; the away team scores at 08:00.", question: "How many goals did the home team score?", options: ["One", "Two", "Three"], correct: 1 },
  { context: "Example timeline: a penalty at 04:00, then a goal at 06:00.", question: "Which happened first?", options: ["The goal", "The penalty"], correct: 1 },
  { context: "Example shot: the speed shown in the reveal was 120 km/h.", question: "What was the shot speed?", options: ["100 km/h", "120 km/h", "140 km/h"], correct: 1 },
];
export default function PeriodQuizPreview() {
  const [profile] = useState(readFanProfile);
  const [intro, setIntro] = useState(true);
  const [index, setIndex] = useState(0);
  const [choice, setChoice] = useState<number | null>(null);
  const [revealed, setRevealed] = useState(false);
  const [points, setPoints] = useState(0);
  const question = QUESTIONS[index];
  return <FanQuestLayout profile={profile} pageId="challenges" preview>
    <div className="fanquest-body period-preview ck-game-page">
      <div className="ck-game-header"><ChallengeTitle game="period" /><PlayingFor teamId={profile.team ?? "cup"} team={getFanTheme(profile.team).name} game="period" /></div>
      <div className="ck-game-layout" data-stage={intro ? "rules" : "playing"}><section className="ck-main fan-glass">
      {intro ? <ChallengeIntro teamId={profile.team ?? "cup"} pose={2} poseAlt="Hitsch introduces the quiz concept" lead="Explore the Period Quiz concept with three synthetic example questions." steps={[{ title: "Read the example", text: "Each question includes its own short fictional period summary." }, { title: "Choose your answer", text: "Recall a detail from that summary." }, { title: "See the result", text: "Correct answers show 10 simulated points. Nothing is saved." }]} note="Concept preview only. The regular Period Quiz is still in development." onStart={() => setIntro(false)} />
      : index >= QUESTIONS.length ? <section><h2 className="display">Preview complete</h2><p>Simulation total: {points} points · Nothing saved.</p><button type="button" onClick={() => { setIndex(0); setPoints(0); setChoice(null); setRevealed(false); }}>Restart preview</button></section>
      : <section><p className="tag">Example {index + 1} of {QUESTIONS.length}</p><p>{question.context}</p><h2>{question.question}</h2><div role="group" aria-label="Quiz answers">{question.options.map((option, value) => <button type="button" key={option} aria-pressed={choice === value} disabled={revealed} onClick={() => setChoice(value)}>{option}</button>)}</div>
        {revealed ? <><p role="status">{choice === question.correct ? "Correct · 10 simulated points" : `Correct answer: ${question.options[question.correct]} · 0 simulated points`}</p><button type="button" onClick={() => { setIndex(index + 1); setChoice(null); setRevealed(false); }}>Next question</button></> : <button type="button" disabled={choice === null} onClick={() => { setRevealed(true); if (choice === question.correct) setPoints(points + 10); }}>Check answer</button>}
      </section>}
      </section><aside className="ck-sidebar"><ScoringPanel tiers={[{ label: "Correct answer", points: 10 }, { label: "Incorrect answer", points: 0 }]} intro="Correct answers show 10 simulated points. Nothing is saved." teamId={profile.team ?? "cup"} team={getFanTheme(profile.team).name} /></aside></div>
    </div>
  </FanQuestLayout>;
}
