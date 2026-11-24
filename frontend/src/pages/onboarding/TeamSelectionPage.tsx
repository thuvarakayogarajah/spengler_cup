import OnboardingProgress from "../../components/OnboardingProgress";
import OnboardingCard from "../../components/OnboardingCard";
import TopBar from "../../components/TopBar";
import { useState } from "react";
import { useOnboardingNavigate } from "../../lib/useOnboardingNavigate";
import { isTeamId, type TeamId } from "../../lib/fanProfile";
import AsciiDavos from "../../components/AsciiDavos";
import CheckMark from "../../components/CheckMark";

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
    <main className="min-h-svh bg-ink text-paper">
      <AsciiDavos />
      <div className="relative flex min-h-svh flex-col">
        <TopBar />

        <OnboardingCard variant="auth" steps>
          <OnboardingProgress activeStep={2} onBeforeNavigate={saveTeam} />

          <div className="auth-head">
            <h1>Choose your team</h1>
            <p className="auth-sub">Collect points for your team in the challenges. Your choice is locked after the final confirmation.</p>
          </div>

          <div className="auth-form">
            <div className="auth-tiles" role="group" aria-label="Select your team">
              {teams.map((team) => {
                const isSelected = selectedTeam === team.id;
                return (
                  <button
                    key={team.id}
                    type="button"
                    onClick={() => { setSelectedTeam(team.id); setError(""); }}
                    aria-pressed={isSelected}
                    className="auth-tile"
                  >
                    {isSelected && <span className="auth-tile-check"><CheckMark size={11} /></span>}
                    <img src={team.logo} alt="" />
                    <span className="auth-tile-name">{team.name}</span>
                  </button>
                );
              })}
            </div>

            {error && <p role="alert" className="auth-message auth-message--error">{error}</p>}

            <button type="button" onClick={handleContinue} disabled={!selectedTeam} className="auth-button auth-button--primary">
              Continue
            </button>
          </div>

          <div className="auth-footer">
            <button type="button" onClick={() => navigate("/onboarding/nickname")}>Back</button>
          </div>
        </OnboardingCard>
      </div>
    </main>
  );
}
