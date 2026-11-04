import OnboardingCard from "../../components/OnboardingCard";
import OnboardingProgress from "../../components/OnboardingProgress";
import TopBar from "../../components/TopBar";
import { useState, type FormEvent } from "react";
import { useNavigate, useSearchParams } from "react-router";
import { fetchFan, login, register, startGuest } from "../../lib/fanApi";

// Matches MIN_PASSWORD_LENGTH in backend/app/auth.py.
const MIN_PASSWORD_LENGTH = 10;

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
  // Opened from Home or a challenge rather than as the last onboarding step.
  const outsideOnboarding = initialMode === "login" || Boolean(nextParam);
  const fallbackNext = outsideOnboarding ? "/home" : "/onboarding/confirm";
  const safeNext = nextParam.startsWith("/") && !nextParam.startsWith("//") ? nextParam : "";
  const next = safeNext || fallbackNext;

  const [mode, setMode] = useState<"register" | "login">(initialMode);
  const [busy, setBusy] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [acceptedTerms, setAcceptedTerms] = useState(false);

  const [error, setError] = useState("");
  const [legalNotice, setLegalNotice] = useState("");

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");

    const validEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    if (!validEmail.test(email.trim())) {
      setError("Please enter a valid email address.");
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
      if (mode === "register") await register(email.trim(), password);
      else await login(email.trim(), password);
      // A login skips the rest of onboarding, even when switched to from the sign-up step.
      navigate(mode === "login" ? safeNext || "/home" : next);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Something went wrong. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  /** Carries on without an account: guests can watch the challenges but not score. */
  async function handleJustWatch() {
    setError("");
    setBusy(true);
    try {
      if (!(await fetchFan())) await startGuest();
      navigate(next);
    } catch {
      setError("Could not connect. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  function handleSkip() {
    localStorage.setItem("hitsch-fan-quest.registration-choice", "skipped");
    navigate("/onboarding/confirm");
  }

  return (
    <main className="grain min-h-svh bg-ink text-paper">

      <div className="flex min-h-svh flex-col">

        {/* Shared top bar */}
        <TopBar />

        {/* Centered registration card */}
        <OnboardingCard>

            {!outsideOnboarding && <OnboardingProgress activeStep={4} />}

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

              <form onSubmit={handleSubmit} noValidate>

                {/* Email field */}
                <div className="mb-3">

                  <label
                    htmlFor="registration-email"
                    className="mb-2 block text-sm font-bold"
                  >
                    Email address
                  </label>

                  <div className="flex min-h-11 items-center gap-3 rounded-md border-2 border-ink/10 bg-white px-4 transition-colors focus-within:border-ice">

                    <span className="shrink-0 text-ink/60">
                      <MailIcon />
                    </span>

                    <input
                      id="registration-email"
                      type="email"
                      value={email}
                      onChange={(event) => {
                        setEmail(event.target.value);
                        setError("");
                      }}
                      placeholder="Email address"
                      autoComplete="email"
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

                    {" "}and{" "}

                    <button
                      type="button"
                      onClick={() =>
                        setLegalNotice(
                          "Privacy Policy is not yet available in this frontend demo."
                        )
                      }
                      className="font-semibold text-blue underline underline-offset-2 hover:text-blue"
                    >
                      Privacy Policy
                    </button>

                    {" "}placeholders for this demo.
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

            <div className="onboarding-navigation flex items-center justify-between gap-4">
              <button
                type="button"
                onClick={() => outsideOnboarding ? navigate(-1) : navigate("/onboarding/level")}
                className="flex min-h-11 items-center gap-2 rounded-md px-3 font-semibold hover:bg-paper"
              >
                <span aria-hidden="true">←</span>
                Back
              </button>
              {outsideOnboarding ? <button
                type="button"
                onClick={() => void handleJustWatch()}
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
