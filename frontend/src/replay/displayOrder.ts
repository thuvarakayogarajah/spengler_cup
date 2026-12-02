import type { TeamSide } from "./api";

// HC Davos hosts the Spengler Cup and is shown as the home team: first, on the left, its score
// first. The tracking data labels the other team "Home", so only the display order flips here;
// players, positions and scores stay with their data side.
export const HOST_TEAM = "HC Davos";

/** The two data sides in display order: the host first. */
export function displaySides(awayName: string | null | undefined): readonly [TeamSide, TeamSide] {
  return awayName === HOST_TEAM ? ["Away", "Home"] : ["Home", "Away"];
}

/** A "home:away" score from the data in display order. */
export function displayScore(score: string, awayName: string | null | undefined): string {
  if (awayName !== HOST_TEAM) return score;
  const [home, away] = score.split(":");
  return `${away}:${home}`;
}
