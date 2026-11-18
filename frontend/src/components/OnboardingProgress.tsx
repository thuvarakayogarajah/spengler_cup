import { useOnboardingNavigate } from "../lib/useOnboardingNavigate";

const steps = [
  { label: "Nickname", path: "/onboarding/nickname" },
  { label: "Team", path: "/onboarding/team" },
  { label: "Level", path: "/onboarding/level" },
  { label: "Registration", path: "/register" },
  { label: "Confirm", path: "/onboarding/confirm" },
];

export default function OnboardingProgress({
  activeStep,
  onBeforeNavigate,
}: {
  activeStep: 1 | 2 | 3 | 4 | 5;
  onBeforeNavigate?: () => boolean;
}) {
  const navigate = useOnboardingNavigate();
  const hasNickname = Boolean(localStorage.getItem("hitsch-fan-quest.nickname")?.trim());
  const hasTeam = ["hcd", "scl", "man", "usc", "fhc", "ilv"].includes(
    localStorage.getItem("hitsch-fan-quest.team") ?? ""
  );
  const hasLevel = ["beginner", "expert"].includes(
    localStorage.getItem("hitsch-fan-quest.level") ?? ""
  );
  const registrationCompleted =
    localStorage.getItem("hitsch-fan-quest.registered") === "true" ||
    localStorage.getItem("hitsch-fan-quest.registration-choice") === "demo-completed";

  return (
    <nav aria-label="Profile setup progress" className="relative">
      <div className="absolute inset-x-[10%] top-5 h-px bg-paper-2" />
      <ol className="relative grid grid-cols-5 gap-1">
        {steps.map((step, index) => {
          const number = index + 1;
          const active = number === activeStep;
          const completed = number < activeStep && (number !== 4 || registrationCompleted);
          const available = active || number === 1 || (
            number === 2
              ? hasNickname || activeStep === 1
              : hasNickname && (number === 3
                ? hasTeam || activeStep === 2
                : hasTeam && (hasLevel || activeStep === 3))
          );

          return (
            <li
              key={step.path}
              className="min-w-0"
            >
              <button
                type="button"
                disabled={!available}
                aria-current={active ? "step" : undefined}
                onClick={() => {
                  if (!active && (!onBeforeNavigate || onBeforeNavigate())) {
                    navigate(step.path);
                  }
                }}
                className="flex min-h-11 w-full flex-col items-center gap-1.5 rounded-md py-1 text-center transition-colors enabled:hover:bg-paper focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue disabled:cursor-not-allowed disabled:opacity-50"
              >
              <span
                className={`flex h-8 w-8 items-center justify-center rounded-full text-sm font-bold transition-colors duration-200 ${ active ? "bg-volt text-ink" : completed ? "bg-paper text-blue" : "bg-paper-2 text-ink/60" }`}
              >
                {completed ? "✓" : number}
              </span>
              <span className={`text-[9px] font-semibold sm:text-xs ${active ? "text-ink" : "text-ink/60"}`}>
                {step.label}
              </span>
              </button>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
