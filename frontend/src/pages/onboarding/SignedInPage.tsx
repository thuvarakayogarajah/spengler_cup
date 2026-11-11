import { useEffect } from "react";
import { useNavigate, useSearchParams } from "react-router";
import { finishExternalSignIn } from "../../lib/fanApi";

/**
 * Landing page after "Sign in with Google" (the backend redirects here).
 *
 * The other pages read the fan's profile from this browser when they open. Loading the account
 * first means the next page already shows the fan's nickname and team, not "Guest fan".
 */
export default function SignedInPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  useEffect(() => {
    const next = searchParams.get("next") ?? "";
    // Only paths on this site, like the login page.
    const target = next.startsWith("/") && !next.startsWith("//") ? next : "/home";
    let active = true;
    void finishExternalSignIn().then((fan) => {
      if (!active) return;
      navigate(fan?.registered ? target : "/register?mode=login&google=failed", { replace: true });
    });
    return () => { active = false; };
  }, [navigate, searchParams]);

  return <main className="grain grid min-h-svh place-items-center bg-ink text-paper">
    <p role="status" className="font-mono text-sm tracking-[0.08em] uppercase text-paper/70">Signing you in…</p>
  </main>;
}
