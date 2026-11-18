import AccountButton from "../../components/AccountButton";
import OnboardingProgress from "../../components/OnboardingProgress";
import OnboardingCard from "../../components/OnboardingCard";
import TopBar from "../../components/TopBar";
import { useState } from "react";
import { Navigate, useSearchParams } from "react-router";
import { useOnboardingNavigate } from "../../lib/useOnboardingNavigate";
import AsciiDavos from "../../components/AsciiDavos";


const teams = [
  { id: "hcd", name: "HC Davos", logo: "hcd_logo.png" },
  { id: "scl", name: "SCL Tigers", logo: "scl_logo.png" },
  { id: "man", name: "Adler Mannheim", logo: "man_logo.png" },
  {
    id: "usc",
    name: "U.S. Collegiate Selects",
    logo: "usc_logo.png",
  },
  { id: "fhc", name: "Frölunda HC", logo: "fhc_logo.png" },
  { id: "ilv", name: "Ilves Tampere", logo: "ilv_logo.png" },
];




function EditIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      width="16"
      height="16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="m15 5 4 4M4 20l4.5-1 11-11a2.83 2.83 0 0 0-4-4l-11 11L4 20Z" />
    </svg>
  );
}


export default function ConfirmProfilePage() {
  const [searchParams] = useSearchParams();
  return searchParams.get("view") === "pass" ? <Navigate to="/profile" replace /> : <ConfirmProfileForm />;
}

function ConfirmProfileForm() {
  const navigate = useOnboardingNavigate();
  const [notice, setNotice] = useState("");

  // Read information from previous onboarding pages.
  const nickname =
    localStorage.getItem("hitsch-fan-quest.nickname")?.trim() ?? "";

  const selectedTeamId =
    localStorage.getItem("hitsch-fan-quest.team");

  const team = teams.find(
    (item) => item.id === selectedTeamId
  );

  const savedLevel =
    localStorage.getItem("hitsch-fan-quest.level");

  const level =
    savedLevel === "expert"
      ? "Expert"
      : savedLevel === "beginner"
        ? "Beginner"
        : null;

  // Placeholder until real registration is implemented.
  const registered =
    localStorage.getItem("hitsch-fan-quest.registered") === "true";
  const registrationChoice =
    localStorage.getItem("hitsch-fan-quest.registration-choice");

  const canContinue = Boolean(nickname && team && level);

  function handleEnter() {
    if (!canContinue) {
      setNotice("Please complete your profile first.");
      return;
    }

    localStorage.setItem(
      "hitsch-fan-quest.onboarding-completed",
      "true"
    );

    navigate("/home");
  }

  const registration = registered
    ? "Completed"
    : registrationChoice === "demo-completed"
      ? "Demo completed"
      : registrationChoice === "skipped"
        ? "Skipped for now"
        : "Not completed";

  return (
    <main className="min-h-svh bg-ink text-paper">
      <AsciiDavos />
      <div className="relative flex min-h-svh flex-col">
        <TopBar />

        <OnboardingCard variant="auth" steps>
          <OnboardingProgress activeStep={5} />

          <div className="auth-head">
            <h1>Confirm your profile</h1>
            <p className="auth-sub">Check your setup before entering Fan Quest.</p>
          </div>

          <div className="auth-form">
            <div className="auth-summary">
              <div className="auth-summary-row">
                <span className="auth-label">Nickname</span>
                <span className={`auth-summary-value ${nickname ? "" : "auth-summary-value--muted"}`}>{nickname || "Not provided"}</span>
                <button type="button" onClick={() => navigate("/onboarding/nickname")} aria-label="Edit nickname" className="auth-icon-button"><EditIcon /></button>
              </div>
              <div className="auth-summary-row">
                <span className="auth-label">Team</span>
                <span className={`auth-summary-value ${team ? "" : "auth-summary-value--muted"}`}>
                  {team && <img src={`/images/logos/${team.logo}`} alt="" />}
                  {team?.name ?? "Not selected"}
                </span>
                <button type="button" onClick={() => navigate("/onboarding/team")} aria-label="Edit team" className="auth-icon-button"><EditIcon /></button>
              </div>
              <div className="auth-summary-row">
                <span className="auth-label">Level</span>
                <span className={`auth-summary-value ${level ? "" : "auth-summary-value--muted"}`}>{level ?? "Not selected"}</span>
                <button type="button" onClick={() => navigate("/onboarding/level")} aria-label="Edit knowledge level" className="auth-icon-button"><EditIcon /></button>
              </div>
              <div className="auth-summary-row">
                <span className="auth-label">Account</span>
                <span className={`auth-summary-value ${registered ? "" : "auth-summary-value--muted"}`}>{registration}</span>
                {registered
                  ? <AccountButton className="auth-icon-button auth-icon-button--text" />
                  : <button type="button" onClick={() => navigate("/register")} aria-label="Open registration" className="auth-icon-button"><EditIcon /></button>}
              </div>
            </div>

            {!registered && <p className="auth-message">
              You can explore Fan Quest without an account. To play challenges, collect points and help your team, create one first.
            </p>}
            {notice && <p role="status" className="auth-message auth-message--error">{notice}</p>}

            <button type="button" onClick={handleEnter} className="auth-button auth-button--primary">Enter Fan Quest</button>
          </div>

          <div className="auth-footer">
            <button type="button" onClick={() => navigate("/register")}>Back</button>
          </div>
        </OnboardingCard>
      </div>
    </main>
  );
}
