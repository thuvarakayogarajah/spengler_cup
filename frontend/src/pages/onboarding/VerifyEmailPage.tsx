import OnboardingCard from "../../components/OnboardingCard";
import TopBar from "../../components/TopBar";
import { useEffect, useState } from "react";
import { useLocation, useNavigate, useSearchParams } from "react-router";
import { fetchFan, pendingEmail, resendConfirmation } from "../../lib/fanApi";
import AsciiDavos from "../../components/AsciiDavos";

/** After sign-up: the account starts once the fan clicks the link in the confirmation email. */
export default function VerifyEmailPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  // Only same-site paths, so the link cannot send fans elsewhere afterwards.
  const nextParam = searchParams.get("next") ?? "";
  const next = nextParam.startsWith("/") && !nextParam.startsWith("//") ? nextParam : "/home";

  const [email, setEmail] = useState(pendingEmail);
  // Without a remembered address (e.g. a reload in a new tab) the fan types it for a resend.
  const [askForEmail] = useState(() => !pendingEmail());
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  // Confirmed in another tab and come back: nothing left to do here.
  useEffect(() => {
    let active = true;
    const check = () => void fetchFan().then((fan) => {
      if (active && fan?.registered && fan.email_verified) navigate(next, { replace: true });
    });
    check();
    window.addEventListener("focus", check);
    return () => { active = false; window.removeEventListener("focus", check); };
  }, [navigate, next]);

  async function handleResend() {
    setError("");
    setNotice("");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError("Please enter the email address you signed up with.");
      return;
    }
    setBusy(true);
    try {
      await resendConfirmation(email.trim(), next);
      setNotice("A new link is on its way. Only the newest link works.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "We couldn't send a new link. Please try again in a moment.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="min-h-svh bg-ink text-paper">
      <AsciiDavos />
      <div className="relative flex min-h-svh flex-col">
        <TopBar />
        <OnboardingCard variant="auth">
          <div className="auth-head">
            <h1>Check your inbox</h1>
            <p className="auth-sub">
              {askForEmail
                ? "We sent you a link."
                : <>We sent a link to <strong className="break-all font-semibold text-paper">{email}</strong>.</>}
              {" "}Click it to start playing and scoring for your team.
            </p>
          </div>

          <div className="auth-form">
            {askForEmail && <div>
              <div className="auth-label-row">
                <label htmlFor="verify-email" className="auth-label">Email</label>
              </div>
              <div className="auth-field">
                <input
                  id="verify-email"
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(event) => { setEmail(event.target.value); setError(""); }}
                  placeholder="you@example.com"
                />
              </div>
            </div>}

            {notice && <p role="status" className="auth-message">{notice}</p>}
            {error && <p role="alert" className="auth-message auth-message--error">{error}</p>}

            <button type="button" onClick={() => void handleResend()} disabled={busy} className="auth-button">
              {busy ? "One moment …" : "Send a new link"}
            </button>
            <p className="auth-hint text-center">No email after a few minutes? Check your spam folder.</p>
          </div>

          <div className="auth-footer">
            {/* Opened straight from a link there is no page to go back to. */}
            <button type="button" onClick={() => location.key === "default" ? navigate(next) : navigate(-1)}>
              Back
            </button>
            <button type="button" onClick={() => navigate(next)}>Continue without confirming</button>
          </div>
        </OnboardingCard>
      </div>
    </main>
  );
}
