import OnboardingProgress from "../../components/OnboardingProgress";
import OnboardingCard from "../../components/OnboardingCard";
import TopBar from "../../components/TopBar";
import { useState, type FormEvent } from "react";
import { useOnboardingNavigate } from "../../lib/useOnboardingNavigate";
import RinkBackdrop from "../../components/RinkBackdrop";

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
    <main className="grain min-h-svh bg-ink text-paper">
      <RinkBackdrop />

      <div className="flex min-h-svh flex-col">

        {/* Header - same branding as Welcome Page */}
        <TopBar />

        {/* Main content */}
        <OnboardingCard>

            <OnboardingProgress activeStep={1} onBeforeNavigate={saveNickname} />

            {/* Form heading */}
            <div className="mb-3 text-center">
              <h1 className="display text-2xl sm:text-3xl">
                Choose your nickname
              </h1>

              <p className="mx-auto mt-1 max-w-sm text-sm leading-snug text-ink/60">
                Your nickname will appear in challenges
                and rankings.
              </p>
            </div>

            {/* Form */}
            <form onSubmit={handleContinue} noValidate>

              <label
                htmlFor="nickname"
                className="mb-2 block text-sm font-bold"
              >
                Your nickname
                <span className="ml-2 text-xs font-normal text-ink/60">
                  Required
                </span>
              </label>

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
                aria-describedby={
                  error ? "nickname-error" : "nickname-help"
                }
                onChange={(event) => {
                  setNickname(event.target.value);
                  setError("");
                }}
                className={`w-full rounded-md border-2 bg-white px-5 py-2.5 text-base font-medium text-ink outline-none transition-colors placeholder:text-paper/75 focus:border-ice ${ error ? "border-red-500" : "border-ink/10" }`}
              />

              {/* Character count */}
              <p className="mt-2 text-right text-sm text-ink/60">
                {nickname.length} / {MAX_LENGTH}
              </p>

              {/* Validation error */}
              {error && (
                <p
                  id="nickname-error"
                  role="alert"
                  className="mt-2 text-sm font-medium text-red-600"
                >
                  {error}
                </p>
              )}

              {/* Information box */}
              <div
                id="nickname-help"
                className="onboarding-info mt-3 flex items-start gap-3 rounded-md bg-paper p-3"
              >
                <svg
                  width="22"
                  height="22"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="#377C9E"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="mt-0.5 shrink-0"
                  aria-hidden="true"
                >
                  <circle cx="12" cy="12" r="10" />
                  <path d="M12 11v5M12 7h.01" />
                </svg>

                <div>
                  <p className="text-sm font-bold text-ink/60">
                    Good to know
                  </p>

                  <p className="mt-1 text-sm leading-snug text-ink/60">
                    Choose a nickname to continue.
                    No account required for this demo.
                    Your nickname is saved on this device.
                  </p>
                </div>
              </div>

              {/* Continue button */}
              <button
                type="submit"
                className="mt-7 flex min-h-11 w-full items-center justify-center gap-3 rounded-md bg-volt px-6 py-2.5 text-base font-extrabold text-ink transition-colors hover:bg-volt-2 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-volt"
              >
                Continue
                <span aria-hidden="true" className="text-xl">
                  →
                </span>
              </button>

              {/* Guests can leave the onboarding and keep exploring */}
              <button
                type="button"
                onClick={() => navigate("/home")}
                className="mt-3 min-h-11 w-full text-sm font-bold text-ink/60 underline-offset-4 hover:text-ink hover:underline"
              >
                ← Back to Home, continue as guest
              </button>

            </form>
        </OnboardingCard>
      </div>
    </main>
  );
}
