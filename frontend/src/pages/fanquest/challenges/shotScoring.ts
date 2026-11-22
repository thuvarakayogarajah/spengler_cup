// Answers, results and points of a shot call; the backend scores, this only describes it.

// Experts call the exact outcome; the values match ShotResult in the pipeline and K1_OUTCOMES in the API.
export type Outcome = "Goal" | "Saved" | "Blocked" | "Missed";
export type ShotAnswer = { is_goal: boolean } | { shot_result: Outcome };
export type ShotResolution = {
  correct: boolean;
  points: number;
  solution: { is_goal: boolean; xg?: number; shooter?: string; shot_result?: Outcome; shot_speed_kmh?: number | null };
};

export const RATINGS: Record<number, string> = { 10: "Right call!", 0: "Not this time" };
// Hitsch's reaction: cheering for a right call, thumbs up to cheer the fan on after a miss.
export const REACTION_POSE: Record<number, number> = { 10: 5, 0: 1 };

// Same rule as the backend's K1 scoring; shown here for transparency only.
export function tiersFor(level: "beginner" | "expert") {
  const call = level === "expert" ? "outcome" : "call";
  return [
    { label: `Right ${call}`, points: 10 },
    { label: `Wrong ${call}`, points: 0 },
  ];
}

export function resultOf(resolution: ShotResolution, expert: boolean): string {
  const { solution } = resolution;
  return expert && solution.shot_result ? solution.shot_result : solution.is_goal ? "Goal" : "No goal";
}

/** "Saved. You said goal. The puck flew at 92 km/h." for Hitsch's line after the reveal. */
export function revealText(resolution: ShotResolution, choice: string | null, expert: boolean): string {
  const result = resultOf(resolution, expert);
  const speed = resolution.solution.shot_speed_kmh;
  return `${result}${result === "Goal" ? "!" : "."}${choice != null ? ` You said ${choice}.` : ""}${speed != null ? ` The puck flew at ${speed} km/h.` : ""}`;
}
