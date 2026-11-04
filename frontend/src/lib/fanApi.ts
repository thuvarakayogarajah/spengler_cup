import { readFanProfile } from "./fanProfile";

// Shared API access for the challenges that talk to the backend (K1, K2).

export type FanProfile = { nickname: string; team: string; level: "beginner" | "expert" };
export type TeamStanding = { team: string; participants: number; avg_points: number };

export const TOKEN_KEY = "hitsch-fan-quest.api-token";
const TEAM_NAMES: Record<string, string> = {
  hcd: "HC Davos", usc: "U.S. Collegiate Selects", scl: "SCL Tigers",
  man: "Adler Mannheim", fhc: "Frölunda HC", ilv: "Ilves Tampere",
};
// Neutral fans play for HC Davos by default.
const DEFAULT_TEAM = TEAM_NAMES.hcd;

export async function request<T>(path: string, token?: string, init?: RequestInit): Promise<T> {
  const response = await fetch(path, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { "X-Fan-Token": token } : {}),
      ...init?.headers,
    },
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(payload.detail || `Request failed (${response.status})`) as Error & { status: number };
    error.status = response.status;
    throw error;
  }
  return payload as T;
}

/** Game-specific, player-friendly text per status code instead of the raw API message. */
export function errorText(cause: unknown, fallback: string, byStatus: Record<number, string> = {}): string {
  const status = (cause as { status?: number } | null)?.status;
  return (status != null && byStatus[status]) || fallback;
}

export function profileFromStorage(): FanProfile {
  const saved = readFanProfile();
  return {
    nickname: saved.nickname,
    team: saved.team ? TEAM_NAMES[saved.team] : DEFAULT_TEAM,
    level: saved.level,
  };
}
