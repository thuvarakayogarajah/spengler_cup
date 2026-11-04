import { getFanTheme, readFanProfile, TEAM_IDS, TEAM_THEMES } from "./fanProfile";

// Fan API shared by the challenges and registration. Guests are identified by an X-Fan-Token kept
// in localStorage; fans with an account by the httpOnly session cookie the backend sets on login.

export const TOKEN_KEY = "hitsch-fan-quest.api-token";
// Read by the onboarding steps to mark registration as done.
const REGISTERED_KEY = "hitsch-fan-quest.registered";
const PROFILE_KEYS = ["hitsch-fan-quest.nickname", "hitsch-fan-quest.team", "hitsch-fan-quest.level"];
// Neutral fans play for HC Davos by default.
const DEFAULT_TEAM = "HC Davos";

export type Fan = { fan_id: number; nickname: string; team: string; level: "beginner" | "expert"; registered: boolean };
export type TeamStanding = { team: string; participants: number; avg_points: number };

export function guestToken(): string {
  return localStorage.getItem(TOKEN_KEY) ?? "";
}

/** The onboarding profile as the backend expects it. */
export function profileFromStorage(): Pick<Fan, "nickname" | "team" | "level"> {
  const saved = readFanProfile();
  return { nickname: saved.nickname, team: saved.team ? getFanTheme(saved.team).name : DEFAULT_TEAM, level: saved.level };
}

export async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const token = guestToken();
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

/** The signed-in fan or guest, or null when neither is known to the backend. */
export async function fetchFan(): Promise<Fan | null> {
  try {
    const fan = await request<Fan>("/api/v1/auth/me");
    if (fan.registered) localStorage.setItem(REGISTERED_KEY, "true");
    else localStorage.removeItem(REGISTERED_KEY);
    return fan;
  } catch (cause) {
    // The session expired or was ended elsewhere, so the stored flag is stale.
    if ((cause as { status?: number }).status === 401) localStorage.removeItem(REGISTERED_KEY);
    return null;
  }
}

/** Creates an anonymous guest from the onboarding profile and keeps its token. */
export async function startGuest(): Promise<void> {
  const fan = await request<{ token: string }>("/api/v1/fans", {
    method: "POST",
    body: JSON.stringify(profileFromStorage()),
  });
  localStorage.setItem(TOKEN_KEY, fan.token);
}

/** Turns the current guest (created first if needed) into an account; its points carry over. */
export async function register(email: string, password: string): Promise<void> {
  const fan = await fetchFan();
  if (fan?.registered) throw new Error("You are already signed in.");
  if (!fan) await startGuest();
  // The guest may have been created before onboarding, so the account takes the current profile.
  const profile = readFanProfile().hasProfile ? profileFromStorage() : {};
  await request("/api/v1/auth/register", { method: "POST", body: JSON.stringify({ email, password, ...profile }) });
  // The guest token is retired by the backend; the session cookie takes over.
  localStorage.removeItem(TOKEN_KEY);
  localStorage.setItem(REGISTERED_KEY, "true");
}

/** The pages read the fan profile from localStorage, so a login on a new device copies it there. */
function rememberProfile(fan: Fan): void {
  const team = TEAM_IDS.find((id) => TEAM_THEMES[id].name === fan.team);
  const [nicknameKey, teamKey, levelKey] = PROFILE_KEYS;
  localStorage.setItem(nicknameKey, fan.nickname);
  if (team) localStorage.setItem(teamKey, team);
  localStorage.setItem(levelKey, fan.level);
}

export async function login(email: string, password: string): Promise<void> {
  await request("/api/v1/auth/login", { method: "POST", body: JSON.stringify({ email, password }) });
  localStorage.removeItem(TOKEN_KEY);
  localStorage.setItem(REGISTERED_KEY, "true");
  const fan = await fetchFan();
  if (fan) rememberProfile(fan);
}

/** Whether this browser logged in to an account; the session cookie itself is httpOnly. */
export function isSignedIn(): boolean {
  return localStorage.getItem(REGISTERED_KEY) === "true";
}

export async function logout(): Promise<void> {
  // An account's profile goes with it, so the next person on this device starts fresh.
  if (isSignedIn()) for (const key of PROFILE_KEYS) localStorage.removeItem(key);
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(REGISTERED_KEY);
  await request("/api/v1/auth/logout", { method: "POST" }).catch(() => undefined);
}
