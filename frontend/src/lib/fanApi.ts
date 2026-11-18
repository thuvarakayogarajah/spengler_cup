import type { AuthError } from "@supabase/supabase-js";
import { getFanTheme, readFanProfile, TEAM_IDS, TEAM_THEMES } from "./fanProfile";
import { requireSupabase, supabaseGoogleEnabled } from "./supabase";

// Fan API shared by the challenges and registration. Guests are identified by an X-Fan-Token kept
// in localStorage; fans with an account by the httpOnly session cookie the backend sets once a
// Supabase sign-in (email or Google) has been swapped for it.

export const TOKEN_KEY = "hitsch-fan-quest.api-token";
// Read by the onboarding steps to mark registration as done.
const REGISTERED_KEY = "hitsch-fan-quest.registered";
const PROFILE_KEYS = ["hitsch-fan-quest.nickname", "hitsch-fan-quest.team", "hitsch-fan-quest.level"];
// Set once a visitor chose "Just watch"; also shuffles their scenes. Nothing is saved on the server.
const WATCH_SEED_KEY = "hitsch-fan-quest.watch-seed";
// The address a sign-up waits on, so the "check your inbox" page can resend the link.
const PENDING_EMAIL_KEY = "hitsch-fan-quest.pending-email";
// Neutral fans play for HC Davos by default.
const DEFAULT_TEAM = "HC Davos";

export type Fan = {
  fan_id: number;
  nickname: string;
  team: string;
  level: "beginner" | "expert";
  registered: boolean;
  // Accounts confirm their email before they may answer; Supabase only signs in confirmed ones.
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

/** Where Supabase sends the fan back after the confirmation link or Google. */
function signedInUrl(next: string): string {
  return `${window.location.origin}/signed-in?${new URLSearchParams({ next })}`;
}

/** Supabase's messages are technical; fans get the few cases they can act on. */
function authErrorText(error: AuthError): string {
  if (error.code === "invalid_credentials") return "Wrong email or password.";
  if (error.code === "email_not_confirmed") return "Please confirm your email first. Check your inbox for the link.";
  if (error.code === "user_already_exists") return "This email address is already registered. Please log in.";
  if (error.code === "weak_password") return "Please choose a stronger password.";
  if (error.status === 429) return "Too many attempts. Please wait a minute and try again.";
  return "That didn't work. Please try again.";
}

export function pendingEmail(): string {
  try { return sessionStorage.getItem(PENDING_EMAIL_KEY) ?? ""; } catch { return ""; }
}

function rememberPendingEmail(email: string): void {
  try { sessionStorage.setItem(PENDING_EMAIL_KEY, email); } catch { /* only a convenience */ }
}

/**
 * Starts the account in Supabase. Usually the fan must click the link in the email first
 * (returns "confirm"); a project without email confirmation signs in straight away.
 */
export async function register(email: string, password: string, next: string, nickname?: string): Promise<"confirm" | "signed-in"> {
  const fan = await fetchFan();
  if (fan?.registered) throw new Error("You are already signed in.");
  // The guest may have been created before onboarding, so the account takes the current profile.
  // Without onboarding the form asks for the nickname.
  const profile: Partial<Pick<Fan, "nickname" | "team" | "level">> = readFanProfile().hasProfile ? profileFromStorage() : nickname ? { nickname } : {};
  if (profile.nickname) {
    const { available } = await request<{ available: boolean }>(`/api/v1/auth/nickname-available?${new URLSearchParams({ nickname: profile.nickname })}`);
    if (!available) throw new Error("This nickname is already taken. Please choose another one.");
  }
  const supabase = await requireSupabase();
  // The profile rides along in the user metadata, so a link opened on another device still knows it.
  const { data, error } = await supabase.auth.signUp({ email, password, options: { emailRedirectTo: signedInUrl(next), data: profile } });
  if (error) throw new Error(authErrorText(error));
  if (data.session) {
    await exchangeSession(data.session.access_token);
    return "signed-in";
  }
  rememberPendingEmail(email);
  return "confirm";
}

/** Sends the confirmation link again; Supabase allows one per minute and address. */
export async function resendConfirmation(email: string, next: string): Promise<void> {
  const supabase = await requireSupabase();
  const { error } = await supabase.auth.resend({ type: "signup", email, options: { emailRedirectTo: signedInUrl(next) } });
  if (error) throw new Error(authErrorText(error));
  rememberPendingEmail(email);
}

/**
 * Swaps a Supabase access token for the backend's session cookie. A guest token of this browser
 * goes along, so the guest's points carry over. Returns whether the account still needs a team.
 */
async function exchangeSession(accessToken: string): Promise<{ team_chosen: boolean }> {
  const profile = readFanProfile().hasProfile ? profileFromStorage() : {};
  const reply = await request<{ team_chosen: boolean }>("/api/v1/auth/session", {
    method: "POST", body: JSON.stringify({ access_token: accessToken, ...profile }),
  });
  // From here on the cookie is the only session; Supabase's copy in this browser goes.
  const supabase = await requireSupabase();
  await supabase.auth.signOut({ scope: "local" }).catch(() => undefined);
  // The guest token is retired by the backend; the session cookie takes over.
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(WATCH_SEED_KEY);
  localStorage.setItem(REGISTERED_KEY, "true");
  try { sessionStorage.removeItem(PENDING_EMAIL_KEY); } catch { /* only a convenience */ }
  return reply;
}

/** The pages read the fan profile from localStorage, so a login on a new device copies it there. */
function rememberProfile(fan: Fan): void {
  const team = TEAM_IDS.find((id) => TEAM_THEMES[id].name === fan.team);
  const [nicknameKey, teamKey, levelKey] = PROFILE_KEYS;
  localStorage.setItem(nicknameKey, fan.nickname);
  if (team) localStorage.setItem(teamKey, team);
  localStorage.setItem(levelKey, fan.level);
}

/**
 * On /signed-in, after the confirmation link or Google: reads the Supabase session from the URL
 * and swaps it for the backend cookie. Returns where to go next, or throws a message for the fan.
 */
export async function finishExternalSignIn(next: string): Promise<string> {
  // Supabase reports an expired or used link in the URL fragment.
  const fragment = new URLSearchParams(window.location.hash.slice(1));
  if (fragment.get("error_code") === "otp_expired") throw new Error("This link has expired or was already used. Please request a new one.");
  if (fragment.get("error")) throw new Error("Signing in didn't work. Please try again.");
  const supabase = await requireSupabase();
  const { data } = await supabase.auth.getSession();
  if (!data.session) {
    // Opened again after the swap: the cookie session may already exist.
    const fan = await fetchFan();
    if (fan?.registered) return next;
    throw new Error("Signing in didn't work. Please try again.");
  }
  const { team_chosen } = await exchangeSession(data.session.access_token);
  const fan = await fetchFan();
  if (!fan?.registered) throw new Error("Signing in didn't work. Please try again.");
  // An account created without a team picks nickname and team once before playing.
  return team_chosen ? next : "/welcome";
}

/** Logs in with email and password and returns the account. */
export async function login(email: string, password: string): Promise<Fan | null> {
  const supabase = await requireSupabase();
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) throw new Error(authErrorText(error));
  await exchangeSession(data.session.access_token);
  const fan = await fetchFan();
  if (fan) rememberProfile(fan);
  return fan;
}

/** Whether Google is switched on in Supabase; without it the button stays disabled. */
export function googleEnabled(): Promise<boolean> {
  return supabaseGoogleEnabled();
}

/** A full-page navigation to Google; the account is set up on /signed-in afterwards. */
export async function startGoogleSignIn(next: string): Promise<void> {
  const supabase = await requireSupabase();
  const { error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: { redirectTo: signedInUrl(next), queryParams: { prompt: "select_account" } },
  });
  if (error) throw new Error(authErrorText(error));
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
