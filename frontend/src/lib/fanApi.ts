import { getFanTheme, readFanProfile, TEAM_IDS, TEAM_THEMES } from "./fanProfile";

// Fan API shared by the challenges and registration. Guests are identified by an X-Fan-Token kept
// in localStorage; fans with an account by the httpOnly session cookie the backend sets on login.

export const TOKEN_KEY = "hitsch-fan-quest.api-token";
// Read by the onboarding steps to mark registration as done.
const REGISTERED_KEY = "hitsch-fan-quest.registered";
const PROFILE_KEYS = ["hitsch-fan-quest.nickname", "hitsch-fan-quest.team", "hitsch-fan-quest.level"];
// Set once a visitor chose "Just watch"; also shuffles their scenes. Nothing is saved on the server.
const WATCH_SEED_KEY = "hitsch-fan-quest.watch-seed";
// Neutral fans play for HC Davos by default.
const DEFAULT_TEAM = "HC Davos";

export type Fan = {
  fan_id: number;
  nickname: string;
  team: string;
  level: "beginner" | "expert";
  registered: boolean;
  // Accounts verify their email with a code before they may answer.
  email_verified: boolean;
  // False only for a Google account that still has to pick its team (once, in the profile).
  team_chosen?: boolean;
};
export type TeamStanding = { team: string; participants: number; avg_points: number };

export function guestToken(): string {
  return localStorage.getItem(TOKEN_KEY) ?? "";
}

/** The onboarding profile as the backend expects it. */
export function profileFromStorage(): Pick<Fan, "nickname" | "team" | "level"> {
  const saved = readFanProfile();
  return { nickname: saved.nickname, team: saved.team ? getFanTheme(saved.team).name : DEFAULT_TEAM, level: saved.level };
}

/** Fired on window after an answer or prediction was saved, so every points display reloads. */
export const POINTS_CHANGED = "hitsch-fan-quest:points-changed";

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
  if (init?.method && init.method !== "GET" && /\/(answers|predictions)\b/.test(path)) window.dispatchEvent(new Event(POINTS_CHANGED));
  return payload as T;
}

/** Game-specific, player-friendly text per status code instead of the raw API message. */
export function errorText(cause: unknown, fallback: string, byStatus: Record<number, string> = {}): string {
  const status = (cause as { status?: number } | null)?.status;
  return (status != null && byStatus[status]) || fallback;
}

/** Lets the visitor watch the challenges without an account or any row on the server. */
export function startWatching(): void {
  // Not crypto.randomUUID: that only exists on https, and phones test the app over the LAN.
  if (!localStorage.getItem(WATCH_SEED_KEY)) {
    localStorage.setItem(WATCH_SEED_KEY, Math.random().toString(36).slice(2) + Date.now().toString(36));
  }
}

/** A visitor who only watches, shaped like a guest so the challenge pages need no extra case. */
function watchingFan(): Fan | null {
  if (!localStorage.getItem(WATCH_SEED_KEY)) return null;
  return { fan_id: 0, ...profileFromStorage(), registered: false, email_verified: false };
}

/** Query for rounds and question clips; visitors without a fan row bring their level and seed. */
export function watchParams(): string {
  const query = new URLSearchParams({ level: profileFromStorage().level, seed: localStorage.getItem(WATCH_SEED_KEY) ?? "" });
  return query.toString();
}

/** The signed-in fan or guest, a watching visitor, or null when the visitor has not chosen yet. */
export async function fetchFan(): Promise<Fan | null> {
  try {
    const fan = await request<Fan>("/api/v1/auth/me");
    // A session this browser did not know about yet (first visit after login): load its points.
    const newlySignedIn = fan.registered && !isSignedIn();
    if (fan.registered) localStorage.setItem(REGISTERED_KEY, "true");
    else localStorage.removeItem(REGISTERED_KEY);
    // An account's profile lives on the server; it replaces whatever this browser kept,
    // such as an older guest profile, so a signed-in fan never shows up as "Guest fan".
    if (fan.registered) rememberProfile(fan);
    if (newlySignedIn) window.dispatchEvent(new Event(POINTS_CHANGED));
    return fan;
  } catch (cause) {
    // The session expired or the account is gone, so the flag and the account's profile are stale.
    if ((cause as { status?: number }).status === 401 && isSignedIn()) {
      for (const key of PROFILE_KEYS) localStorage.removeItem(key);
      localStorage.removeItem(REGISTERED_KEY);
    }
    return watchingFan();
  }
}

/** Creates the account in one step; an older guest token is upgraded so its points carry over. */
export async function register(email: string, password: string, nickname?: string): Promise<void> {
  const fan = await fetchFan();
  if (fan?.registered) throw new Error("You are already signed in.");
  // The guest may have been created before onboarding, so the account takes the current profile.
  // Without onboarding the form asks for the nickname, which fans can then log in with.
  const profile = readFanProfile().hasProfile ? profileFromStorage() : nickname ? { nickname } : {};
  await request("/api/v1/auth/register", { method: "POST", body: JSON.stringify({ email, password, ...profile }) });
  // The guest token is retired by the backend; the session cookie takes over.
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(WATCH_SEED_KEY);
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

/** After a sign-in that happened outside the app (Google): guest leftovers go, the account's profile stays. */
export async function finishExternalSignIn(): Promise<Fan | null> {
  const fan = await fetchFan();
  if (fan?.registered) {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(WATCH_SEED_KEY);
  }
  return fan;
}

/** Logs in and returns the account, so the caller can ask for the email code if still needed. */
export async function login(email: string, password: string): Promise<Fan | null> {
  await request("/api/v1/auth/login", { method: "POST", body: JSON.stringify({ email, password }) });
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(WATCH_SEED_KEY);
  localStorage.setItem(REGISTERED_KEY, "true");
  const fan = await fetchFan();
  if (fan) rememberProfile(fan);
  return fan;
}

export async function verifyEmail(code: string): Promise<void> {
  await request("/api/v1/auth/verify-email", { method: "POST", body: JSON.stringify({ code }) });
}

export async function resendCode(): Promise<void> {
  await request("/api/v1/auth/verify-email/resend", { method: "POST" });
}

/** Whether the backend has a Google OAuth client; without one the button stays hidden. */
export async function googleEnabled(): Promise<boolean> {
  return request<{ enabled: boolean }>("/api/v1/auth/google/enabled").then((reply) => reply.enabled, () => false);
}

/** A full-page navigation to Google; the onboarding profile names a newly created account. */
export function googleSignInUrl(next: string): string {
  const query = new URLSearchParams({ next });
  if (readFanProfile().hasProfile) {
    const { nickname, team, level } = profileFromStorage();
    query.set("nickname", nickname);
    query.set("team", team);
    query.set("level", level);
  }
  return `/api/v1/auth/google/start?${query}`;
}

/** Whether this browser logged in to an account; the session cookie itself is httpOnly. */
export function isSignedIn(): boolean {
  return localStorage.getItem(REGISTERED_KEY) === "true";
}

export async function logout(): Promise<void> {
  // An account's profile goes with it, so the next person on this device starts fresh.
  if (isSignedIn()) for (const key of PROFILE_KEYS) localStorage.removeItem(key);
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(WATCH_SEED_KEY);
  localStorage.removeItem(REGISTERED_KEY);
  await request("/api/v1/auth/logout", { method: "POST" }).catch(() => undefined);
}

/** Save account identity first, then mirror it for the shared page personalization. */
export async function updateFanProfile(nickname: string, team: string): Promise<Fan> {
  const fan = await request<Fan>("/api/v1/auth/me", {
    method: "PATCH", body: JSON.stringify({ nickname, team }),
  });
  rememberProfile(fan);
  return fan;
}


/** Change only the explanation level; team and nickname remain server-owned. */
export async function updateKnowledgeLevel(level: Fan["level"]): Promise<Fan> {
  const fan = await request<Fan>("/api/v1/auth/me/level", {
    method: "PATCH", body: JSON.stringify({ level }),
  });
  rememberProfile(fan);
  return fan;
}
