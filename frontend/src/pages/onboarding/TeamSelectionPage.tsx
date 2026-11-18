import OnboardingProgress from "../../components/OnboardingProgress";
import OnboardingCard from "../../components/OnboardingCard";
import TopBar from "../../components/TopBar";
import { useState } from "react";
import { useOnboardingNavigate } from "../../lib/useOnboardingNavigate";
import { isTeamId, type TeamId } from "../../lib/fanProfile";
import RinkBackdrop from "../../components/RinkBackdrop";

const STORAGE_KEY = "hitsch-fan-quest.team";

const teams = [
  {
    id: "hcd",
    name: "HC Davos",
    logo: "/images/logos/hcd_logo.png",
  },
  {
    id: "scl",
    name: "SCL Tigers",
    logo: "/images/logos/scl_logo.png",
  },
  {
    id: "man",
    name: "Adler Mannheim",
    logo: "/images/logos/man_logo.png",
  },
  {
    id: "usc",
    name: "U.S. Collegiate Selects",
    logo: "/images/logos/usc_logo.png",
  },
  {
    id: "fhc",
    name: "Frölunda HC",
    logo: "/images/logos/fhc_logo.png",
  },
  {
    id: "ilv",
    name: "Ilves Tampere",
    logo: "/images/logos/ilv_logo.png",
  },
] as const;


export default function TeamSelectionPage() {
  const navigate = useOnboardingNavigate();

  const [selectedTeam, setSelectedTeam] = useState<TeamId | null>(() => {
    const saved = localStorage.getItem(STORAGE_KEY);
    return isTeamId(saved) ? saved : null;
  });
  const [error, setError] = useState("");

  function saveTeam() {
    if (!selectedTeam) {
      setError("Please choose your team to continue.");
      return false;
    }
    localStorage.setItem(STORAGE_KEY, selectedTeam);
    setError("");
    return true;
  }

  function handleContinue() {
    if (saveTeam()) navigate("/onboarding/level");
  }

  return (
    <main className="grain min-h-svh bg-ink text-paper">
      <RinkBackdrop />
      <div className="flex min-h-svh flex-col">

        {/* Header */}
        <TopBar />

        {/* Main content */}
        <OnboardingCard>

            <OnboardingProgress activeStep={2} onBeforeNavigate={saveTeam} />

            {/* Title */}
            <div className="mb-3 text-center">
              <h1 className="display text-2xl sm:text-3xl">
                Choose your team
              </h1>

              <p className="mx-auto mt-1 max-w-md text-sm leading-snug text-ink/60">
                Collect points for your team in the Fan Duel.
                Your choice will be locked after final confirmation.
              </p>
            </div>

            {/* Team grid */}
            <div
              className="grid grid-cols-3 gap-2 sm:gap-3"
              role="group"
              aria-label="Select your team"
            >
              {teams.map((team) => {
                const isSelected = selectedTeam === team.id;

                return (
                  <button
                    key={team.id}
                    type="button"
                    onClick={() => {
                      setSelectedTeam(team.id);
                      setError("");
                    }}
                    aria-pressed={isSelected}
                    className={`relative flex min-h-[100px] flex-col items-center justify-center gap-2 rounded-md border-2 p-3 transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-volt sm:min-h-[112px] ${ isSelected ? "border-volt bg-paper shadow-[0_0_0_2px_rgba(230,185,61,0.12)]" : "border-ink/10 bg-white hover:border-ice hover:bg-paper" }`}
                  >

                    {/* Selected indicator */}
                    {isSelected && (
                      <span className="absolute right-1 top-1 flex h-5 w-5 items-center justify-center rounded-full bg-volt text-sm font-bold text-ink">
                        ✓
                      </span>
                    )}

                    {/* Team logo */}
                    <img
                      src={team.logo}
                      alt=""
                      className="h-20 w-20 max-w-full object-contain sm:h-28 sm:w-28"
                    />

                    {/* Team name */}
                    <span className="text-center text-xs font-bold leading-snug text-ink sm:text-sm">
                      {team.name}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Navigation */}
            {error && <p role="alert" className="mt-3 text-sm font-semibold text-red-700">{error}</p>}
            <div className="onboarding-navigation flex items-center justify-between gap-4">

              <button
                type="button"
                onClick={() => navigate("/onboarding/nickname")}
                className="flex min-h-11 items-center gap-2 rounded-md px-3 font-semibold text-ink hover:bg-paper"
              >
                <span aria-hidden="true">←</span>
                Back
              </button>

              <button
                type="button"
                onClick={handleContinue}
                disabled={!selectedTeam}
                className="flex min-h-11 min-w-[150px] items-center justify-center gap-2 rounded-full bg-volt px-6 py-2.5 font-extrabold text-ink transition-colors enabled:hover:bg-volt-2 disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-volt sm:min-w-[220px]"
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
