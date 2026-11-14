import OnboardingCard from "../../components/OnboardingCard";
import OnboardingProgress from "../../components/OnboardingProgress";
import TopBar from "../../components/TopBar";
import { useEffect, useState, type FormEvent } from "react";
import { Navigate, useNavigate, useSearchParams } from "react-router";
import { googleEnabled, googleSignInUrl, login, logout, register, startWatching } from "../../lib/fanApi";
import { readFanProfile } from "../../lib/fanProfile";
import { useSignedIn } from "../../lib/useSignedIn";
import RinkBackdrop from "../../components/RinkBackdrop";
import { onboardingDestination, onboardingPath } from "../../lib/onboardingNavigation";

// Matches MIN_PASSWORD_LENGTH in backend/app/auth.py.
const MIN_PASSWORD_LENGTH = 10;

// Google's multicolour "G", as its sign-in branding guidelines require.
function GoogleIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 48 48" aria-hidden="true">
      <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
      <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
      <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
    </svg>
  );
}

function MailIcon() {
  return (
    <svg
      width="22"
      height="22"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <rect x="3" y="5" width="18" height="14" rx="2" />
      <path d="m3 7 9 7 9-7" />
    </svg>
  );
}

function LockIcon() {
  return (
    <svg
      width="22"
      height="22"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <rect x="5" y="10" width="14" height="11" rx="2" />
      <path d="M8 10V7a4 4 0 0 1 8 0v3" />
    </svg>
  );
}

function EyeIcon({ visible }: { visible: boolean }) {
  return (
    <svg
      width="22"
      height="22"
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

function CheckIcon() {
  return (
    <svg
      width="22"
      height="22"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="m5 12 4 4L19 6" />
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
  // Fans who skipped onboarding pick a nickname here; it doubles as their login name.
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

    if (mode === "login" && !email.trim()) {
      setError("Please enter your email address or nickname.");
      return;
    }

    if (mode === "register" && !validEmail.test(email.trim())) {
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
      const verifyFirst = `/verify-email?next=${encodeURIComponent(target)}`;
      if (mode === "register") {
        await register(email.trim(), password, needsNickname ? nickname.trim() : undefined);
        navigate(verifyFirst);
      } else {
        const fan = await login(email.trim(), password);
        navigate(fan && !fan.email_verified ? verifyFirst : target);
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Something went wrong. Please try again.");
    } finally {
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

  return (
    <main className="grain min-h-svh bg-ink text-paper">
      <RinkBackdrop />

      <div className="flex min-h-svh flex-col">

        {/* Shared top bar */}
        <TopBar />

        {/* Centered registration card */}
        <OnboardingCard>

            {!outsideOnboarding && <OnboardingProgress activeStep={4} />}

            {signedIn ? <>
              <div className="registration-heading mb-3 text-center">
                <h1 className="display text-3xl sm:text-4xl">You're logged in</h1>
                <p className="mx-auto mt-1 max-w-sm text-sm leading-snug text-ink/60">
                  As {readFanProfile().nickname}. To use another account, log out first.
                </p>
              </div>
              <div className="flex flex-col gap-3">
                <button
                  type="button"
                  onClick={() => navigate(next)}
                  className="flex min-h-11 w-full items-center justify-center gap-3 rounded-md bg-volt px-6 py-2.5 text-base font-extrabold text-ink transition-colors duration-200 hover:bg-volt-2 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-volt"
                >
                  Continue <span aria-hidden="true" className="text-xl">→</span>
                </button>
                <button
                  type="button"
                  onClick={() => void handleLogOut()}
                  disabled={busy}
                  className="min-h-11 w-full rounded-md border-2 border-ink/10 bg-white px-6 font-bold text-ink transition-colors hover:border-ink/25 disabled:opacity-60"
                >
                  {busy ? "Logging out …" : "Log out"}
                </button>
              </div>
            </> : <>
            {/* Heading */}
            <div className="registration-heading mb-3 text-center">
              <h1 className="display text-3xl sm:text-4xl">
                {mode === "register" ? "Create your account" : "Welcome back"}
              </h1>

              <p className="mx-auto mt-1 max-w-sm text-sm leading-snug text-ink/60">
                {mode === "register"
                  ? "Register now or skip this step and sign up later."
                  : "Log in to keep playing and collecting points."}
              </p>

              <button
                type="button"
                onClick={() => { setMode(mode === "register" ? "login" : "register"); setError(""); }}
                className="mt-2 text-sm font-semibold text-blue underline underline-offset-2"
              >
                {mode === "register" ? "Already have an account? Log in" : "New here? Create an account"}
              </button>
            </div>

              <>
                {googleReady
                  ? <a
                    href={googleSignInUrl(next)}
                    className="google-button flex min-h-11 w-full items-center justify-center gap-3 rounded-full border-2 border-ink/10 bg-white px-6 py-2.5 text-base font-bold text-ink transition-colors hover:border-ink/25"
                  >
                    <GoogleIcon />
                    Continue with Google
                  </a>
                  : <button
                    type="button"
                    disabled
                    className="google-button flex min-h-11 w-full items-center justify-center gap-3 rounded-full border-2 border-ink/10 bg-white px-6 py-2.5 text-base font-bold text-ink transition-colors hover:border-ink/25"
                  >
                    <GoogleIcon />
                    {googleReady === null ? "Checking Google sign-in…" : "Google sign-in unavailable"}
                  </button>}
                {googleReady === false && <p role="status" className="mt-3 rounded-md bg-paper p-3 text-sm text-ink/60">Google sign-in is unavailable in this environment. Please use your email.</p>}
                <p className="my-3 flex items-center gap-3 text-xs font-semibold uppercase tracking-wide text-ink/45" aria-hidden="true">
                  <span className="h-px flex-1 bg-ink/10" />or<span className="h-px flex-1 bg-ink/10" />
                </p>
              </>

              <form onSubmit={handleSubmit} noValidate>

                {mode === "register" && needsNickname && <div className="mb-3">
                  <label htmlFor="registration-nickname" className="mb-2 block text-sm font-bold">
                    Nickname
                  </label>
                  <div className="flex min-h-11 items-center gap-3 rounded-md border-2 border-ink/10 bg-white px-4 transition-colors focus-within:border-ice">
                    <input
                      id="registration-nickname"
                      type="text"
                      value={nickname}
                      onChange={(event) => {
                        setNickname(event.target.value);
                        setError("");
                      }}
                      placeholder="How other fans see you"
                      autoComplete="nickname"
                      maxLength={40}
                      required
                      className="min-w-0 flex-1 bg-transparent py-2.5 text-base text-ink outline-none placeholder:text-paper/75"
                    />
                  </div>
                  <p className="mt-1 text-xs text-ink/60">You can log in with it too.</p>
                </div>}

                {/* Email field */}
                <div className="mb-3">

                  <label
                    htmlFor="registration-email"
                    className="mb-2 block text-sm font-bold"
                  >
                    {mode === "login" ? "Email or nickname" : "Email address"}
                  </label>

                  <div className="flex min-h-11 items-center gap-3 rounded-md border-2 border-ink/10 bg-white px-4 transition-colors focus-within:border-ice">

                    <span className="shrink-0 text-ink/60">
                      <MailIcon />
                    </span>

                    <input
                      id="registration-email"
                      type={mode === "login" ? "text" : "email"}
                      value={email}
                      onChange={(event) => {
                        setEmail(event.target.value);
                        setError("");
                      }}
                      placeholder={mode === "login" ? "Email or nickname" : "Email address"}
                      autoComplete={mode === "login" ? "username" : "email"}
                      required
                      className="min-w-0 flex-1 bg-transparent py-2.5 text-base text-ink outline-none placeholder:text-paper/75"
                    />
                  </div>
                </div>

                {/* Password field */}
                <div className="mb-3">

                  <label
                    htmlFor="registration-password"
                    className="mb-2 block text-sm font-bold"
                  >
                    Password
                  </label>

                  <div className="flex min-h-11 items-center gap-3 rounded-md border-2 border-ink/10 bg-white px-4 transition-colors focus-within:border-ice">

                    <span className="shrink-0 text-ink/60">
                      <LockIcon />
                    </span>

                    <input
                      id="registration-password"
                      type={showPassword ? "text" : "password"}
                      value={password}
                      onChange={(event) => {
                        setPassword(event.target.value);
                        setError("");
                      }}
                      placeholder="Password"
                      minLength={mode === "register" ? MIN_PASSWORD_LENGTH : undefined}
                      autoComplete={mode === "register" ? "new-password" : "current-password"}
                      required
                      className="min-w-0 flex-1 bg-transparent py-2.5 text-base text-ink outline-none placeholder:text-paper/75"
                    />

                    {/* Password visibility toggle */}
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      aria-label={
                        showPassword
                          ? "Hide password"
                          : "Show password"
                      }
                      className="shrink-0 rounded-md p-1 text-ink/60 hover:text-blue"
                    >
                      <EyeIcon visible={showPassword} />
                    </button>
                  </div>

                  {mode === "register" && (
                    <p className="mt-2 text-xs text-ink/60">
                      At least {MIN_PASSWORD_LENGTH} characters.
                    </p>
                  )}
                </div>

                {/* Terms checkbox */}
                {mode === "register" && <div className="mb-3 flex items-start gap-3">

                  <input
                    id="registration-terms"
                    type="checkbox"
                    checked={acceptedTerms}
                    onChange={(event) => {
                      setAcceptedTerms(event.target.checked);
                      setError("");
                    }}
                    className="mt-1 h-5 w-5 shrink-0 accent-blue"
                  />

                  <label
                    htmlFor="registration-terms"
                    className="text-sm leading-snug text-ink/60"
                  >
                    I acknowledge the{" "}

                    <button
                      type="button"
                      onClick={() =>
                        setLegalNotice(
                          "Terms of Use are not yet available in this frontend demo."
                        )
                      }
                      className="font-semibold text-blue underline underline-offset-2 hover:text-blue"
                    >
                      Terms of Use
                    </button>

                    {" "}(placeholder for this demo) and the{" "}

                    {/* New tab, so the half-filled registration form stays as it is. */}
                    <a
                      href="/privacy"
                      target="_blank"
                      rel="noopener"
                      className="font-semibold text-blue underline underline-offset-2 hover:text-blue"
                    >
                      Privacy Notice
                    </a>
                    .
                  </label>
                </div>}

                {/* Legal placeholder notice */}
                {legalNotice && (
                  <p
                    role="status"
                    className="mb-3 rounded-md bg-paper p-3 text-sm text-ink/60"
                  >
                    {legalNotice}
                  </p>
                )}

                {/* Validation error */}
                {error && (
                  <p
                    role="alert"
                    className="mb-3 rounded-md border border-red-200 bg-red-50 p-3 text-sm font-medium text-red-700"
                  >
                    {error}
                  </p>
                )}

                {/* Main CTA */}
                <button
                  type="submit"
                  disabled={busy}
                  className="flex min-h-11 w-full items-center justify-center gap-3 rounded-md bg-volt px-6 py-2.5 text-base font-extrabold text-ink transition-colors duration-200 hover:bg-volt-2 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-volt"
                >
                  {busy ? "One moment …" : mode === "register" ? "Create account & play" : "Log in & play"}
                  <span aria-hidden="true" className="text-xl">
                    →
                  </span>
                </button>

                {/* Information box */}
                <div className="onboarding-info mt-3 flex items-start gap-4 rounded-md bg-paper p-3">

                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-paper text-blue">
                    <CheckIcon />
                  </div>

                  <div>
                    <p className="text-sm font-bold text-ink/60">
                      Why create an account?
                    </p>

                    <p className="mt-1 text-sm leading-snug text-ink/60">
                      An account lets you answer challenges,
                      collect points and contribute to your
                      team. Without one you can only watch.
                    </p>
                  </div>

                </div>
              </form>
            </>}

            <div className="onboarding-navigation flex items-center justify-between gap-4">
              <button
                type="button"
                onClick={() => outsideOnboarding ? navigate(-1) : navigate(onboardingPath("/onboarding/level", nextParam))}
                className="flex min-h-11 items-center gap-2 rounded-md px-3 font-semibold hover:bg-paper"
              >
                <span aria-hidden="true">←</span>
                Back
              </button>
              {signedIn ? null : outsideOnboarding ? <button
                type="button"
                onClick={handleJustWatch}
                disabled={busy}
                className="min-h-11 rounded-md px-3 font-semibold text-blue hover:bg-paper disabled:opacity-60"
              >
                Just watch <span aria-hidden="true">→</span>
              </button> : <button
                type="button"
                onClick={handleSkip}
                className="min-h-11 rounded-md px-3 font-semibold text-blue hover:bg-paper"
              >
                Skip for now <span aria-hidden="true">→</span>
              </button>}
            </div>
        </OnboardingCard>
      </div>
    </main>
  );
}
