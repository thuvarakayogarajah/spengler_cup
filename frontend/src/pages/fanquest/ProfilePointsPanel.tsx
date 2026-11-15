import { useState, type CSSProperties } from "react";
import { Link } from "react-router";
import ThanksWindow, { type ThanksContent } from "../../components/ThanksWindow";
import { STREAK_GOAL, checkInToday, pointsForDay, useCheckIns } from "../../lib/fanCheckIn";
import { useFanProgress } from "../../lib/fanPoints";
import { unlockStamp } from "../../lib/fanStamps";
import { findStamp, toneOf } from "../../lib/passStamps";
import "./ProfilePointsPanel.css";

// Points summary and levels on the Profile & Team tab. The points are the account's real challenge
// points plus the daily check-in, which is kept on this device (fanCheckIn.ts). The levels are
// example thresholds.
function usePoints() {
  return (useFanProgress().progress?.total_points ?? 0) + useCheckIns().points;
}

const LEVELS = [
  { name: "Rookie", from: 0, unlocks: ["All break games", "Prediction of the Day"] },
  { name: "Playmaker", from: 250, unlocks: ["Steel frame on your fan pass", "Your name in the team top 20"] },
  { name: "Sniper", from: 1000, unlocks: ["Gold frame on your fan pass", "Hitsch celebration pose"] },
  { name: "Captain", from: 2500, unlocks: ["Black frame with the captain's C", "Captain badge in every ranking"] },
] as const;

// The check-in row shows seven days; today sits at most in the fourth place, earlier days of the streak before it.
const TODAY_SLOT = 3;
const RING_RADIUS = 52;

const loginPath = (next: string) => `/register?mode=login&next=${encodeURIComponent(next)}`;

function levelFor(points: number) {
  const index = LEVELS.findLastIndex((level) => points >= level.from);
  return { index, level: LEVELS[index], next: LEVELS[index + 1] };
}

function dayLabel(offset: number) {
  if (offset === 0) return "Today";
  const day = new Date();
  day.setDate(day.getDate() + offset);
  return day.toLocaleDateString("en-GB", { day: "numeric", month: "short" });
}

/** Level and points in one card: a ring shows the progress to the next level. */
function LevelSummary({ points, signedIn, idPrefix }: { points: number; signedIn: boolean; idPrefix: string }) {
  const { index, level, next } = levelFor(points);
  const progress = next ? (points - level.from) / (next.from - level.from) : 1;
  const circumference = 2 * Math.PI * RING_RADIUS;
  const ring = { "--ring-c": circumference, "--ring-offset": circumference * (1 - progress) } as CSSProperties;
  return <section className="pp-panel pp-summary" aria-labelledby={`${idPrefix}-level-heading`}>
    <div className="pp-ring" role="progressbar" aria-label={`Progress to ${next?.name ?? level.name}`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progress * 100)}>
      <svg viewBox="0 0 120 120" aria-hidden="true">
        <circle className="pp-ring-track" cx="60" cy="60" r={RING_RADIUS} />
        <circle className="pp-ring-fill" cx="60" cy="60" r={RING_RADIUS} style={ring} />
      </svg>
      <span className="pp-ring-label" aria-hidden="true"><small>Level</small>{String(index + 1).padStart(2, "0")}</span>
    </div>
    <div className="pp-summary-level">
      <p className="pp-label" id={`${idPrefix}-level-heading`}>My level</p>
      <p className="pp-level-name">{level.name}</p>
      <p className="pp-muted">{next ? <><b>{next.from - points} pts</b> to {next.name}</> : "Top level reached"}</p>
      <a href={`#${idPrefix}-levels`} className="pp-link">All levels <span aria-hidden="true">→</span></a>
    </div>
    <div className="pp-summary-points">
      <p className="pp-label" id={`${idPrefix}-points-heading`}>Fan Quest points</p>
      <p className="pp-points-value" aria-describedby={`${idPrefix}-points-heading`}>{points}<small>pts</small></p>
      <Link to={signedIn ? "/challenges" : loginPath("/challenges")} className="pp-link">Earn more <span aria-hidden="true">→</span></Link>
    </div>
  </section>;
}

/** What the window says after a check-in: a streak ring instead of a stamp, streak dots, confetti that rains. */
function checkInThanks(streakDay: number, points: number, unlocked: boolean): ThanksContent {
  const stamp = findStamp("streak");
  const inCycle = ((streakDay - 1) % STREAK_GOAL) + 1;
  const toGo = STREAK_GOAL - inCycle;
  const circumference = 2 * Math.PI * 44;
  return {
    key: `check-in-${streakDay}-${Date.now()}`,
    lines: [`Day ${streakDay}`, "checked in."],
    headline: `+${points} points!`,
    text: unlocked ? <>Seven days in a row. You unlocked the <b>7-day streak</b> stamp in your pass.</>
      : <>Come back tomorrow for <b>+{pointsForDay(streakDay + 1)} points</b>{toGo > 0 && streakDay < STREAK_GOAL ? <> and keep going: {toGo} more {toGo === 1 ? "day" : "days"} to the <b>7-day streak</b> stamp.</> : "."}</>,
    stamp: unlocked && stamp ? { stamp, tone: toneOf("streak"), collected: true } : undefined,
    badge: unlocked ? undefined : <div className="pp-streak-ring">
      <svg viewBox="0 0 100 100" aria-hidden="true">
        <circle cx="50" cy="50" r="44" />
        <circle cx="50" cy="50" r="44" style={{ "--ring-c": circumference, "--ring-offset": circumference * (1 - inCycle / STREAK_GOAL) } as CSSProperties} />
      </svg>
      <span><small>Day</small>{streakDay}</span>
    </div>,
    caption: unlocked ? <><b>Stamp</b><br />unlocked</> : <><b>{streakDay}</b>-day<br />streak</>,
    extra: <ol className="pp-streak-dots" aria-label={`Day ${inCycle} of ${STREAK_GOAL}`}>
      {Array.from({ length: STREAK_GOAL }, (_, index) => <li key={index} data-done={index < inCycle || undefined} data-now={index === inCycle - 1 || undefined} />)}
    </ol>,
    confetti: "rain",
    passTo: unlocked ? "/profile?tab=pass&stamp=streak" : "/profile?tab=pass",
    passLabel: unlocked ? "See it in my pass" : "View my pass",
    continueLabel: "Done",
  };
}

function CheckInStreak({ idPrefix }: { idPrefix: string }) {
  const { checkedToday, streakBefore } = useCheckIns();
  const [thanks, setThanks] = useState<ThanksContent | null>(null);
  const todaySlot = Math.min(streakBefore, TODAY_SLOT);
  const todayPoints = pointsForDay(streakBefore + 1);

  function checkIn() {
    const done = checkInToday();
    if (!done) return;
    const unlocked = done.streakDay >= STREAK_GOAL && unlockStamp("streak", "You checked in on Fan Quest seven days in a row.");
    setThanks(checkInThanks(done.streakDay, done.points, unlocked));
  }

  return <section className="pp-panel" aria-labelledby={`${idPrefix}-streak-heading`}>
    <div className="pp-head">
      <div>
        <h2 id={`${idPrefix}-streak-heading`} className="pp-heading">Daily check-in</h2>
        <p className="pp-muted">Check in every day. The longer your streak, the more points.</p>
      </div>
      {checkedToday ? <p className="pp-checked" role="status"><span aria-hidden="true">✓</span> Checked in today</p>
        : <button type="button" className="pp-checkin" onClick={checkIn}>Check in <span>+{todayPoints} pts</span></button>}
    </div>
    <ol className="pp-days">
      {Array.from({ length: 7 }, (_, index) => {
        const state = index < todaySlot ? "done" : index > todaySlot ? "upcoming" : checkedToday ? "today" : "due";
        return <li key={index} className="pp-day" data-state={state}>
          <span className="pp-day-points">{pointsForDay(streakBefore + 1 + index - todaySlot)} pts</span>
          <span className="pp-day-mark" aria-hidden="true">{state === "done" || state === "today" ? "✓" : "+"}</span>
          <span className="pp-day-date">{dayLabel(index - todaySlot)}</span>
          <span className="sr-only">{state === "done" || state === "today" ? "Checked in" : state === "due" ? "Not checked in yet" : "Not yet"}</span>
        </li>;
      })}
    </ol>
    <ThanksWindow content={thanks} />
  </section>;
}

function LevelsOverview({ points, idPrefix }: { points: number; idPrefix: string }) {
  const { index: current, next } = levelFor(points);
  return <section id={`${idPrefix}-levels`} className="pp-section" aria-labelledby={`${idPrefix}-levels-heading`}>
    <div className="pp-head">
      <h2 id={`${idPrefix}-levels-heading`} className="pp-heading">Discover the levels</h2>
      <p className="pp-muted">You have <b>{points}</b> points. {next ? `Collect ${next.from - points} more to reach ${next.name}.` : "You reached the top level."}</p>
    </div>
    <ol className="pp-level-grid">
      {LEVELS.map((level, index) => {
        const locked = index > current;
        return <li key={level.name} className="pp-level-tile" data-current={index === current || undefined} data-reached={index < current || undefined} data-locked={locked || undefined}>
        {index === current && <span className="pp-level-current">Your level</span>}
        {locked && <span className="pp-level-lock"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2.5" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></svg>Locked</span>}
        <span className="pp-level-number" aria-hidden="true">{String(index + 1).padStart(2, "0")}</span>
        <strong className="display">{level.name}</strong>
        <span className="pp-level-from">{locked ? `Unlocks at ${level.from.toLocaleString("en-GB")} pts` : level.from ? `${level.from.toLocaleString("en-GB")} pts` : "New fan"}</span>
        <ul>{level.unlocks.map((unlock) => <li key={unlock}>{unlock}</li>)}</ul>
      </li>;
      })}
    </ol>
  </section>;
}

/** Level, points and daily check-in. */
export default function ProfilePointsPanel({ signedIn, idPrefix = "pp" }: { signedIn: boolean; idPrefix?: string }) {
  const points = usePoints();
  return <div className="pp">
    <LevelSummary points={points} signedIn={signedIn} idPrefix={idPrefix} />
    <CheckInStreak idPrefix={idPrefix} />
  </div>;
}

/** All levels with what each one unlocks; the level card links here with the same idPrefix. */
export function ProfileLevels({ idPrefix = "pp" }: { idPrefix?: string }) {
  const points = usePoints();
  return <div className="pp">
    <LevelsOverview points={points} idPrefix={idPrefix} />
    <p className="pp-note">Example levels · Check-ins are saved on this device</p>
  </div>;
}
