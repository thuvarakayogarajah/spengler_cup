import { useMemo, useSyncExternalStore } from "react";
import { unlockStamp } from "./fanStamps";

// Daily check-in: the days a fan opened Fan Quest and checked in. Signed-in fans are checked in
// automatically on the first page they open each day (components/DailyCheckIn.tsx); guests press
// the button in their profile. Kept on this device only (like the stamps); nothing is sent to the server yet.

const KEY = "hitsch-fan-quest.checkins";
const CHANGED = "hitsch-fan-quest:checkins";

/** Points by streak day: day 1 to 7; every day after the seventh keeps the last value. */
export const CHECK_IN_POINTS = [5, 10, 15, 20, 25, 25, 25];
export const STREAK_GOAL = 7;
export const pointsForDay = (streakDay: number) => CHECK_IN_POINTS[Math.min(streakDay, CHECK_IN_POINTS.length) - 1];

// Local calendar day, so a check-in at 23:50 and one at 00:10 are two days.
const dayKey = (date: Date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
const daysAgo = (days: number, from: Date) => { const date = new Date(from); date.setDate(date.getDate() - days); return dayKey(date); };

function stored() {
  try { return localStorage.getItem(KEY) ?? "[]"; } catch { return "[]"; }
}
function parse(value: string): string[] {
  try { const days: unknown = JSON.parse(value); return Array.isArray(days) ? days.filter((day): day is string => typeof day === "string") : []; } catch { return []; }
}
function subscribe(notify: () => void) {
  window.addEventListener(CHANGED, notify);
  window.addEventListener("storage", notify);
  return () => { window.removeEventListener(CHANGED, notify); window.removeEventListener("storage", notify); };
}

export type CheckIns = { checkedToday: boolean; streakBefore: number; streak: number; points: number };

/** streakBefore: days in a row up to yesterday. streak: including today once checked in. points: everything check-ins earned. */
export function summarize(days: string[], today = new Date()): CheckIns {
  const set = new Set(days);
  const checkedToday = set.has(dayKey(today));
  let streakBefore = 0;
  while (set.has(daysAgo(streakBefore + 1, today))) streakBefore += 1;
  // Replay every day in order: a gap starts the streak again at day 1.
  let points = 0, run = 0, previous: string | null = null;
  for (const day of [...set].sort()) {
    const before = new Date(`${day}T12:00:00`);
    run = previous === daysAgo(1, before) ? run + 1 : 1;
    points += pointsForDay(run);
    previous = day;
  }
  return { checkedToday, streakBefore, streak: streakBefore + (checkedToday ? 1 : 0), points };
}

/** Every component showing check-ins or points re-renders when a check-in is saved. */
export function useCheckIns(): CheckIns {
  const value = useSyncExternalStore(subscribe, stored, () => "[]");
  return useMemo(() => summarize(parse(value)), [value]);
}

/** Saves today's check-in. Returns the streak day it was and its points, or null if today was done already. */
export function checkInToday(): { streakDay: number; points: number } | null {
  const days = parse(stored());
  const before = summarize(days);
  if (before.checkedToday) return null;
  try { localStorage.setItem(KEY, JSON.stringify([...days, dayKey(new Date())].slice(-120))); } catch { return null; }
  window.dispatchEvent(new Event(CHANGED));
  return { streakDay: before.streakBefore + 1, points: pointsForDay(before.streakBefore + 1) };
}

/** Checks in for today; on the seventh day in a row this also unlocks the 7-day streak stamp. */
export function checkInAndReward(): { streakDay: number; points: number; unlocked: boolean } | null {
  const done = checkInToday();
  if (!done) return null;
  const unlocked = done.streakDay >= STREAK_GOAL && unlockStamp("streak", "You opened Fan Quest seven days in a row.");
  return { ...done, unlocked };
}
