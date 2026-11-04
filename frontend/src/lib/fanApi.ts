import { getFanTheme, readFanProfile } from "./fanProfile";

// Fan API shared by the challenges and registration. Guests are identified by an X-Fan-Token kept
// in localStorage; fans with an account by the httpOnly session cookie the backend sets on login.

export const TOKEN_KEY = "hitsch-fan-quest.api-token";
// Read by the onboarding steps to mark registration as done.
const REGISTERED_KEY = "hitsch-fan-quest.registered";

export type Fan = { fan_id: number; nickname: string; team: string; level: "beginner" | "expert"; registered: boolean };

export function guestToken(): string {
  return localStorage.getItem(TOKEN_KEY) ?? "";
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

/** The signed-in fan or guest, or null when neither is known to the backend. */
export async function fetchFan(): Promise<Fan | null> {
  try {
    return await request<Fan>("/api/v1/auth/me");
  } catch {
    return null;
  }
}

/** Creates an anonymous guest from the onboarding profile and keeps its token. */
export async function startGuest(): Promise<void> {
  const saved = readFanProfile();
  const fan = await request<{ token: string }>("/api/v1/fans", {
    method: "POST",
    body: JSON.stringify({
      nickname: saved.nickname,
      team: saved.team ? getFanTheme(saved.team).name : "Neutral",
      level: saved.level,
    }),
  });
  localStorage.setItem(TOKEN_KEY, fan.token);
}

/** Turns the current guest (created first if needed) into an account; its points carry over. */
export async function register(email: string, password: string): Promise<void> {
  const fan = await fetchFan();
  if (fan?.registered) throw new Error("You are already signed in.");
  if (!fan) await startGuest();
  await request("/api/v1/auth/register", { method: "POST", body: JSON.stringify({ email, password }) });
  // The guest token is retired by the backend; the session cookie takes over.
  localStorage.removeItem(TOKEN_KEY);
  localStorage.setItem(REGISTERED_KEY, "true");
}

export async function login(email: string, password: string): Promise<void> {
  await request("/api/v1/auth/login", { method: "POST", body: JSON.stringify({ email, password }) });
  localStorage.removeItem(TOKEN_KEY);
  localStorage.setItem(REGISTERED_KEY, "true");
}

export async function logout(): Promise<void> {
  localStorage.removeItem(TOKEN_KEY);
  await request("/api/v1/auth/logout", { method: "POST" }).catch(() => undefined);
}
