import { useEffect, useState, useSyncExternalStore, type KeyboardEvent } from "react";
import { useSearchParams } from "react-router";
import FanQuestLayout from "../../components/FanQuestLayout";
import QuestFooter from "../../components/QuestFooter";
import { fetchFan } from "../../lib/fanApi";
import { useCheckIns } from "../../lib/fanCheckIn";
import { useFanProgress } from "../../lib/fanPoints";
import { CUP_LOGO, TEAM_IDS, TEAM_THEMES, getFanTheme, readFanProfile } from "../../lib/fanProfile";
import { useSignedIn } from "../../lib/useSignedIn";
import KnowledgeLevelPage from "./KnowledgeLevelPage";
import ProfilePassPanel from "./ProfilePassPanel";
import ProfileTeamPanel, { TeamConfirmForm } from "./ProfileTeamPanel";
import "./FanPassPage.css";

const TABS = ["team", "knowledge", "pass"] as const;
type ProfileTab = typeof TABS[number];
const TAB_LABEL: Record<ProfileTab, string> = { team: "Team", knowledge: "Knowledge", pass: "Pass" };

// Desktop shows every section on one page; phones split them into tabs.
const WIDE = "(min-width: 1024px)";
function subscribeWide(onChange: () => void) {
  const query = window.matchMedia(WIDE);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}
const useWide = () => useSyncExternalStore(subscribeWide, () => window.matchMedia(WIDE).matches, () => true);

/** Profile: identity, tournament pass, hockey knowledge, team and settings. */
export default function FanPassPage() {
  const [profile, setProfile] = useState(readFanProfile);
  // False for a new Google account: it picks nickname and team once before the team is fixed.
  const [teamChosen, setTeamChosen] = useState(true);
  const [searchParams, setSearchParams] = useSearchParams();
  const signedIn = useSignedIn();
  // Challenge points from the account plus daily check-ins kept on this device.
  const points = (useFanProgress().progress?.total_points ?? 0) + useCheckIns().points;
  const wide = useWide();
  const requested = searchParams.get("tab");
  const activeTab: ProfileTab = TABS.find((tab) => tab === requested) ?? "team";
  const teamName = profile.team ? getFanTheme(profile.team).name : null;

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

  function selectTab(tab: ProfileTab) {
    // Keep a linked stamp (?stamp=) only while the Pass tab stays open.
    const next = new URLSearchParams(searchParams);
    next.set("tab", tab);
    if (tab !== "pass") next.delete("stamp");
    setSearchParams(next, { replace: true });
  }

  function handleTabKeys(event: KeyboardEvent<HTMLButtonElement>) {
    if (!["Home", "End", "ArrowLeft", "ArrowRight"].includes(event.key)) return;
    event.preventDefault();
    const index = TABS.indexOf(activeTab);
    const nextIndex = event.key === "Home" ? 0 : event.key === "End" ? TABS.length - 1 : (index + (event.key === "ArrowRight" ? 1 : TABS.length - 1)) % TABS.length;
    selectTab(TABS[nextIndex]);
    event.currentTarget.parentElement?.querySelectorAll<HTMLButtonElement>('[role="tab"]')[nextIndex]?.focus();
  }

  // On phones each section is a tab panel; on desktop all of them are plain sections.
  const panel = (tab: ProfileTab) => wide
    ? { "data-section": tab }
    : { id: `profile-${tab}-panel`, role: "tabpanel", "aria-labelledby": `profile-${tab}-tab`, hidden: activeTab !== tab, "data-section": tab };

  return (
    <FanQuestLayout profile={profile} pageId="fan-pass">
      <div className="rd-page">
        <div className="pf">
          <header className="pf-identity">
            <span className="pf-avatar"><img src={profile.team ? `/images/logos/${profile.team}_logo.png` : CUP_LOGO} alt="" /></span>
            <div className="pf-identity-text">
              <h1 className="pf-name"><span className="sr-only">Profile of </span>{profile.nickname}</h1>
              <p className="rd-sub">{points} points{teamName ? ` · ${teamName} fan` : ""}</p>
            </div>
          </header>

          {signedIn && !teamChosen && <TeamConfirmForm profile={profile} onSaved={(next) => { setProfile(next); setTeamChosen(true); }} />}

          {!wide && <div className="rd-tabs pf-tabs" role="tablist" aria-label="Profile sections">
            {TABS.map((tab) => <button type="button" key={tab} role="tab" id={`profile-${tab}-tab`} aria-controls={`profile-${tab}-panel`} aria-selected={activeTab === tab}
              tabIndex={activeTab === tab ? 0 : -1} onClick={() => selectTab(tab)} onKeyDown={handleTabKeys}>{TAB_LABEL[tab]}</button>)}
          </div>}

          <div className="pf-main">
            <section {...panel("pass")} aria-label={wide ? "Tournament pass" : undefined}>
              <ProfilePassPanel team={profile.team} teamName={teamName ?? "Spengler Cup fan"} />
            </section>
            <section {...panel("knowledge")} className="pf-knowledge" aria-labelledby={wide ? "pf-knowledge-title" : `profile-knowledge-tab`}>
              {wide && <h2 id="pf-knowledge-title" className="rd-section-title">Hockey knowledge</h2>}
              <KnowledgeLevelPage embedded profile={profile} onSaved={setProfile} />
            </section>
          </div>
          <aside {...panel("team")} className="pf-side" aria-label={wide ? "Team and settings" : undefined}>
            <ProfileTeamPanel profile={profile} signedIn={signedIn} onSaved={setProfile} />
          </aside>
        </div>
      </div>
      <QuestFooter />
    </FanQuestLayout>
  );
}
