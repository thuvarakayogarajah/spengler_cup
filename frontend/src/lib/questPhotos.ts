import type { TeamId } from "./fanProfile";

/** Identical relative paths in all six team folders and the neutral folder. */
export const QUEST_PHOTO_FILES = {
  challenges: "home_challenges.jpg",
  "match-center": "home_match-center.jpg",
  "your-team": "home_your_team.jpg",
  leaderboard: "home_leaderboard.jpg",
  "leaderboard-banner": "leaderboard.jpg",
  beginner: "beginner.jpg",
  expert: "expert.jpg",
  prediction: "challenges/prediction.jpg",
  "goal-or-not": "challenges/goalornot.jpg",
  "tempo-check": "challenges/tempocheck.jpg",
  "rule-flash": "challenges/ruleflash.jpg",
  "period-quiz": "challenges/periodquiz.jpg",
  "fan-duel": "challenges/fanduel.jpg",
  "game-chronicle": "challenges/gamechronicle.jpg",
} as const;

export type QuestPhotoKind = keyof typeof QUEST_PHOTO_FILES;

const LANDING_FALLBACK: Record<QuestPhotoKind, string> = {
  challenges: "quiz", "match-center": "stats", "your-team": "team", leaderboard: "points",
  "leaderboard-banner": "points", beginner: "points", expert: "stats", prediction: "stats",
  "goal-or-not": "quiz", "tempo-check": "quiz", "rule-flash": "quiz", "period-quiz": "points",
  "fan-duel": "team", "game-chronicle": "stats",
};

/** Missing team photos fall back to the same neutral subject, then a landing photo. */
export function questPhotoSources(team: TeamId | null, kind: QuestPhotoKind): string[] {
  const filename = QUEST_PHOTO_FILES[kind];
  return [...new Set([
    `/images/quest/${team ?? "neutral"}/${filename}`,
    `/images/quest/neutral/${filename}`,
    `/images/landing/cards/${LANDING_FALLBACK[kind]}.jpg`,
  ])];
}
