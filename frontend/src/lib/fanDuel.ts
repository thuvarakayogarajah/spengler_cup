import type { PlayerStats } from "../components/PlayerCard";

// L2 Fan Duel: player against player, one from each team. The fan picks by instinct, then the
// real match stats (GET /api/v1/players) decide. Pure functions, so the pairing can be tested.

export type StatKey = "goals" | "assists" | "points" | "shots_on_goal" | "shot_attempts" | "xg_total";

// axis: the short name on the stat radar.
export type StatInfo = { key: StatKey; short: string; label: string; axis: string; expertOnly?: boolean };

/** Every stat on the reveal, in the order of the player cards. */
export const DUEL_STATS: StatInfo[] = [
  { key: "goals", short: "G", label: "Goals", axis: "Goals" },
  { key: "assists", short: "A", label: "Assists", axis: "Assists" },
  { key: "points", short: "PTS", label: "Points", axis: "Points" },
  { key: "shots_on_goal", short: "SOG", label: "Shots on goal", axis: "On goal" },
  { key: "shot_attempts", short: "SHOTS", label: "Shot attempts", axis: "Shots" },
  { key: "xg_total", short: "xG", label: "Expected goals", axis: "xG", expertOnly: true },
];

/** One stat in a battle's score and how much it counts. */
export type ScorePart = { key: StatKey; weight: number };

// stat: the main stat, marked on the radar. score: what decides the battle; broad questions
// combine several stats. hide: stats kept back until the result, so the vote is not given away.
type BattleType = {
  id: string; title: string; question: string; stat: StatKey; explain: string; hide: StatKey[];
  score?: ScorePart[]; scoreLabel?: string; level?: "beginner" | "expert";
};

/** Battles per duel: short enough for one break. */
export const DUEL_BATTLES = 3;

/** How many of each team's leaders in a stat may be paired: the closest pair among them plays. */
export const PAIR_POOL = 3;

// Order matters: rare stats (assists, goals) pick their players first, so every battle
// still has a real contest after earlier battles used the leaders. Narrow questions name
// their stat; points are hidden with goals or assists, because they add up to them.
const BATTLE_TYPES: BattleType[] = [
  { id: "teamplayer", title: "Top Playmaker", question: "Who set up the most goals tonight?", stat: "assists", hide: ["assists", "points"], explain: "An assist is a pass that set up a goal." },
  { id: "finisher", title: "Deadliest Finisher", question: "Who scored the most goals tonight?", stat: "goals", hide: ["goals", "points"], explain: "Goals scored in the game." },
  { id: "danger", title: "Most Dangerous Player", question: "Who was the most dangerous player tonight?", stat: "xg_total", score: [{ key: "xg_total", weight: 1 }, { key: "shots_on_goal", weight: 0.1 }], scoreLabel: "Danger score", hide: ["xg_total", "shots_on_goal"], explain: "Danger score: expected goals, plus 0.1 for every shot on goal.", level: "expert" },
  { id: "volume", title: "Busiest Shooter", question: "Who fired the most shots tonight?", stat: "shot_attempts", hide: ["shot_attempts"], explain: "Every shot attempt counts, also blocked and missed ones.", level: "beginner" },
  { id: "goalie", title: "Goalie Tester", question: "Who put the most shots on goal tonight?", stat: "shots_on_goal", hide: ["shots_on_goal"], explain: "Shots that reached the goalie or went in." },
  { id: "impact", title: "Biggest Impact", question: "Who had the biggest impact tonight?", stat: "points", score: [{ key: "points", weight: 1 }, { key: "xg_total", weight: 1 }], scoreLabel: "Impact score", hide: ["points", "xg_total"], explain: "Impact score: points (goals plus assists) plus expected goals." },
];

export type Battle = {
  id: string; title: string; question: string; stat: StatKey; explain: string;
  score: ScorePart[]; scoreLabel?: string; hide: StatKey[]; left: PlayerStats; right: PlayerStats;
};

/** A player's score in a battle, rounded to two decimals so float noise cannot split a tie. */
export function scoreOf(score: ScorePart[], player: PlayerStats): number {
  return Math.round(score.reduce((sum, part) => sum + part.weight * player[part.key], 0) * 100) / 100;
}

/** The score of a battle in words and numbers: "Danger score" or the plain stat. */
export function scoreName(battle: Battle): string {
  return battle.scoreLabel ?? DUEL_STATS.find((stat) => stat.key === battle.stat)!.label;
}

export function formatScore(battle: Battle, value: number): string {
  return battle.score.length > 1 ? value.toFixed(2) : formatStat(battle.stat, value);
}

export type Verdict = { winner: "left" | "right" | "tie"; left: number; right: number };

function byScore(score: ScorePart[]) {
  return (a: PlayerStats, b: PlayerStats) => scoreOf(score, b) - scoreOf(score, a) || b.points - a.points || b.xg_total - a.xg_total || a.full_name.localeCompare(b.full_name);
}

/** The opponent: the other team with the most players in the stats. */
export function opponentOf(team: string, players: PlayerStats[]): string | null {
  const counts = new Map<string, number>();
  for (const player of players) if (player.team_name !== team) counts.set(player.team_name, (counts.get(player.team_name) ?? 0) + 1);
  return [...counts].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0]?.[0] ?? null;
}

/**
 * Up to DUEL_BATTLES battles between `team` (left) and `opponent` (right). Each battle looks at the
 * PAIR_POOL best unused players of each team in its score and pairs the two that are closest, so
 * the contest stays open; nobody appears twice. Equal scores are never paired (a battle needs a
 * winner), and a battle without such a pair is left out.
 */
export function buildBattles(players: PlayerStats[], team: string, opponent: string, level: "beginner" | "expert"): Battle[] {
  const used = new Set<string>();
  const battles: Battle[] = [];
  for (const type of BATTLE_TYPES) {
    if (battles.length >= DUEL_BATTLES) break;
    if (type.level && type.level !== level) continue;
    const score = type.score ?? [{ key: type.stat, weight: 1 }];
    const pool = (side: string) => players.filter((player) => player.team_name === side && !used.has(player.player_id)).sort(byScore(score)).slice(0, PAIR_POOL);
    const pair = closestPair(pool(team), pool(opponent), score);
    if (!pair) continue;
    const [left, right] = pair;
    used.add(left.player_id);
    used.add(right.player_id);
    battles.push({ id: type.id, title: type.title, question: type.question, stat: type.stat, explain: type.explain, score, scoreLabel: type.scoreLabel, hide: type.hide, left, right });
  }
  return battles;
}

/**
 * The pair with the smallest gap relative to the higher score; equal scores are skipped. On the same
 * gap the stronger pair wins, then the order of the pools (best players first).
 */
function closestPair(lefts: PlayerStats[], rights: PlayerStats[], score: ScorePart[]): [PlayerStats, PlayerStats] | null {
  let best: { pair: [PlayerStats, PlayerStats]; gap: number; total: number } | null = null;
  for (const left of lefts) {
    for (const right of rights) {
      const a = scoreOf(score, left);
      const b = scoreOf(score, right);
      if (a === b) continue;
      const gap = Math.abs(a - b) / Math.max(a, b);
      const total = a + b;
      if (!best || gap < best.gap - 1e-9 || (Math.abs(gap - best.gap) <= 1e-9 && total > best.total)) best = { pair: [left, right], gap, total };
    }
  }
  return best?.pair ?? null;
}

/** Who the stats name: the higher score in the battle; equal scores are a tie. */
export function verdict(battle: Battle): Verdict {
  const left = scoreOf(battle.score, battle.left);
  const right = scoreOf(battle.score, battle.right);
  return { winner: left > right ? "left" : right > left ? "right" : "tie", left, right };
}

/** The side ahead in one stat, or null when both have the same value. */
export function statLeader(battle: Battle, key: StatKey): "left" | "right" | null {
  const left = battle.left[key];
  const right = battle.right[key];
  return left > right ? "left" : right > left ? "right" : null;
}

/**
 * The stats shown to a fan of this level, the battle's own stat first. Before the vote
 * (revealed false) the stats that decide the battle are left out.
 */
export function battleStats(battle: Battle, level: "beginner" | "expert", revealed = true): StatInfo[] {
  const shown = DUEL_STATS.filter((stat) => (level === "expert" || !stat.expertOnly || stat.key === battle.stat) && (revealed || !battle.hide.includes(stat.key)));
  return [...shown.filter((stat) => stat.key === battle.stat), ...shown.filter((stat) => stat.key !== battle.stat)];
}

/** The stats kept back until the result, as this level would see them. */
export function hiddenStats(battle: Battle, level: "beginner" | "expert"): StatInfo[] {
  return battleStats(battle, level).filter((stat) => battle.hide.includes(stat.key));
}

/** How sure the fan was: the longer the card is held, the higher the stake. */
export const CONFIDENCE = [
  { level: 1, label: "Hunch" },
  { level: 2, label: "Sure" },
  { level: 3, label: "Certain" },
] as const;
export type Confidence = 1 | 2 | 3;

/** Instinct points for one vote: right earns the stake, wrong costs it minus one (a hunch is free). */
export function instinctPoints(right: boolean, confidence: Confidence): number {
  return right ? confidence : -(confidence - 1);
}

/** Share of the stats (0-100) in which a side is ahead; stats with equal values do not count. */
export function statsShare(battle: Battle, side: "left" | "right", stats: StatInfo[]): number {
  const decided = stats.map((stat) => statLeader(battle, stat.key)).filter((leader) => leader !== null);
  return decided.length ? Math.round((decided.filter((leader) => leader === side).length / decided.length) * 100) : 0;
}

/** A pick matches the stats when it names the winner. Battles are built without ties. */
export function pickMatches(battle: Battle, pick: "left" | "right"): boolean {
  return verdict(battle).winner === pick;
}

export function formatStat(key: StatKey, value: number): string {
  return key === "xg_total" ? value.toFixed(2) : String(value);
}

/** "CA" for Calle Andersson: the avatar on a pick card. */
export function initials(name: string): string {
  const parts = name.trim().split(/\s+/);
  return ((parts[0]?.[0] ?? "") + (parts.length > 1 ? parts[parts.length - 1][0] : "")).toUpperCase();
}

/** The highest value of every stat across all players: the outer ring of the radar. */
export function statMaxima(players: PlayerStats[]): Record<StatKey, number> {
  const maxima = {} as Record<StatKey, number>;
  for (const stat of DUEL_STATS) maxima[stat.key] = Math.max(0, ...players.map((player) => player[stat.key]));
  return maxima;
}

/**
 * Corner points of a radar shape in a square of `size`: axis i starts at the top and runs clockwise;
 * each value is its share of the axis maximum (0 at the centre, the maximum on the outer ring).
 */
export function radarPoint(index: number, count: number, share: number, size: number, radius: number): [number, number] {
  const angle = -Math.PI / 2 + (index * 2 * Math.PI) / count;
  const centre = size / 2;
  const clamped = Math.max(0, Math.min(1, share));
  return [centre + Math.cos(angle) * radius * clamped, centre + Math.sin(angle) * radius * clamped];
}

/**
 * Hitsch's one-line remark before the vote, from the stats the fan can see. He never names the
 * winner: the deciding stats stay hidden, so he only argues against the pick or backs it.
 */
export function hitschRemark(battle: Battle, pick: "left" | "right", stats: StatInfo[]): string {
  const other = pick === "left" ? "right" : "left";
  const mine = battle[pick];
  const theirs = battle[other];
  const name = (player: PlayerStats) => player.full_name.split(" ").slice(-1)[0];
  const unit = (stat: StatInfo) => stat.label.toLowerCase();
  const against = stats.filter((stat) => theirs[stat.key] > mine[stat.key]);
  if (!against.length) {
    return stats.some((stat) => mine[stat.key] > theirs[stat.key])
      ? `${name(mine)} is not behind in anything you can see. The deciding number is still hidden, though.`
      : "Level in everything you can see. This one comes down to the hidden number.";
  }
  // The stat where the other player is furthest ahead, relative to the pick.
  const strongest = [...against].sort((a, b) => (theirs[b.key] - mine[b.key]) / (Math.max(mine[b.key], theirs[b.key]) || 1) - (theirs[a.key] - mine[a.key]) / (Math.max(mine[a.key], theirs[a.key]) || 1))[0];
  return `${name(theirs)} has more ${unit(strongest)}: ${formatStat(strongest.key, theirs[strongest.key])} to ${formatStat(strongest.key, mine[strongest.key])}. Does that matter for this question?`;
}
