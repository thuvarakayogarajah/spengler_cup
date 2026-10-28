import OnboardingProgress from "../../components/OnboardingProgress";
import OnboardingCard from "../../components/OnboardingCard";
import TopBar from "../../components/TopBar";
import { useState } from "react";
import { useNavigate } from "react-router";

const STORAGE_KEY = "hitsch-fan-quest.level";
const EXPERT_UNLOCK_POINTS = 300;

type KnowledgeLevel = "beginner" | "expert";

type LevelSelectionPageProps = {
  points?: number;
};


const beginnerFeatures = [
  "Easy explanations",
  "Simple questions",
  "For all hockey fans",
  "No special knowledge needed",
];

const expertFeatures = [
  "More data and analysis",
  "Deeper questions",
  "Advanced hockey statistics",
  "For experienced fans",
];

function BrainIcon() {
  return (
    <svg
      width="38"
      height="38"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M12 18V5a3 3 0 0 0-5.7-1.3A4 4 0 0 0 4 10a4 4 0 0 0 1 7.6A3.5 3.5 0 0 0 12 18Z" />
      <path d="M12 18V5a3 3 0 0 1 5.7-1.3A4 4 0 0 1 20 10a4 4 0 0 1-1 7.6A3.5 3.5 0 0 1 12 18Z" />
      <path d="M8 8c0 2 1 3 4 3M16 8c0 2-1 3-4 3M8 15c1-1 2-1 4-1M16 15c-1-1-2-1-4-1" />
    </svg>
  );
}

function ChartIcon() {
  return (
    <svg
      width="38"
      height="38"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M4 20V14h3v6M10 20V10h3v10M16 20V5h3v15" />
    </svg>
  );
}

function CheckIcon() {
  return (
    <svg
      width="20"
      height="20"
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

function LockIcon() {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <rect x="5" y="10" width="14" height="11" rx="2" />
      <path d="M8 10V7a4 4 0 0 1 8 0v3" />
    </svg>
  );
}

export default function LevelSelectionPage({
  points = 0,
}: LevelSelectionPageProps) {
  const navigate = useNavigate();

  const expertUnlocked = points >= EXPERT_UNLOCK_POINTS;

  const [selectedLevel, setSelectedLevel] =
    useState<KnowledgeLevel>(() => {
      const savedLevel = localStorage.getItem(STORAGE_KEY);

      if (savedLevel === "expert" && expertUnlocked) {
        return "expert";
      }

      return "beginner";
    });

  function saveLevel() {
    const level =
      selectedLevel === "expert" && expertUnlocked
        ? "expert"
        : "beginner";

    localStorage.setItem(STORAGE_KEY, level);
    return true;
  }

  function handleContinue() {
    saveLevel();
    navigate("/register");
  }

  return (
    <main className="grain min-h-svh bg-ink text-paper">
      <div className="flex min-h-svh flex-col">

        {/* Header */}
        <TopBar />

        {/* Page content */}
        <OnboardingCard>

            <OnboardingProgress activeStep={3} onBeforeNavigate={saveLevel} />

            {/* Card heading */}
            <div className="mb-3 text-center">
              <h1 className="display text-2xl sm:text-3xl">
                Choose your knowledge level
              </h1>

              <p className="mx-auto mt-1 max-w-lg text-sm leading-snug text-ink/60">
                Begin your quest with simple explanations
                and questions. Unlock more advanced insights
                as you collect points.
              </p>
            </div>

            {/* Level selection */}
            <div
              className="grid grid-cols-2 gap-2 sm:gap-3"
              role="group"
              aria-label="Choose your knowledge level"
            >

              {/* Beginner */}
              <button
                type="button"
                aria-pressed={selectedLevel === "beginner"}
                onClick={() => setSelectedLevel("beginner")}
                className={`relative flex flex-col rounded-md border-2 p-3 text-left transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-volt ${ selectedLevel === "beginner" ? "border-volt bg-paper shadow-[0_0_0_2px_rgba(230,185,61,0.12)]" : "border-ink/10 bg-white hover:border-ice" }`}
              >

                {selectedLevel === "beginner" && (
                  <span className="absolute right-2 top-2 flex h-5 w-5 items-center justify-center rounded-full bg-volt text-ink">
                    <CheckIcon />
                  </span>
                )}

                <div className="mb-3 flex flex-wrap items-center gap-2">
                  <span className="text-blue">
                    <BrainIcon />
                  </span>

                  <div>
                    <h3 className="text-xl font-extrabold">
                      Beginner
                    </h3>
                    <p className="text-xs text-ink/60">
                      Learn as you play
                    </p>
                  </div>
                </div>

                <ul className="flex flex-col gap-2">
                  {beginnerFeatures.map((feature) => (
                    <li
                      key={feature}
                      className="flex items-start gap-1.5"
                    >
                      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-paper text-blue">
                        <CheckIcon />
                      </span>

                      <span className="text-xs font-medium leading-snug sm:text-sm text-ink/60">
                        {feature}
                      </span>
                    </li>
                  ))}
                </ul>
              </button>

              {/* Expert */}
              <button
                type="button"
                disabled={!expertUnlocked}
                aria-pressed={selectedLevel === "expert"}
                onClick={() => {
                  if (expertUnlocked) {
                    setSelectedLevel("expert");
                  }
                }}
                className={`relative flex flex-col rounded-md border-2 p-3 text-left transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-volt ${ !expertUnlocked ? "cursor-not-allowed border-ink/10 bg-paper" : selectedLevel === "expert" ? "border-volt bg-paper" : "border-ink/10 bg-white hover:border-ice" }`}
              >

                <span className={`absolute right-2 top-2 ${ expertUnlocked ? "text-blue" : "text-paper/75" }`}>
                  {expertUnlocked && selectedLevel === "expert"
                    ? <CheckIcon />
                    : !expertUnlocked
                      ? <LockIcon />
                      : null}
                </span>

                <div className="mb-3 flex flex-wrap items-center gap-2">
                  <span className={
                    expertUnlocked
                      ? "text-blue"
                      : "text-paper/75"
                  }>
                    <ChartIcon />
                  </span>

                  <div>
                    <h3 className="text-xl font-extrabold">
                      Expert
                    </h3>

                    <p className="text-xs text-ink/60">
                      {expertUnlocked
                        ? "Advanced mode unlocked"
                        : "Unlocks at 300 points"}
                    </p>
                  </div>
                </div>

                <ul className="flex flex-col gap-2">
                  {expertFeatures.map((feature) => (
                    <li
                      key={feature}
                      className="flex items-start gap-1.5"
                    >
                      <span className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full ${ expertUnlocked ? "bg-paper text-blue" : "bg-paper-2 text-paper/75" }`}>
                        <CheckIcon />
                      </span>

                      <span className={`text-xs font-medium leading-snug sm:text-sm ${ expertUnlocked ? "text-ink/60" : "text-paper/75" }`}>
                        {feature}
                      </span>
                    </li>
                  ))}
                </ul>

                {!expertUnlocked && (
                  <p className="mt-auto pt-3 text-xs font-semibold text-paper/75">
                    {Math.min(points, 300)} / 300 points earned
                  </p>
                )}

              </button>
            </div>

            {/* Navigation */}
            <div className="onboarding-navigation flex items-center justify-between gap-4">

              <button
                type="button"
                onClick={() => navigate("/onboarding/team")}
                className="flex min-h-11 items-center gap-2 rounded-md px-3 font-semibold text-ink hover:bg-paper"
              >
                <span aria-hidden="true">←</span>
                Back
              </button>

              <button
                type="button"
                onClick={handleContinue}
                className="flex min-h-11 min-w-[160px] items-center justify-center gap-3 rounded-full bg-volt px-6 py-2.5 font-extrabold text-ink transition-colors hover:bg-volt-2 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-volt sm:min-w-[240px]"
              >
                Continue
                <span aria-hidden="true">→</span>
              </button>
            </div>

        </OnboardingCard>
      </div>
    </main>
  );
}
