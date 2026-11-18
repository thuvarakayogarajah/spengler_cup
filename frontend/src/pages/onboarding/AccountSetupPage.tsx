import { useEffect, useRef, useState, type FormEvent } from "react";
import { useNavigate, useSearchParams } from "react-router";
import OnboardingCard from "../../components/OnboardingCard";
import RinkBackdrop from "../../components/RinkBackdrop";
import TopBar from "../../components/TopBar";
import WelcomeModal from "../../components/WelcomeModal";
import { unlockRegistrationStamps } from "../../lib/fanStamps";
import { fetchFan, updateFanProfile } from "../../lib/fanApi";
import { isTeamId, TEAM_IDS, TEAM_THEMES, type TeamId } from "../../lib/fanProfile";

/**
 * First stop for a new Google account (the backend sends it here after sign-in): the fan picks
 * a team, then a nickname. Saving fixes the team to the account, like a registration does, and
 * opens a welcome window with the team's fan badge before the home page.
 * Accounts that already chose their team are sent on to the home page.
 */
const MAX_LENGTH = 40;
type Step = "team" | "nickname";

export default function AccountSetupPage() {
  const navigate = useNavigate();
  const [ready, setReady] = useState(false);
  const [step, setStep] = useState<Step>("team");
  const [team, setTeam] = useState<TeamId | null>(null);
  const [nickname, setNickname] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  // Set once the profile is saved: the welcome window shows this nickname and team.
  const [welcome, setWelcome] = useState<{ nickname: string; team: TeamId } | null>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);

  // Dev server only: /welcome?demo=hcd shows the welcome window straight away (any team id),
  // so it can be checked without a fresh Google account. Not part of the production build.
  const [searchParams] = useSearchParams();
  const demoTeam = import.meta.env.DEV ? searchParams.get("demo") : null;
  useEffect(() => {
    if (demoTeam !== null) return;
    let active = true;
    void fetchFan().then((fan) => {
      if (!active) return;
      if (!fan?.registered) { navigate("/register?mode=login", { replace: true }); return; }
      if (fan.team_chosen !== false) { navigate("/home", { replace: true }); return; }
      // Google suggests the first name; the fan can keep or change it in step 2.
      setNickname(fan.nickname);
      setReady(true);
    });
    return () => { active = false; };
  }, [navigate, demoTeam]);

  // Each step moves focus to its heading, so screen readers announce the new question.
  useEffect(() => { if (ready) headingRef.current?.focus(); }, [step, ready]);

  function continueToNickname() {
    if (!team) { setError("Please choose your team to continue."); return; }
    setError("");
    setStep("nickname");
  }

  async function save(event: FormEvent) {
    event.preventDefault();
    const clean = nickname.trim();
    if (!team) { setStep("team"); return; }
    if (!clean) { setError("Please enter a nickname to continue."); return; }
    setBusy(true); setError("");
    try {
      const saved = await updateFanProfile(clean, TEAM_THEMES[team].name);
      unlockRegistrationStamps(team, TEAM_THEMES[team].name);
      setWelcome({ nickname: saved.nickname, team });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Your profile could not be saved. Please try again.");
      setBusy(false);
    }
  }

  if (demoTeam !== null) {
    return <main className="grain min-h-svh bg-ink text-paper">
      <RinkBackdrop />
      <WelcomeModal nickname="Thuvaraka" team={isTeamId(demoTeam) ? demoTeam : "hcd"} onContinue={() => navigate("/home")} />
    </main>;
  }

  return <main className="grain min-h-svh bg-ink text-paper">
    <RinkBackdrop />
    <div className="flex min-h-svh flex-col">
      <TopBar />
      <OnboardingCard>
        {!ready ? <p role="status" className="py-10 text-center text-sm text-ink/60">Loading your account…</p> : <>
          <p className="mb-2 text-center font-mono text-xs font-semibold tracking-[0.1em] text-ink/60 uppercase">
            Welcome to Fan Quest · Step {step === "team" ? 1 : 2} of 2
          </p>
          <div className="mx-auto mb-4 flex w-24 gap-1.5" aria-hidden="true">
            <span className="h-1.5 flex-1 rounded-full bg-volt" />
            <span className={`h-1.5 flex-1 rounded-full ${step === "nickname" ? "bg-volt" : "bg-ink/15"}`} />
          </div>

          {step === "team" ? <>
            <div className="mb-3 text-center">
              <h1 ref={headingRef} tabIndex={-1} className="display text-2xl outline-none sm:text-3xl">Choose your team</h1>
              <p className="mx-auto mt-1 max-w-md text-sm leading-snug text-ink/60">You collect points for this team. You choose it once: after you finish, it is fixed to your account.</p>
            </div>
            <div className="grid grid-cols-3 gap-2 sm:gap-3" role="group" aria-label="Select your team">
              {TEAM_IDS.map((id) => {
                const selected = team === id;
                return <button key={id} type="button" aria-pressed={selected} onClick={() => { setTeam(id); setError(""); }}
                  className={`relative flex min-h-[100px] flex-col items-center justify-center gap-2 rounded-md border-2 p-3 transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-volt sm:min-h-[112px] ${selected ? "border-volt bg-paper shadow-[0_0_0_2px_rgba(230,185,61,0.12)]" : "border-ink/10 bg-white hover:border-ice hover:bg-paper"}`}>
                  {selected && <span className="absolute top-1 right-1 flex h-5 w-5 items-center justify-center rounded-full bg-volt text-sm font-bold text-ink" aria-hidden="true">✓</span>}
                  <img src={`/images/logos/${id}_logo.png`} alt="" className="h-20 w-20 max-w-full object-contain sm:h-28 sm:w-28" />
                  <span className="text-center text-xs leading-snug font-bold text-ink sm:text-sm">{TEAM_THEMES[id].name}</span>
                </button>;
              })}
            </div>
            {error && <p role="alert" className="mt-3 text-sm font-semibold text-red-700">{error}</p>}
            <div className="onboarding-navigation flex items-center justify-end gap-4">
              <button type="button" onClick={continueToNickname} disabled={!team}
                className="flex min-h-11 min-w-[150px] items-center justify-center gap-2 rounded-full bg-volt px-6 py-2.5 font-extrabold text-ink transition-colors enabled:hover:bg-volt-2 disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-volt sm:min-w-[220px]">
                Continue <span aria-hidden="true">→</span>
              </button>
            </div>
          </> : <form onSubmit={(event) => void save(event)} noValidate>
            <div className="mb-3 text-center">
              <h1 ref={headingRef} tabIndex={-1} className="display text-2xl outline-none sm:text-3xl">Choose your nickname</h1>
              <p className="mx-auto mt-1 max-w-md text-sm leading-snug text-ink/60">Other fans see it in the rankings of {team ? TEAM_THEMES[team].name : "your team"}. You can change it later in your profile.</p>
            </div>
            <label htmlFor="setup-nickname" className="sr-only">Nickname</label>
            <input id="setup-nickname" type="text" value={nickname} maxLength={MAX_LENGTH} placeholder="e.g. HitschFan23" autoComplete="nickname"
              aria-invalid={Boolean(error)} aria-describedby={error ? "setup-nickname-error" : undefined} disabled={busy}
              onChange={(event) => { setNickname(event.target.value); setError(""); }}
              className={`w-full rounded-md border-2 bg-white px-5 py-2.5 text-base font-medium text-ink outline-none transition-colors focus:border-ice ${error ? "border-red-500" : "border-ink/10"}`} />
            <p className="mt-2 text-right text-sm text-ink/60">{nickname.length} / {MAX_LENGTH}</p>
            {error && <p id="setup-nickname-error" role="alert" className="mt-2 text-sm font-medium text-red-600">{error}</p>}
            <div className="onboarding-navigation flex items-center justify-between gap-4">
              <button type="button" onClick={() => { setStep("team"); setError(""); }} disabled={busy}
                className="flex min-h-11 items-center gap-2 rounded-md px-3 font-semibold text-ink hover:bg-paper">
                <span aria-hidden="true">←</span> Back
              </button>
              <button type="submit" disabled={busy || !nickname.trim()}
                className="flex min-h-11 min-w-[150px] items-center justify-center gap-2 rounded-full bg-volt px-6 py-2.5 font-extrabold text-ink transition-colors enabled:hover:bg-volt-2 disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-volt sm:min-w-[220px]">
                {busy ? "Saving…" : <>Start playing <span aria-hidden="true">→</span></>}
              </button>
            </div>
          </form>}
        </>}
      </OnboardingCard>
    </div>
    {welcome && <WelcomeModal nickname={welcome.nickname} team={welcome.team} onContinue={() => navigate("/home", { replace: true })} />}
  </main>;
}
