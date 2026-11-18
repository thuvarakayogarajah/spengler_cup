import OnboardingProgress from "../../components/OnboardingProgress";
import OnboardingCard from "../../components/OnboardingCard";
import TopBar from "../../components/TopBar";
import { useState } from "react";
import { useOnboardingNavigate } from "../../lib/useOnboardingNavigate";
import { readFanProfile, type KnowledgeLevel } from "../../lib/fanProfile";
import AsciiDavos from "../../components/AsciiDavos";
import CheckMark from "../../components/CheckMark";

const STORAGE_KEY = "hitsch-fan-quest.level";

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




export default function LevelSelectionPage() {
  const navigate = useOnboardingNavigate();

  const [selectedLevel, setSelectedLevel] =
    useState<KnowledgeLevel>(() => readFanProfile().level);

  function saveLevel() {
    localStorage.setItem(STORAGE_KEY, selectedLevel);
    return true;
  }

  function handleContinue() {
    saveLevel();
    navigate("/register");
  }

  const levels = [
    { id: "beginner" as const, title: "Beginner", caption: "Learn as you play", features: beginnerFeatures },
    { id: "expert" as const, title: "Expert", caption: "More data, deeper questions", features: expertFeatures },
  ];

  return (
    <main className="min-h-svh bg-ink text-paper">
      <AsciiDavos />
      <div className="relative flex min-h-svh flex-col">
        <TopBar />

        <OnboardingCard variant="auth" steps>
          <OnboardingProgress activeStep={3} onBeforeNavigate={saveLevel} />

          <div className="auth-head">
            <h1>Choose your knowledge level</h1>
            <p className="auth-sub">Both levels get the same questions and points. You can change it later.</p>
          </div>

          <div className="auth-form">
            <div className="auth-tiles auth-tiles--two" role="group" aria-label="Choose your knowledge level">
              {levels.map((level) => {
                const selected = selectedLevel === level.id;
                return (
                  <button
                    key={level.id}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => setSelectedLevel(level.id)}
                    className="auth-tile auth-tile--detail"
                  >
                    {selected && <span className="auth-tile-check"><CheckMark size={11} /></span>}
                    <span>
                      <span className="auth-tile-title block">{level.title}</span>
                      <span className="auth-tile-caption block">{level.caption}</span>
                    </span>
                    <ul className="auth-tile-list">
                      {level.features.map((feature) => (
                        <li key={feature}><CheckMark size={12} />{feature}</li>
                      ))}
                    </ul>
                  </button>
                );
              })}
            </div>

            <button type="button" onClick={handleContinue} className="auth-button auth-button--primary">Continue</button>
          </div>

          <div className="auth-footer">
            <button type="button" onClick={() => navigate("/onboarding/team")}>Back</button>
          </div>
        </OnboardingCard>
      </div>
    </main>
  );
}
