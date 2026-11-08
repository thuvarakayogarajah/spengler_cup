import type { Fan } from "./fanApi";
import { getFanTheme, type FanProfile } from "./fanProfile.ts";

// The only preview switch. Production builds default to disabled; local Vite defaults to enabled.
const previewEnvironment = import.meta.env ?? {};
export const CHALLENGE_PREVIEW_ENABLED = previewEnvironment.VITE_CHALLENGE_PREVIEW === "true" ||
  (previewEnvironment.DEV && previewEnvironment.VITE_CHALLENGE_PREVIEW !== "false");
export type PreviewGame = "goal-or-not" | "tempo-check" | "fan-duel" | "game-chronicle" | "period-quiz";
export type PreviewTransport = { fetchFan: () => Promise<Fan>; request: <T>(path: string, init?: RequestInit) => Promise<T>; logout: () => Promise<void> };

/** Synthetic fixtures and results live only in this closure. No network, storage, or account writes. */
export function createPreviewTransport(game: PreviewGame, profile: FanProfile): PreviewTransport {
  const team = getFanTheme(profile.team ?? "hcd").name;
  const opponent = team === "HC Davos" ? "U.S. Collegiate Selects" : "HC Davos";
  const fan: Fan = { fan_id: -1, nickname: "Preview fan", team, level: profile.level, registered: true, email_verified: true };
  const code = game === "tempo-check" ? "K2" : game === "game-chronicle" ? "L3" : game === "fan-duel" ? "L2" : "K1";
  const answers = new Set<number>();
  let earned = 0;
  const size = game === "fan-duel" ? 5 : 3;
  const closes = new Date(Date.now() + 30 * 60_000).toISOString();
  const cards = (profile.level === "expert" ? [1, 2, 3, 4, 5] : [1, 2]).map((id) => ({ card_id: `preview-${id}`, event: id % 2 ? "goal" : "penalty", team: id % 2 ? team : opponent, jersey_number: id + 10, player: `Example Player ${id}`, ...(profile.level === "expert" ? { score: `${Math.ceil(id / 2)}:0` } : {}) }));
  const events = cards.map((card, index) => ({ card_id: card.card_id, period: 1, game_clock_s: (index + 1) * 120, clock: `${(index + 1) * 2}:00`, minute: (index + 1) * 2, strength: "5v5" }));
  const fail = (message: string, status = 404): never => { throw Object.assign(new Error(message), { status }); };
  const duel = () => ({ session_id: -1, team_left: team, team_right: opponent, closes_at: closes, open: true, scenes: 5, answered: answers.size, points: earned });
  const round = () => {
    if (answers.size >= size) return fail("All synthetic preview scenes completed. Exit and reopen to restart.");
    return { round_id: answers.size + 1, game_code: code, level: profile.level, period: 1, position: answers.size + 1, question: code === "L3" ? { cards: [...cards].reverse(), up_to_period: 1, home_team: team, away_team: opponent } : { has_clip: false, shooting_team: team, shot: { x: 17, y: 5 }, goalie: { x: 28, y: 0 }, distance_m: 12, angle_deg: 20, team_strength: "5v5", scale: { min: 60, max: 180, step: profile.level === "expert" ? .1 : 10 } } };
  };
  function handle(path: string, init?: RequestInit): unknown {
    const method = init?.method ?? "GET";
    if (method === "GET" && path === "/api/v1/leaderboard/teams") return [];
    if (method === "GET" && path === "/api/v1/duels/current") return duel();
    if (method === "GET" && path === "/api/v1/duels/-1/standings") return { min_players: 5, teams: [] };
    if (method === "GET" && (path.startsWith("/api/v1/rounds/next?") || path.startsWith("/api/v1/duels/-1/next?"))) return round();
    const match = path.match(/^\/api\/v1\/rounds\/(\d+)\/answers$/);
    if (method === "POST" && match) {
      const id = Number(match[1]);
      if (answers.has(id)) return fail("Already answered in this preview.", 409);
      if (id !== answers.size + 1 || id > size) return fail("Unknown preview round.", 422);
      const answer = JSON.parse(String(init?.body ?? "{}" )).answer;
      if (!answer || typeof answer !== "object") return fail("Choose an answer.", 422);
      let result;
      if (code === "K2") {
        if (typeof answer.speed_kmh !== "number" || answer.speed_kmh < 60 || answer.speed_kmh > 180) return fail("Guess must be between 60 and 180 km/h", 422);
        const deviation = Math.abs(answer.speed_kmh - 120);
        const points = deviation <= 5 ? 10 : deviation <= 10 ? 7 : deviation <= 20 ? 4 : 0;
        result = { points, deviation_kmh: deviation, solution: { shot_speed_kmh: 120, shooter: "Example Player", fastest_shot: { speed_kmh: 150, shooter: "Example Player" } } };
      } else if (code === "L3") {
        const expected = cards.map((card) => card.card_id);
        if (!Array.isArray(answer.order) || answer.order.length !== expected.length || new Set(answer.order).size !== expected.length || answer.order.some((id: string) => !expected.includes(id))) return fail("Place every card exactly once.", 422);
        const placed = expected.map((id, index) => answer.order[index] === id);
        const correct = placed.every(Boolean);
        result = { points: placed.filter(Boolean).length * 2 + (correct ? 6 : 0), correct, placed_right: placed, solution: { order: expected, events } };
      } else {
        const goal = id % 2 === 1;
        if (profile.level === "expert" ? !["Goal", "Saved", "Blocked", "Missed"].includes(answer.shot_result) : typeof answer.is_goal !== "boolean") return fail("Choose a valid shot outcome.", 422);
        const outcome = goal ? "Goal" : "Saved";
        const correct = profile.level === "expert" ? answer.shot_result === outcome : answer.is_goal === goal;
        result = { points: correct ? 10 : 0, correct, solution: { is_goal: goal, shot_result: outcome, shooter: "Example Player", xg: .2 } };
      }
      answers.add(id); earned += result.points;
      return result;
    }
    return fail("This request is not part of the isolated preview.", 403);
  }
  return { fetchFan: async () => ({ ...fan }), request: async <T>(path: string, init?: RequestInit) => handle(path, init) as T, logout: async () => undefined };
}
