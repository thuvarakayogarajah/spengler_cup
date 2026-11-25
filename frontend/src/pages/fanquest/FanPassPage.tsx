import { useEffect, useState, type KeyboardEvent } from "react";
import { Link, useSearchParams } from "react-router";
import AccountButton from "../../components/AccountButton";
import FanQuestLayout from "../../components/FanQuestLayout";
import { PROFILE_SETTINGS_PATH } from "../../lib/fanProfileNavigation";
import { getFanTheme, readFanProfile } from "../../lib/fanProfile";
import { useSignedIn } from "../../lib/useSignedIn";
import KnowledgeLevelPage from "./KnowledgeLevelPage";
import ProfileTeamPanel from "./ProfileTeamPanel";
import ProfilePointsPanel, { ProfileLevels } from "./ProfilePointsPanel";
import ProfilePassPanel from "./ProfilePassPanel";
import QuestFooter from "../../components/QuestFooter";
import { fetchFan } from "../../lib/fanApi";
import { TEAM_IDS, TEAM_THEMES } from "../../lib/fanProfile";
import "./FanPassPage.css";
import "./ProfileForged.css";

const TABS = ["team", "knowledge"] as const;
type ProfileTab = typeof TABS[number];
const TAB_LABEL: Record<ProfileTab, string> = { team: "Profile & Team", knowledge: "Knowledge Level" };

/** Combined profile entry for the fan identity, team and knowledge overview. */
export default function FanPassPage() {
  const [profile, setProfile] = useState(readFanProfile);
  // False for a new Google account: it picks nickname and team once before the team is fixed.
  const [teamChosen, setTeamChosen] = useState(true);
  const [searchParams, setSearchParams] = useSearchParams();
  const signedIn = useSignedIn();
  const requested = searchParams.get("tab");
  // The tournament pass now sits on Profile & Team, so older links to ?tab=pass (with ?stamp=) land there.
  const activeTab: ProfileTab = TABS.find((tab) => tab === requested) ?? "team";

  useEffect(() => {
    let active = true;
    void fetchFan().then((fan) => {
      if (!active || !fan?.registered) return;
      setTeamChosen(fan.team_chosen !== false);
      const team = TEAM_IDS.find((id) => TEAM_THEMES[id].name === fan.team);
      if (team) setProfile({ nickname: fan.nickname, team, level: fan.level, hasProfile: true });
    });
    return () => { active = false; };
  }, []);

  function handleTabKeys(event: KeyboardEvent<HTMLButtonElement>) {
    if (!["Home", "End", "ArrowLeft", "ArrowRight"].includes(event.key)) return;
    event.preventDefault();
    const index = TABS.indexOf(activeTab);
    const nextIndex = event.key === "Home" ? 0 : event.key === "End" ? TABS.length - 1 : (index + (event.key === "ArrowRight" ? 1 : TABS.length - 1)) % TABS.length;
    selectTab(TABS[nextIndex]);
    event.currentTarget.parentElement?.querySelectorAll<HTMLButtonElement>('[role="tab"]')[nextIndex]?.focus();
  }


  function selectTab(tab: ProfileTab) {
    // A linked stamp (?stamp=) belongs to the pass on Profile & Team; it goes when the fan leaves the tab.
    const next = new URLSearchParams(searchParams);
    next.set("tab", tab);
    if (tab !== "team") next.delete("stamp");
    setSearchParams(next, { replace: true });
  }

  return (
    <FanQuestLayout profile={profile} pageId="fan-pass">
      <div className="fanquest-body profile-page">
        <header className="profile-heading"><h1 className="display quest-page-title">{activeTab === "knowledge" ? <><span className="quest-heading-group">Your game.</span>{" "}<span className="quest-heading-group profile-heading-accent">Your level.</span></> : <><span className="quest-heading-group">Make it</span>{" "}<span className="quest-heading-group profile-heading-accent">your quest.</span></>}</h1></header>
        <div className="profile-toolbar">
          <div className="profile-tabs" role="tablist" aria-label="Profile sections">
            {TABS.map((tab) => <button type="button" key={tab} role="tab" id={`profile-${tab}-tab`} aria-controls={`profile-${tab}-panel`} aria-selected={activeTab === tab} tabIndex={activeTab === tab ? 0 : -1} onClick={() => selectTab(tab)} onKeyDown={handleTabKeys}>{TAB_LABEL[tab]}</button>)}
          </div>
          <div className="profile-account-actions"><Link to={PROFILE_SETTINGS_PATH}>Profile settings</Link><AccountButton className="profile-secondary" /></div>
        </div>

        {!signedIn && (
          <aside className="profile-account-notice">
            <div>
              <p className="tag text-[var(--accent-soft)]">NOT SIGNED IN · ONLY ON THIS DEVICE</p>
              <p className="mt-2 max-w-2xl text-sm leading-relaxed text-paper/75">Create an account to keep your profile and answer challenges.</p>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <Link to="/register?next=%2Fprofile" className="arrow-link min-h-11 rounded-full bg-[var(--accent)] px-4 py-2 text-sm text-ink hover:bg-[var(--accent-hover)]">
                Sign up <span aria-hidden="true">→</span>
              </Link>
              <Link to="/register?mode=login&next=%2Fprofile" className="arrow-link min-h-11 rounded-full border border-white/30 px-4 py-2 text-sm text-paper hover:bg-white/10">
                Log in <span aria-hidden="true">→</span>
              </Link>
            </div>
          </aside>
        )}
        <section id="profile-team-panel" role="tabpanel" aria-labelledby="profile-team-tab" hidden={activeTab !== "team"}>
          {signedIn && !teamChosen && (
            <aside className="profile-account-notice profile-welcome" role="note">
              <div>
                <p className="tag text-[var(--accent-soft)]">WELCOME TO FAN QUEST</p>
                <p className="mt-2 max-w-2xl text-sm leading-relaxed text-paper/75">Choose your nickname and the team you play for, then confirm. You pick your team once: after confirming, it is fixed to your account.</p>
              </div>
            </aside>
          )}
          <ProfileTeamPanel profile={profile} teamLocked={signedIn && teamChosen} confirmTeam={signedIn && !teamChosen}
            pass={<ProfilePassPanel compact nickname={profile.nickname} team={profile.team} teamName={profile.team ? getFanTheme(profile.team).name : "Spengler Cup fan"} />}
            onSaved={(next) => { setProfile(next); if (signedIn) setTeamChosen(true); }}>
            <section className="profile-team-points" aria-labelledby="profile-team-points-heading">
              <header className="profile-team-points-heading">
                <h2 id="profile-team-points-heading" className="display">Your points</h2>
                <Link to={signedIn ? "/challenges" : "/register?mode=login&next=%2Fchallenges"} className="pp-link">Ways to earn <span aria-hidden="true">→</span></Link>
              </header>
              <ProfilePointsPanel signedIn={signedIn} idPrefix="team-points" />
            </section>
          </ProfileTeamPanel>
          <section className="profile-team-levels" aria-label="Levels">
            <ProfileLevels idPrefix="team-points" />
          </section>
        </section>
        <section id="profile-knowledge-panel" role="tabpanel" aria-labelledby="profile-knowledge-tab" hidden={activeTab !== "knowledge"}>
          <KnowledgeLevelPage embedded profile={profile} onSaved={setProfile} />
        </section>
        <QuestFooter />
      </div>
    </FanQuestLayout>
  );
}
