import OnboardingProgress from "../../components/OnboardingProgress";
import OnboardingCard from "../../components/OnboardingCard";
import TopBar from "../../components/TopBar";
import { useState, type FormEvent } from "react";
import { useOnboardingNavigate } from "../../lib/useOnboardingNavigate";
import AsciiDavos from "../../components/AsciiDavos";

const MAX_LENGTH = 15;
const STORAGE_KEY = "hitsch-fan-quest.nickname";


export default function NicknamePage() {
  const navigate = useOnboardingNavigate();
  const [nickname, setNickname] = useState(
    () => localStorage.getItem(STORAGE_KEY) ?? ""
  );

  const [error, setError] = useState("");

  function saveNickname() {
    const cleanNickname = nickname.trim();

    if (!cleanNickname) {
      setError("Please enter a nickname to continue.");
      return false;
    }

    localStorage.setItem(STORAGE_KEY, cleanNickname);
    setNickname(cleanNickname);
    setError("");
    return true;
  }

  function handleContinue(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saveNickname()) navigate("/onboarding/team");
  }

  return (
    <main className="min-h-svh bg-ink text-paper">
      <AsciiDavos />
      <div className="relative flex min-h-svh flex-col">
        <TopBar />

        <OnboardingCard variant="auth" steps>
          <OnboardingProgress activeStep={1} onBeforeNavigate={saveNickname} />

          <div className="auth-head">
            <h1>Choose your nickname</h1>
            <p className="auth-sub">It appears in challenges and rankings. No account needed yet.</p>
          </div>

          <form onSubmit={handleContinue} noValidate className="auth-form">
            <div>
              <div className="auth-label-row">
                <label htmlFor="nickname" className="auth-label">Nickname</label>
                <span id="nickname-help" className="auth-hint">{nickname.length} / {MAX_LENGTH}</span>
              </div>
              <div className="auth-field">
                <input
                  id="nickname"
                  name="nickname"
                  type="text"
                  value={nickname}
                  maxLength={MAX_LENGTH}
                  placeholder="e.g. HitschFan23"
                  autoComplete="off"
                  aria-required="true"
                  aria-invalid={Boolean(error)}
                  aria-describedby={error ? "nickname-error" : "nickname-help"}
                  onChange={(event) => { setNickname(event.target.value); setError(""); }}
                />
              </div>
            </div>

            {error && <p id="nickname-error" role="alert" className="auth-message auth-message--error">{error}</p>}

            <button type="submit" className="auth-button auth-button--primary">Continue</button>
          </form>

          <div className="auth-footer">
            {/* Guests can leave the onboarding and keep exploring. */}
            <button type="button" onClick={() => navigate("/home")}>Back to home</button>
            <span className="auth-hint">Saved on this device</span>
          </div>
        </OnboardingCard>
      </div>
    </main>
  );
}
