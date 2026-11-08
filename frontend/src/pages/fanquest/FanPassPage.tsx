import { useEffect, useState, type KeyboardEvent } from "react";
import { Link, useNavigate, useSearchParams } from "react-router";
import AccountButton from "../../components/AccountButton";
import FanQuestLayout from "../../components/FanQuestLayout";
import { PROFILE_SETTINGS_PATH } from "../../lib/fanProfileNavigation";
import { readFanProfile } from "../../lib/fanProfile";
import { useSignedIn } from "../../lib/useSignedIn";
import KnowledgeLevelPage from "./KnowledgeLevelPage";
import ProfileTeamPanel from "./ProfileTeamPanel";
import QuestFooter from "../../components/QuestFooter";
import { fetchFan } from "../../lib/fanApi";
import { TEAM_IDS, TEAM_THEMES } from "../../lib/fanProfile";
import "./FanPassPage.css";

/** Combined profile entry for the fan identity, team and knowledge overview. */
export default function FanPassPage() {
  const [profile, setProfile] = useState(readFanProfile);
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const signedIn = useSignedIn();
  const activeTab = searchParams.get("tab") === "knowledge" ? "knowledge" : "team";

  useEffect(() => {
    let active = true;
    void fetchFan().then((fan) => {
      if (!active || !fan?.registered) return;
      const team = TEAM_IDS.find((id) => TEAM_THEMES[id].name === fan.team);
      if (team) setProfile({ nickname: fan.nickname, team, level: fan.level, hasProfile: true });
    });
    return () => { active = false; };
  }, []);

  function handleTabKeys(event: KeyboardEvent<HTMLButtonElement>) {
    if (!["Home", "End", "ArrowLeft", "ArrowRight"].includes(event.key)) return;
    event.preventDefault();
    const next = event.key === "Home" ? "team" : event.key === "End" ? "knowledge" : activeTab === "team" ? "knowledge" : "team";
    selectTab(next);
    event.currentTarget.parentElement?.querySelectorAll<HTMLButtonElement>('[role="tab"]')[next === "team" ? 0 : 1]?.focus();
  }


  function selectTab(tab: "team" | "knowledge") {
    setSearchParams({ tab }, { replace: true });
  }

  return (
    <FanQuestLayout profile={profile} pageId="fan-pass">
      <div className="fanquest-body profile-page">
        <header className="profile-heading"><h1 className="display quest-page-title">{activeTab === "knowledge" ? <><span className="quest-heading-group">Your game.</span>{" "}<span className="quest-heading-group profile-heading-accent">Your level.</span></> : <><span className="quest-heading-group">Make it</span>{" "}<span className="quest-heading-group profile-heading-accent">your quest.</span></>}</h1></header>
        <div className="profile-toolbar">
          <div className="profile-tabs" role="tablist" aria-label="Profile sections">
            {(["team", "knowledge"] as const).map((tab) => <button type="button" key={tab} role="tab" id={`profile-${tab}-tab`} aria-controls={`profile-${tab}-panel`} aria-selected={activeTab === tab} tabIndex={activeTab === tab ? 0 : -1} onClick={() => selectTab(tab)} onKeyDown={handleTabKeys}>{tab === "team" ? "Profile & Team" : "Knowledge Level"}</button>)}
          </div>
          <div className="profile-account-actions"><Link to={PROFILE_SETTINGS_PATH}>Profile settings</Link><AccountButton className="profile-secondary" /></div>
        </div>

        <section id="profile-team-panel" role="tabpanel" aria-labelledby="profile-team-tab" hidden={activeTab !== "team"}>
          {!signedIn && (
            <aside className="profile-account-notice">
              <div>
                <p className="tag text-[var(--accent-soft)]">NOT SIGNED IN · ONLY ON THIS DEVICE</p>
                <p className="mt-2 max-w-2xl text-sm leading-relaxed text-paper/75">Create an account to keep your profile and answer challenges.</p>
              </div>
              <button type="button" onClick={() => navigate("/register?next=%2Fprofile")} className="arrow-link min-h-11 rounded-full bg-[var(--accent)] px-4 py-2 text-sm text-ink hover:bg-[var(--accent-hover)]">
                Create account <span aria-hidden="true">→</span>
              </button>
            </aside>
          )}
          <ProfileTeamPanel profile={profile} onSaved={setProfile} teamLocked={signedIn} />
        </section>
        <section id="profile-knowledge-panel" role="tabpanel" aria-labelledby="profile-knowledge-tab" hidden={activeTab !== "knowledge"}>
          <KnowledgeLevelPage embedded profile={profile} onSaved={setProfile} />
        </section>
        <QuestFooter />
      </div>
    </FanQuestLayout>
  );
}
