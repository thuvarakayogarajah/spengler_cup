import OnboardingCard from "../../components/OnboardingCard";
import TopBar from "../../components/TopBar";
import { useEffect, useState, type FormEvent } from "react";
import { useLocation, useNavigate, useSearchParams } from "react-router";
import { errorText, fetchFan, resendCode, verifyEmail } from "../../lib/fanApi";
import { LOGIN_PATH } from "../../lib/fanProfileNavigation";
import RinkBackdrop from "../../components/RinkBackdrop";

const CODE_LENGTH = 6;

/** The 6-digit code from the sign-up email; until it is entered the account can only watch. */
export default function VerifyEmailPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  // Only same-site paths, so the link cannot send fans elsewhere afterwards.
  const nextParam = searchParams.get("next") ?? "";
  const next = nextParam.startsWith("/") && !nextParam.startsWith("//") ? nextParam : "/home";

  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  // Already verified (or not logged in at all): nothing to do here.
  useEffect(() => {
    let active = true;
    void fetchFan().then((fan) => {
      if (!active) return;
      if (!fan?.registered) navigate(LOGIN_PATH, { replace: true });
      else if (fan.email_verified) navigate(next, { replace: true });
    });
    return () => { active = false; };
  }, [navigate, next]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setNotice("");
    if (code.length !== CODE_LENGTH) {
      setError(`Please enter all ${CODE_LENGTH} digits.`);
      return;
    }
    setBusy(true);
    try {
      await verifyEmail(code);
      navigate(next);
    } catch (cause) {
      setError(errorText(cause, "That didn't work. Please try again.", {
        400: "This code is wrong or has expired. Check the email or request a new one.",
        429: "Too many wrong codes. Please request a new one.",
      }));
    } finally {
      setBusy(false);
    }
  }

  async function handleResend() {
    setError("");
    setNotice("");
    try {
      await resendCode();
      setCode("");
      setNotice("A new code is on its way. Only the newest code works.");
    } catch (cause) {
      setError(errorText(cause, "We couldn't send a new code. Please try again in a moment.", {
        429: "Please wait a minute before requesting a new code.",
      }));
    }
  }

  return (
    <main className="grain min-h-svh bg-ink text-paper">
      <RinkBackdrop />
      <div className="flex min-h-svh flex-col">
        <TopBar />
        <OnboardingCard>
          <div className="registration-heading mb-3 text-center">
            <h1 className="display text-3xl sm:text-4xl">Check your email</h1>
            <p className="mx-auto mt-1 max-w-sm text-sm leading-snug text-ink/60">
              We sent you a {CODE_LENGTH}-digit code. Enter it to start playing and scoring for your team.
            </p>
          </div>

          <form onSubmit={handleSubmit} noValidate>
            <label htmlFor="verify-code" className="mb-2 block text-sm font-bold">
              Verification code
            </label>
            <input
              id="verify-code"
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              pattern="[0-9]*"
              value={code}
              onChange={(event) => {
                setCode(event.target.value.replace(/\D/g, "").slice(0, CODE_LENGTH));
                setError("");
              }}
              placeholder="000000"
              autoFocus
              className="mb-3 min-h-14 w-full rounded-md border-2 border-ink/10 bg-white px-4 text-center font-mono text-2xl tracking-[0.5em] text-ink outline-none transition-colors placeholder:text-ink/25 focus:border-ice"
            />

            {notice && <p role="status" className="mb-3 rounded-md bg-paper p-3 text-sm text-ink/60">{notice}</p>}
            {error && (
              <p role="alert" className="mb-3 rounded-md border border-red-200 bg-red-50 p-3 text-sm font-medium text-red-700">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={busy}
              className="flex min-h-11 w-full items-center justify-center gap-3 rounded-md bg-volt px-6 py-2.5 text-base font-extrabold text-ink transition-colors duration-200 hover:bg-volt-2 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-volt disabled:opacity-60"
            >
              {busy ? "One moment …" : "Verify & play"}
              <span aria-hidden="true" className="text-xl">→</span>
            </button>
          </form>

          <div className="onboarding-navigation flex items-center justify-between gap-4">
            <button
              type="button"
              // Opened straight from a link there is no page to go back to.
              onClick={() => location.key === "default" ? navigate(next) : navigate(-1)}
              className="flex min-h-11 items-center gap-2 rounded-md px-3 font-semibold hover:bg-paper"
            >
              <span aria-hidden="true">←</span>
              Back
            </button>
            <button
              type="button"
              onClick={() => void handleResend()}
              className="min-h-11 rounded-md px-3 font-semibold text-blue hover:bg-paper"
            >
              Send a new code
            </button>
            <button
              type="button"
              onClick={() => navigate(next)}
              className="min-h-11 rounded-md px-3 font-semibold text-blue hover:bg-paper"
            >
              Later <span aria-hidden="true">→</span>
            </button>
          </div>
        </OnboardingCard>
      </div>
    </main>
  );
}
