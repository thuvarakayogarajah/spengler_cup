import OnboardingCard from "../../components/OnboardingCard";
import OnboardingProgress from "../../components/OnboardingProgress";
import TopBar from "../../components/TopBar";
import { useEffect, useState, type FormEvent } from "react";
import { Navigate, useNavigate, useSearchParams } from "react-router";
import { googleEnabled, login, logout, register, startGoogleSignIn, startWatching } from "../../lib/fanApi";
import { readFanProfile } from "../../lib/fanProfile";
import { useSignedIn } from "../../lib/useSignedIn";
import AsciiDavos from "../../components/AsciiDavos";
import { onboardingDestination, onboardingPath } from "../../lib/onboardingNavigation";

// Keep in sync with the minimum password length in Supabase (Authentication → Providers → Email).
const MIN_PASSWORD_LENGTH = 10;

// Google's multicolour "G", as its sign-in branding guidelines require.
function GoogleIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 48 48" aria-hidden="true">
      <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
      <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
      <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
    </svg>
  );
}

function EyeIcon({ visible }: { visible: boolean }) {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12Z" />
      <circle cx="12" cy="12" r="3" />
      {!visible && <path d="M3 3 21 21" />}
    </svg>
  );
}

export default function RegistrationPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  // Only same-site paths, so the link cannot send fans elsewhere after they sign in.
  const nextParam = searchParams.get("next") ?? "";
  // "?mode=login" opens the login form directly, e.g. from the Log in button on Home.
  const initialMode = searchParams.get("mode") === "login" ? "login" : "register";
  const safeNext = onboardingDestination(nextParam);

  const [mode, setMode] = useState<"register" | "login">(initialMode);
  const outsideOnboarding = mode === "login";
  const next = outsideOnboarding ? safeNext : onboardingPath("/onboarding/confirm", nextParam);
  const [busy, setBusy] = useState(false);
  const [email, setEmail] = useState("");
  // Fans who skipped onboarding pick a nickname here.
  const [needsNickname] = useState(() => !readFanProfile().hasProfile);
  const [nickname, setNickname] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [acceptedTerms, setAcceptedTerms] = useState(false);

  const [error, setError] = useState(() =>
    searchParams.get("google") === "failed" ? "Google sign-in didn't work. Please try again or use your email." : "");
  const [googleReady, setGoogleReady] = useState<boolean | null>(null);
  // The progress bar reaches this step after logging in too; then there is nothing to fill in.
  const signedIn = useSignedIn();
  useEffect(() => {
    let active = true;
    void googleEnabled().then((enabled) => { if (active) setGoogleReady(enabled); });
    return () => { active = false; };
  }, []);
  const [legalNotice, setLegalNotice] = useState("");

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");

    const validEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    if (!validEmail.test(email.trim())) {
      setError("Please enter a valid email address.");
      return;
    }

    if (mode === "register" && needsNickname && !nickname.trim()) {
      setError("Please choose a nickname.");
      return;
    }

    if (mode === "register" && password.length < MIN_PASSWORD_LENGTH) {
      setError(`Password must contain at least ${MIN_PASSWORD_LENGTH} characters.`);
      return;
    }

    if (mode === "register" && !acceptedTerms) {
      setError("Please acknowledge the terms to continue.");
      return;
    }

    setBusy(true);
    try {
      // A login skips the rest of onboarding, even when switched to from the sign-up step.
      const target = mode === "login" ? safeNext || "/home" : next;
      if (mode === "register") {
        const outcome = await register(email.trim(), password, target, needsNickname ? nickname.trim() : undefined);
        navigate(outcome === "confirm" ? `/verify-email?next=${encodeURIComponent(target)}` : target);
      } else {
        await login(email.trim(), password);
        navigate(target);
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Something went wrong. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  /** Leaves for Google; Supabase brings the fan back to /signed-in. */
  async function handleGoogle() {
    setError("");
    setBusy(true);
    try {
      await startGoogleSignIn(next);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Google sign-in didn't work. Please try again.");
      setBusy(false);
    }
  }

  /** Switching accounts starts from a logged-out page with the forms. */
  async function handleLogOut() {
    setBusy(true);
    await logout();
    window.location.reload();
  }

  /** Carries on without an account: guests can watch the challenges but not score. */
  function handleJustWatch() {
    startWatching();
    navigate(next);
  }

  function handleSkip() {
    localStorage.setItem("hitsch-fan-quest.registration-choice", "skipped");
    navigate(onboardingPath("/onboarding/confirm", nextParam));
  }

  // Every sign-up entry uses the same setup order; returning fans can log in directly.
  if (mode === "register" && !signedIn && !readFanProfile().hasProfile) {
    return <Navigate to={onboardingPath("/onboarding/nickname", nextParam)} replace />;
  }

  const switchMode = () => { setMode(mode === "register" ? "login" : "register"); setError(""); setLegalNotice(""); };

  return (
    <main className="min-h-svh bg-ink text-paper">
      <AsciiDavos />

      <div className="relative flex min-h-svh flex-col">
        <TopBar />

        <OnboardingCard variant="auth" steps={!outsideOnboarding}>
          {!outsideOnboarding && <OnboardingProgress activeStep={4} />}

          {signedIn ? <>
            <div className="auth-head">
              <h1>You're logged in</h1>
              <p className="auth-sub">As {readFanProfile().nickname}. To use another account, log out first.</p>
            </div>
            <div className="auth-form">
              <button type="button" onClick={() => navigate(next)} className="auth-button auth-button--primary">
                Continue
              </button>
              <button type="button" onClick={() => void handleLogOut()} disabled={busy} className="auth-button">
                {busy ? "Logging out …" : "Log out"}
              </button>
            </div>
          </> : <>
            <div className="auth-head">
              <h1>{mode === "register" ? "Create your account" : "Log in to Hitsch Fan Quest"}</h1>
              <p className="auth-sub">
                {mode === "register" ? "Already have an account?" : "Don't have an account?"}{" "}
                <button type="button" onClick={switchMode} className="auth-link">
                  {mode === "register" ? "Log in" : "Sign up"}
                </button>
              </p>
            </div>

            <button
              type="button"
              onClick={() => void handleGoogle()}
              disabled={busy || !googleReady}
              className="auth-button"
            >
              <GoogleIcon />
              {googleReady === null ? "Checking Google sign-in …" : googleReady ? "Continue with Google" : "Google sign-in unavailable"}
            </button>

            <p className="auth-divider" aria-hidden="true">OR</p>

            <form onSubmit={handleSubmit} noValidate className="auth-form">
              {mode === "register" && needsNickname && <div>
                <div className="auth-label-row">
                  <label htmlFor="registration-nickname" className="auth-label">Nickname</label>
                  <span className="auth-hint">Shown in rankings</span>
                </div>
                <div className="auth-field">
                  <input
                    id="registration-nickname"
                    type="text"
                    value={nickname}
                    onChange={(event) => { setNickname(event.target.value); setError(""); }}
                    placeholder="How other fans see you"
                    autoComplete="nickname"
                    maxLength={40}
                    required
                  />
                </div>
              </div>}

              <div>
                <div className="auth-label-row">
                  <label htmlFor="registration-email" className="auth-label">Email</label>
                </div>
                <div className="auth-field">
                  <input
                    id="registration-email"
                    type="email"
                    value={email}
                    onChange={(event) => { setEmail(event.target.value); setError(""); }}
                    placeholder="you@example.com"
                    autoComplete={mode === "login" ? "username" : "email"}
                    required
                  />
                </div>
              </div>

              <div>
                <div className="auth-label-row">
                  <label htmlFor="registration-password" className="auth-label">Password</label>
                  {mode === "register" && <span className="auth-hint">Min. {MIN_PASSWORD_LENGTH} characters</span>}
                </div>
                <div className="auth-field">
                  <input
                    id="registration-password"
                    type={showPassword ? "text" : "password"}
                    value={password}
                    onChange={(event) => { setPassword(event.target.value); setError(""); }}
                    placeholder={mode === "register" ? "Create a password" : "Enter your password"}
                    minLength={mode === "register" ? MIN_PASSWORD_LENGTH : undefined}
                    autoComplete={mode === "register" ? "new-password" : "current-password"}
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    className="auth-eye"
                  >
                    <EyeIcon visible={showPassword} />
                  </button>
                </div>
              </div>

              {mode === "register" && <div className="auth-terms">
                <input
                  id="registration-terms"
                  type="checkbox"
                  checked={acceptedTerms}
                  onChange={(event) => { setAcceptedTerms(event.target.checked); setError(""); }}
                  className="auth-check"
                />
                <label htmlFor="registration-terms">
                  I acknowledge the{" "}
                  <button
                    type="button"
                    onClick={() => setLegalNotice("Terms of Use are not yet available in this frontend demo.")}
                    className="auth-link auth-link--accent"
                  >
                    Terms of Use
                  </button>
                  {" "}(placeholder for this demo) and the{" "}
                  {/* New tab, so the half-filled registration form stays as it is. */}
                  <a href="/privacy" target="_blank" rel="noopener" className="auth-link auth-link--accent">
                    Privacy Notice
                  </a>
                  .
                </label>
              </div>}

              {legalNotice && <p role="status" className="auth-message">{legalNotice}</p>}
              {error && <p role="alert" className="auth-message auth-message--error">{error}</p>}

              <button type="submit" disabled={busy} className="auth-button auth-button--primary">
                {busy ? "One moment …" : mode === "register" ? "Create account" : "Log in"}
              </button>
            </form>
          </>}

          <div className="auth-footer">
            <button
              type="button"
              onClick={() => outsideOnboarding ? navigate(-1) : navigate(onboardingPath("/onboarding/level", nextParam))}
            >
              Back
            </button>
            {signedIn ? null : outsideOnboarding
              ? <button type="button" onClick={handleJustWatch} disabled={busy}>Just watch without an account</button>
              : <button type="button" onClick={handleSkip}>Skip for now</button>}
          </div>
        </OnboardingCard>
      </div>
    </main>
  );
}
