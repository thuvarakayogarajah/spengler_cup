import { CHALLENGES, type ChallengeId } from "./challengeCatalog";

// Stamps and badges a fan earns by playing. Kept on this device only (like the guest profile):
// nothing is sent to the server yet.

const KEY = "hitsch-fan-quest.stamps";
const STREAK_KEY = "hitsch-fan-quest.break-streak";

// seen: the fan has watched it being stamped into the pass; until then the pass presses it in with an animation.
export type Unlock = { on: string; earned: string; seen?: boolean };
/** Ids in passStamps.ts that are unlocked here instead of being example data. */
export const EARNED_STAMPS = ["predict", "break", "quiz", "duel", "hattrick", "sharp-shooter", "streak"];

// What each game can unlock, in the order a fan usually gets there.
const BY_GAME: Record<ChallengeId, string[]> = {
  predict: ["predict"], goal: ["break", "hattrick"], tempo: ["break", "sharp-shooter", "hattrick"], rules: ["break", "hattrick"],
  period: ["quiz"], duel: ["duel"], chronicle: [],
};
const BREAK_GAMES: ChallengeId[] = ["goal", "tempo", "rules"];

export type Played = { game: ChallengeId; points: number; maxPoints?: number; won?: boolean; detail?: string };

export function readUnlocks(): Record<string, Unlock> {
  try { return JSON.parse(localStorage.getItem(KEY) ?? "{}") as Record<string, Unlock>; } catch { return {}; }
}

export function markStampsSeen(ids: string[]) {
  const unlocks = readUnlocks();
  for (const id of ids) if (unlocks[id]) unlocks[id].seen = true;
  try { localStorage.setItem(KEY, JSON.stringify(unlocks)); } catch { /* storage unavailable */ }
}

export function unlockDate(unlock: Unlock) {
  return new Date(unlock.on).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}

/** Unlocks one stamp. Returns true when it is new, false when the fan had it already or it could not be saved. */
export function unlockStamp(id: string, earned: string) {
  const unlocks = readUnlocks();
  if (unlocks[id]) return false;
  unlocks[id] = { on: new Date().toISOString(), earned };
  try { localStorage.setItem(KEY, JSON.stringify(unlocks)); return true; } catch { return false; }
}

// Teams with their own fan badge artwork in the pass.
const TEAM_BADGE: Record<string, string> = { hcd: "hcd-supporter", usc: "usc-college-crew" };

/** The badge the welcome window shows for a team: its fan badge, or First Pick where none is designed yet. */
export function registrationStamp(team: string) {
  return TEAM_BADGE[team] ?? "first-pick";
}

/** Finishing registration unlocks First Pick and the team's fan badge; the pass presses them in on the first visit. */
export function unlockRegistrationStamps(team: string, teamName: string) {
  const unlocks = readUnlocks();
  const on = new Date().toISOString();
  const earned = [["first-pick", `You picked ${teamName} as your team.`], ...(TEAM_BADGE[team] ? [[TEAM_BADGE[team], `You chose ${teamName} as your team.`]] : [])];
  for (const [id, text] of earned) if (!unlocks[id]) unlocks[id] = { on, earned: text };
  try { localStorage.setItem(KEY, JSON.stringify(unlocks)); } catch { /* storage unavailable: the badges still count through the team */ }
}

/**
 * Works out what a finished game unlocks. With persist the new stamps are saved; without it (admin
 * preview) nothing is written and the result only shows what would unlock.
 */
export function recordPlay(play: Played, persist: boolean): { unlocked: { id: string; earned: string }[]; next: string | null } {
  const title = CHALLENGES.find((item) => item.id === play.game)?.title ?? "a challenge";
  const earned: [string, string][] = [];
  if (BREAK_GAMES.includes(play.game)) {
    // The game title leads the sentence, because "Goal or Not?" brings its own punctuation.
    earned.push(["break", play.points ? `${title} earned you +${play.points} points.` : `${title} was your first break game.`]);
    let streak = 0;
    try { streak = play.points > 0 ? Number(localStorage.getItem(STREAK_KEY) ?? 0) + 1 : 0; if (persist) localStorage.setItem(STREAK_KEY, String(streak)); } catch { /* storage unavailable: no streak */ }
    if (streak >= 3) earned.push(["hattrick", "You got three break-game answers right in a row."]);
    if (play.game === "tempo" && play.points >= 10) earned.push(["sharp-shooter", "Your Tempo Check guess was within 5 km/h of the real speed."]);
  }
  if (play.game === "predict") earned.push(["predict", play.detail ?? "You made your first Prediction of the Day."]);
  if (play.game === "period" && play.maxPoints && play.points >= play.maxPoints) earned.push(["quiz", "You answered every question of a Period Quiz correctly."]);
  if (play.game === "duel" && play.won) earned.push(["duel", play.detail ?? "Your instinct beat the stats in a Fan Duel."]);

  const unlocks = readUnlocks();
  const unlocked = earned.filter(([id]) => !unlocks[id]).map(([id, text]) => ({ id, earned: text }));
  if (persist && unlocked.length) {
    const on = new Date().toISOString();
    for (const stamp of unlocked) unlocks[stamp.id] = { on, earned: stamp.earned };
    try { localStorage.setItem(KEY, JSON.stringify(unlocks)); } catch { /* storage unavailable: shown once, not kept */ }
  }
  const have = new Set([...Object.keys(unlocks), ...unlocked.map((stamp) => stamp.id)]);
  return { unlocked, next: BY_GAME[play.game].find((id) => !have.has(id)) ?? null };
}
