import { useEffect, useState, type CSSProperties } from "react";
import ThanksWindow, { type ThanksContent } from "./ThanksWindow";
import { STREAK_GOAL, checkInAndReward, pointsForDay } from "../lib/fanCheckIn";
import { findStamp, toneOf } from "../lib/passStamps";
import { useSignedIn } from "../lib/useSignedIn";
import { TOUR_END_EVENT, tourPending } from "../lib/walkthrough";
import "./DailyCheckIn.css";

/** What the window says after a check-in: a streak ring instead of a stamp, streak dots, confetti that rains. */
export function checkInThanks(streakDay: number, points: number, unlocked: boolean): ThanksContent {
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
    badge: unlocked ? undefined : <div className="dc-streak-ring">
      <svg viewBox="0 0 100 100" aria-hidden="true">
        <circle cx="50" cy="50" r="44" />
        <circle cx="50" cy="50" r="44" style={{ "--ring-c": circumference, "--ring-offset": circumference * (1 - inCycle / STREAK_GOAL) } as CSSProperties} />
      </svg>
      <span><small>Day</small>{streakDay}</span>
    </div>,
    caption: unlocked ? <><b>Stamp</b><br />unlocked</> : <><b>{streakDay}</b>-day<br />streak</>,
    extra: <ol className="dc-streak-dots" aria-label={`Day ${inCycle} of ${STREAK_GOAL}`}>
      {Array.from({ length: STREAK_GOAL }, (_, index) => <li key={index} data-done={index < inCycle || undefined} data-now={index === inCycle - 1 || undefined} />)}
    </ol>,
    confetti: "rain",
    passTo: unlocked ? "/profile?tab=pass&stamp=streak" : "/profile?tab=pass",
    passLabel: unlocked ? "See it in my pass" : "View my pass",
    continueLabel: "Done",
  };
}

/**
 * Signed-in fans keep their streak just by coming back: the first page they open on a new day
 * checks them in and shows the check-in window once. Guests check in by hand in their profile.
 * While the Home tour is about to run, the check-in waits for it to end, so the two never stack.
 */
export default function DailyCheckIn() {
  const signedIn = useSignedIn();
  const [thanks, setThanks] = useState<ThanksContent | null>(null);
  useEffect(() => {
    if (!signedIn) return;
    const checkIn = () => {
      // Returns null once today is done, so the window shows only on the first page of the day.
      const done = checkInAndReward();
      if (done) setThanks(checkInThanks(done.streakDay, done.points, done.unlocked));
    };
    if (!tourPending(window.location.pathname, window.location.search)) { checkIn(); return; }
    window.addEventListener(TOUR_END_EVENT, checkIn, { once: true });
    return () => window.removeEventListener(TOUR_END_EVENT, checkIn);
  }, [signedIn]);
  return <ThanksWindow content={thanks} />;
}
