import { useState } from "react";
import { useLocation, useNavigate } from "react-router";
import type { FanProfile } from "../lib/fanProfile";
import { fanProfileDestination } from "../lib/fanProfileNavigation";
import BackToStart from "./BackToStart";

type Props = {
  profile: FanProfile;
  pageTitle?: string;
};

/** The existing demo notification and profile entry are shared by every main page. */
export default function FanQuestHeader({ profile, pageTitle }: Props) {
  const navigate = useNavigate();
  const location = useLocation();
  const [expanded, setExpanded] = useState(false);
  const destination = fanProfileDestination(profile);
  return <header className="fanquest-header">
    {pageTitle && <h1 className="sr-only">{pageTitle}</h1>}
    <div className="fanquest-brand">
      <img src="/images/background/mountain_white.png" alt="" className="fanquest-brand-mountain" />
      <p className="display fanquest-brand-name">Hitsch<span className="text-[var(--accent)]">.</span>Fan Quest</p>
    </div>
    <div className="fanquest-header-actions">
      <BackToStart />
      <button type="button" className="fanquest-notifications" aria-label="Notifications" aria-expanded={expanded} onClick={() => setExpanded((value) => !value)}>
        <svg width="25" height="25" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4" /></svg>
      </button>
      <button type="button" className="fanquest-profile-button" aria-label={profile.hasProfile ? `Open My Fan Pass for ${profile.nickname}` : "Set up your fan profile"} aria-current={profile.hasProfile && location.pathname + location.search === destination ? "page" : undefined} title={profile.hasProfile ? "My Fan Pass" : "Set up your fan profile"} onClick={() => navigate(destination)}>
        <svg width="25" height="25" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true"><circle cx="12" cy="8" r="4" /><path d="M5 21v-2a7 7 0 0 1 14 0v2" /></svg>
        {!profile.hasProfile && <span className="fanquest-profile-alert" aria-hidden="true">!</span>}
      </button>
      <img src="/images/background/spengler_cup_white.png" alt="Spengler Cup Davos" className="fanquest-cup-logo" />
    </div>
    {expanded && <p role="status" className="fanquest-header-notice">No notifications in this demo yet.</p>}
  </header>;
}
