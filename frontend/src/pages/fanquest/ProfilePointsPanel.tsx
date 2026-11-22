import { useState, type CSSProperties } from "react";
import ThanksWindow, { type ThanksContent } from "../../components/ThanksWindow";
import { STREAK_GOAL, checkInToday, pointsForDay, useCheckIns } from "../../lib/fanCheckIn";
import { unlockStamp } from "../../lib/fanStamps";
import { findStamp, toneOf } from "../../lib/passStamps";
import "./ProfilePointsPanel.css";

// Points and the daily check-in on the profile. The points are the account's real challenge points
// plus the daily check-in, which is kept on this device (fanCheckIn.ts).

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

/** Daily check-in as one settings row: streak in the meta line, a quiet button while it is due. */
export default function CheckInRow() {
  const { checkedToday, streakBefore, streak } = useCheckIns();
  const [thanks, setThanks] = useState<ThanksContent | null>(null);
  const todayPoints = pointsForDay(streakBefore + 1);

  function checkIn() {
    const done = checkInToday();
    if (!done) return;
    const unlocked = done.streakDay >= STREAK_GOAL && unlockStamp("streak", "You checked in on Fan Quest seven days in a row.");
    setThanks(checkInThanks(done.streakDay, done.points, unlocked));
  }

  return <div className="rd-row pp-row">
    <div className="rd-row-main">
      <span className="rd-row-title" id="pp-checkin-title">Daily check-in</span>
      <span className="rd-row-meta">{checkedToday ? `Done today · ${streak}-day streak` : streakBefore ? `${streakBefore}-day streak · keep it going` : "The longer your streak, the more points"}</span>
    </div>
    {checkedToday
      ? <span className="pp-done" role="status"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m5 12 4 4L19 6" /></svg>Checked in</span>
      : <button type="button" className="pp-checkin" aria-describedby="pp-checkin-title" onClick={checkIn}>Check in <span className="rd-points-plus">+{todayPoints}</span></button>}
    <ThanksWindow content={thanks} />
  </div>;
}
