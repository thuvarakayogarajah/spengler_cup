import type { SupabaseClient } from "@supabase/supabase-js";

// Supabase only handles sign-up, login, Google and the confirmation email. Right after a sign-in
// its session is swapped for the backend's own session cookie (see exchangeSession in fanApi).
// URL and public key come from the backend at runtime, so the build needs no Supabase settings.

type AuthConfig = { enabled: boolean; url: string | null; anon_key: string | null };

let loading: Promise<SupabaseClient | null> | null = null;

/** The shared client, or null when the backend has no Supabase project configured. */
export function supabaseClient(): Promise<SupabaseClient | null> {
  loading ??= fetch("/api/v1/auth/config")
    .then((reply) => reply.json() as Promise<AuthConfig>)
    .then(async (config) => {
      if (!config.enabled || !config.url || !config.anon_key) return null;
      // Loaded on demand, so pages without a login form do not download it.
      const { createClient } = await import("@supabase/supabase-js");
      return createClient(config.url, config.anon_key, {
        auth: {
          // Implicit flow: a confirmation link also works when opened on another device.
          flowType: "implicit",
          detectSessionInUrl: true,
          persistSession: true,
          // The Supabase session only lives until the backend cookie takes over.
          autoRefreshToken: false,
        },
      });
    })
    .catch(() => {
      loading = null;
      return null;
    });
  return loading;
}

/** The client, or an error the forms can show as it is. */
export async function requireSupabase(): Promise<SupabaseClient> {
  const client = await supabaseClient();
  if (!client) throw new Error("Login is unavailable in this environment.");
  return client;
}

/** Whether Google is switched on in the Supabase project; without it the button stays disabled. */
export async function supabaseGoogleEnabled(): Promise<boolean> {
  const config = await fetch("/api/v1/auth/config").then((reply) => reply.json() as Promise<AuthConfig>).catch(() => null);
  if (!config?.enabled || !config.url || !config.anon_key) return false;
  try {
    const reply = await fetch(`${config.url}/auth/v1/settings`, { headers: { apikey: config.anon_key } });
    const settings = await reply.json() as { external?: { google?: boolean } };
    return settings.external?.google === true;
  } catch {
    return false;
  }
}
