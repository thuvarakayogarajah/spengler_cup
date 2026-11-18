import { useEffect, useRef, useState, type FormEvent } from "react";
import { useNavigate, useSearchParams } from "react-router";
import OnboardingCard from "../../components/OnboardingCard";
import AsciiDavos from "../../components/AsciiDavos";
import CheckMark from "../../components/CheckMark";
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
    return <main className="min-h-svh bg-ink text-paper">
      <AsciiDavos />
      <WelcomeModal nickname="Thuvaraka" team={isTeamId(demoTeam) ? demoTeam : "hcd"} onContinue={() => navigate("/home")} />
    </main>;
  }

  return <main className="min-h-svh bg-ink text-paper">
    <AsciiDavos />
    <div className="relative flex min-h-svh flex-col">
      <TopBar />
      <OnboardingCard variant="auth" steps>
        {!ready ? <p role="status" className="auth-sub text-center">Loading your account …</p> : <>
          <p className="auth-steps">Welcome to Fan Quest · Step {step === "team" ? 1 : 2} of 2</p>

          {step === "team" ? <>
            <div className="auth-head">
              <h1 ref={headingRef} tabIndex={-1} className="outline-none">Choose your team</h1>
              <p className="auth-sub">You collect points for this team. You choose it once: after you finish, it is fixed to your account.</p>
            </div>
            <div className="auth-form">
              <div className="auth-tiles" role="group" aria-label="Select your team">
                {TEAM_IDS.map((id) => {
                  const selected = team === id;
                  return <button key={id} type="button" aria-pressed={selected} onClick={() => { setTeam(id); setError(""); }} className="auth-tile">
                    {selected && <span className="auth-tile-check"><CheckMark size={11} /></span>}
                    <img src={`/images/logos/${id}_logo.png`} alt="" />
                    <span className="auth-tile-name">{TEAM_THEMES[id].name}</span>
                  </button>;
                })}
              </div>
              {error && <p role="alert" className="auth-message auth-message--error">{error}</p>}
              <button type="button" onClick={continueToNickname} disabled={!team} className="auth-button auth-button--primary">Continue</button>
            </div>
          </> : <form onSubmit={(event) => void save(event)} noValidate>
            <div className="auth-head">
              <h1 ref={headingRef} tabIndex={-1} className="outline-none">Choose your nickname</h1>
              <p className="auth-sub">Other fans see it in the rankings of {team ? TEAM_THEMES[team].name : "your team"}. You can change it later in your profile.</p>
            </div>
            <div className="auth-form">
              <div>
                <div className="auth-label-row">
                  <label htmlFor="setup-nickname" className="auth-label">Nickname</label>
                  <span className="auth-hint">{nickname.length} / {MAX_LENGTH}</span>
                </div>
                <div className="auth-field">
                  <input id="setup-nickname" type="text" value={nickname} maxLength={MAX_LENGTH} placeholder="e.g. HitschFan23" autoComplete="nickname"
                    aria-invalid={Boolean(error)} aria-describedby={error ? "setup-nickname-error" : undefined} disabled={busy}
                    onChange={(event) => { setNickname(event.target.value); setError(""); }} />
                </div>
              </div>
              {error && <p id="setup-nickname-error" role="alert" className="auth-message auth-message--error">{error}</p>}
              <button type="submit" disabled={busy || !nickname.trim()} className="auth-button auth-button--primary">
                {busy ? "Saving …" : "Start playing"}
              </button>
            </div>
            <div className="auth-footer">
              <button type="button" onClick={() => { setStep("team"); setError(""); }} disabled={busy}>Back</button>
            </div>
          </form>}
        </>}
      </OnboardingCard>
    </div>
    {welcome && <WelcomeModal nickname={welcome.nickname} team={welcome.team} onContinue={() => navigate("/home", { replace: true })} />}
  </main>;
}
