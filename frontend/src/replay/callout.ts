import type { ReplayEvent, ReplayPlayer } from "./api";

export type EventCallout = { playerId: string | null; type: string; text: string; tone: "goal" | "event" };

const LABELS: Record<string, string> = {
  Pass: "Pass", Shot: "Shot", Goal: "Goal", Penalty: "Penalty", Faceoff: "Faceoff", PuckControl: "Puck control",
  BluelineCrossing: "Blue line", Dump: "Dump-in", Clear: "Clearance", Stoppage: "Stoppage",
};

/** Last name for the on-ice label, e.g. "Rasmus Asplund" → "Asplund". */
export function shortName(name: string | null | undefined) {
  const words = name?.trim().split(/\s+/).filter(Boolean) ?? [];
  return words.at(-1) ?? null;
}

function playerName(players: ReadonlyMap<string, ReplayPlayer>, name: string | null | undefined, id: string | null | undefined) {
  return shortName(name) ?? shortName(id ? players.get(id)?.full_name : null);
}

/** Event label shown next to the player who made the play, e.g. "Pass · Asplund → Fink". */
export function eventCallout(event: ReplayEvent | undefined, players: ReadonlyMap<string, ReplayPlayer>): EventCallout | null {
  if (!event) return null;
  const type = LABELS[event.event_type] ?? event.event_type.replace(/([a-z])([A-Z])/g, "$1 $2");
  const from = playerName(players, event.primary_player, event.primary_player_id);
  const to = playerName(players, event.secondary_player, event.secondary_player_id);
  const goal = event.event_type === "Goal" || event.shot_result === "Goal";
  let detail = from ?? "";
  if (event.event_type === "Pass" && from && to) detail = `${from} → ${to}`;
  if (event.event_type === "Shot" && event.shot_result) detail = [from, event.shot_result].filter(Boolean).join(" · ");
  if (event.event_type === "Penalty" && event.penalty_reason) detail = [from, event.penalty_reason].filter(Boolean).join(" · ");
  if (!detail && !goal && !LABELS[event.event_type]) return null;
  return { playerId: event.primary_player_id ?? null, type, text: detail ? `${type} · ${detail}` : type, tone: goal ? "goal" : "event" };
}

/** Position on the rink view (viewBox -2 -2 64 34) in percent, for HTML labels over the rink. */
export function rinkPercent(point: { x: number; y: number }) {
  return {
    left: `${Math.max(6, Math.min(94, (point.x + 32) / 64 * 100))}%`,
    top: `${Math.max(8, Math.min(92, (17 - point.y) / 34 * 100))}%`,
  };
}
