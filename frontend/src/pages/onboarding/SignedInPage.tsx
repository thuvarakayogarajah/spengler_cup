import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router";
import { finishExternalSignIn } from "../../lib/fanApi";

/**
 * Landing page after the confirmation link in the sign-up email or "Continue with Google";
 * Supabase sends the fan back here with its session in the URL.
 *
 * The other pages read the fan's profile from this browser when they open. Loading the account
 * first means the next page already shows the fan's nickname and team, not "Guest fan".
 */
export default function SignedInPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [error, setError] = useState("");
  // Strict mode runs effects twice; the session must only be swapped once.
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    const next = searchParams.get("next") ?? "";
    // Only paths on this site, like the login page.
    const target = next.startsWith("/") && !next.startsWith("//") ? next : "/home";
    void finishExternalSignIn(target).then(
      (destination) => navigate(destination, { replace: true }),
      (cause) => setError(cause instanceof Error ? cause.message : "Signing in didn't work. Please try again."),
    );
  }, [navigate, searchParams]);

  return <main className="grain grid min-h-svh place-items-center bg-ink px-4 text-paper">
    {error
      ? <div className="max-w-sm text-center">
        <p role="alert" className="mb-4 text-base font-medium">{error}</p>
        <Link to="/register?mode=login" className="inline-flex min-h-11 items-center rounded-full bg-volt px-6 font-extrabold text-ink hover:bg-volt-2">
          Back to log in
        </Link>
      </div>
      : <p role="status" className="font-sans font-semibold text-sm tracking-[0.08em] text-paper/70">Signing you in…</p>}
  </main>;
}
