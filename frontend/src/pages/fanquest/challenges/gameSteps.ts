import { useState } from "react";
import { CHALLENGES, type ChallengeId } from "../../../lib/challengeCatalog";

// Titles, routes and progress of the challenges, shared by the game frame and the result.

export function challengeTitle(game: ChallengeId): string {
  return CHALLENGES.find((item) => item.id === game)!.title;
}

/** Where each challenge is played. */
export const CHALLENGE_PATH: Record<ChallengeId, string> = {
  predict: "/challenges/predictions",
  goal: "/challenges/goal-or-not",
  tempo: "/challenges/tempo-check",
  rules: "/challenges/rule-flash",
  period: "/challenges/period-quiz",
  duel: "/challenges/fan-duel",
  chronicle: "/challenges/game-chronicle",
};

/** One progress segment: right (ice), wrong (signal), the current question (paper), still to come, or answered earlier. */
export type Step = "right" | "wrong" | "current" | "todo" | "done";

/** Points of this sitting: every answered round counts once, keyed by its round. */
export function useRunningPoints(key: string | number | null | undefined, points: number | null | undefined): number {
  const [tally, setTally] = useState<Record<string, number>>({});
  if (key != null && points != null && tally[key] !== points) setTally({ ...tally, [key]: points });
  return Object.values(tally).reduce((sum, value) => sum + value, 0);
}

/** Right and wrong of the rounds played in this sitting, in order. */
export function useTrail(key: string | number | null | undefined, outcome: "right" | "wrong" | null): Record<string, "right" | "wrong"> {
  const [trail, setTrail] = useState<Record<string, "right" | "wrong">>({});
  // Prefixed, so numeric round ids keep the order they were played in.
  const id = `r${key}`;
  if (key != null && outcome && trail[id] !== outcome) setTrail({ ...trail, [id]: outcome });
  return trail;
}

/** Progress for games without a fixed number of rounds: the rounds so far, the current one, and at least five segments. */
export function openSteps(trail: Record<string, "right" | "wrong">, current: string | number | null | undefined): Step[] {
  const id = `r${current}`;
  const played = Object.entries(trail).filter(([key]) => current == null || key !== id).map(([, step]) => step as Step);
  const now: Step[] = current == null ? [] : [trail[id] ?? "current"];
  const steps = [...played, ...now];
  while (steps.length < 5) steps.push("todo");
  return steps;
}

/** Progress for a fixed number of rounds; earlier rounds without a known result count as answered. */
export function fixedSteps(total: number, position: number, trail: Record<string, "right" | "wrong">, keyAt: (position: number) => string | number): Step[] {
  return Array.from({ length: total }, (_, index) => {
    const at = index + 1;
    const result = trail[`r${keyAt(at)}`];
    if (at < position) return result ?? "done";
    if (at === position) return result ?? "current";
    return "todo";
  });
}

