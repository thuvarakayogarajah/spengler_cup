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
