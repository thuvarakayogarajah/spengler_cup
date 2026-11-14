import AccountButton from "../../components/AccountButton";
import OnboardingProgress from "../../components/OnboardingProgress";
import OnboardingCard from "../../components/OnboardingCard";
import TopBar from "../../components/TopBar";
import { useState } from "react";
import { Navigate, useSearchParams } from "react-router";
import { useOnboardingNavigate } from "../../lib/useOnboardingNavigate";
import RinkBackdrop from "../../components/RinkBackdrop";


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

function NicknameIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      width="26"
      height="26"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      aria-hidden="true"
    >
      <circle cx="12" cy="8" r="4" />
      <path d="M5 21v-2a7 7 0 0 1 14 0v2" />
    </svg>
  );
}

function RegistrationIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      width="26"
      height="26"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <circle cx="8" cy="8" r="5" />
      <path d="m11.5 11.5 9 9M17 17l3-3M20 20l2-2" />
      <circle cx="7" cy="7" r="1" fill="currentColor" stroke="none" />
    </svg>
  );
}

function BrainIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      width="28"
      height="28"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M12 18V5a3 3 0 0 0-5.7-1.3A4 4 0 0 0 4 10a4 4 0 0 0 1 7.6A3.5 3.5 0 0 0 12 18Z" />
      <path d="M12 18V5a3 3 0 0 1 5.7-1.3A4 4 0 0 1 20 10a4 4 0 0 1-1 7.6A3.5 3.5 0 0 1 12 18Z" />
      <path d="M8 8c0 2 1 3 4 3M16 8c0 2-1 3-4 3" />
    </svg>
  );
}

function EditIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      width="20"
      height="20"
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

function InfoIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      width="24"
      height="24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      aria-hidden="true"
    >
      <circle cx="12" cy="12" r="10" />
      <path d="M12 11v5M12 7h.01" />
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

  return (
    <main className="grain min-h-svh bg-ink text-paper">
      <RinkBackdrop />
      <div className="flex min-h-svh flex-col">

        {/* Header */}
        <TopBar />

        {/* Page content */}
        <OnboardingCard>

            <OnboardingProgress activeStep={5} />

            {/* Card heading */}
            <div className="mb-3 text-center">
              <h1 className="display text-2xl sm:text-3xl">
                Confirm your profile
              </h1>

              <p className="mt-1 text-sm text-ink/60">
                Check your setup before entering Fan Quest.
              </p>
            </div>

            {/* Profile overview */}
            <div className="overflow-hidden rounded-md border border-ink/10 bg-white">

              {/* Nickname */}
              <div className="flex min-h-[60px] items-center gap-3 border-b border-ink/10 px-3 py-2 sm:gap-4 sm:px-4">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-paper text-ink/60">
                  <NicknameIcon />
                </div>

                <div className="flex min-w-0 flex-1 flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
                  <span className="text-sm font-medium text-ink/60 sm:text-base">
                    Nickname
                  </span>

                  <span className="break-all text-sm font-extrabold text-ink sm:text-base">
                    {nickname || "Not provided"}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() => navigate("/onboarding/nickname")}
                  aria-label="Edit nickname"
                  className="ml-2 rounded-md p-2 text-ink/60 transition-colors hover:bg-paper hover:text-blue"
                >
                  <EditIcon />
                </button>
              </div>

              {/* Team */}
              <div className="flex min-h-[60px] items-center gap-3 border-b border-ink/10 px-3 py-2 sm:gap-4 sm:px-4">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-paper">
                  {team ? (
                    <img
                      src={`/images/logos/${team.logo}`}
                      alt=""
                      className="h-7 w-7 object-contain"
                    />
                  ) : (
                    <span className="text-xl text-ink/60">
                      —
                    </span>
                  )}
                </div>

                <div className="flex min-w-0 flex-1 flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
                  <span className="text-sm font-medium text-ink/60 sm:text-base">
                    Team
                  </span>

                  <span className="text-sm font-extrabold text-ink sm:text-right sm:text-base">
                    {team?.name ?? "Not selected"}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() => navigate("/onboarding/team")}
                  aria-label="Edit team"
                  className="ml-2 rounded-md p-2 text-ink/60 transition-colors hover:bg-paper hover:text-blue"
                >
                  <EditIcon />
                </button>
              </div>

              {/* Knowledge level */}
              <div className="flex min-h-[60px] items-center gap-3 border-b border-ink/10 px-3 py-2 sm:gap-4 sm:px-4">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-paper text-blue">
                  <BrainIcon />
                </div>

                <div className="flex min-w-0 flex-1 flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
                  <span className="text-sm font-medium text-ink/60 sm:text-base">
                    Knowledge level
                  </span>

                  <span className="text-sm font-extrabold text-ink sm:text-base">
                    {level ?? "Not selected"}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() => navigate("/onboarding/level")}
                  aria-label="Edit knowledge level"
                  className="ml-2 rounded-md p-2 text-ink/60 transition-colors hover:bg-paper hover:text-blue"
                >
                  <EditIcon />
                </button>
              </div>

              {/* Registration */}
              <div className="flex min-h-[60px] items-center gap-3 px-3 py-2 sm:gap-4 sm:px-4">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-paper text-ink/60">
                  <RegistrationIcon />
                </div>

                <div className="flex min-w-0 flex-1 flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
                  <span className="text-sm font-medium text-ink/60 sm:text-base">
                    Registration
                  </span>

                  <span
                    className={`text-sm font-extrabold sm:text-base ${ registered ? "text-ink/60" : "text-ink/60" }`}
                  >
                    {registered
                      ? "Completed"
                      : registrationChoice === "demo-completed"
                        ? "Demo completed"
                        : registrationChoice === "skipped"
                          ? "Skipped for now"
                          : "Not completed"}
                  </span>
                </div>

                {registered ? <AccountButton className="ml-2 min-h-11 rounded-md px-3 text-sm font-semibold text-blue hover:bg-paper" /> : <button
                  type="button"
                  onClick={() => navigate("/register")}
                  aria-label="Open registration"
                  className="ml-2 rounded-md p-2 text-ink/60 transition-colors hover:bg-paper hover:text-blue"
                >
                  <EditIcon />
                </button>}
              </div>
            </div>

            {/* Information box */}
            <div className="onboarding-info mt-3 flex items-start gap-4 rounded-md bg-paper p-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-blue/10 text-blue">
                <InfoIcon />
              </div>

              <p className="text-sm leading-snug text-ink/60">
                You can explore Hitsch Fan Quest without an
                account. Registration is required before you
                can play challenges, collect points and
                contribute to your team.
              </p>
            </div>

            {/* Navigation buttons */}
            <div className="onboarding-navigation flex items-center justify-between gap-4">
              <button
                type="button"
                onClick={() => navigate("/register")}
                className="flex min-h-11 items-center gap-2 rounded-md px-3 font-semibold text-ink transition-colors hover:bg-paper"
              >
                <span aria-hidden="true" className="text-xl">
                  ←
                </span>
                Back
              </button>

              <button
                type="button"
                onClick={handleEnter}
                className="flex min-h-11 items-center justify-center gap-3 rounded-full bg-volt px-5 py-2.5 text-sm font-extrabold text-ink transition-colors hover:bg-volt-2 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-volt sm:min-w-[260px] sm:px-8 sm:text-base"
              >
                Enter Fan Quest
                <span aria-hidden="true" className="text-xl">
                  →
                </span>
              </button>
            </div>

            {/* Information / validation feedback */}
            {notice && (
              <p
                role="status"
                className="mt-5 rounded-md border border-ink/10 bg-paper p-4 text-center text-sm font-medium text-ink/60"
              >
                {notice}
              </p>
            )}

        </OnboardingCard>
      </div>
    </main>
  );
}
