import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { fanThemeStyle, getFanTheme } from "../lib/fanProfile";
import { Link, useLocation, useNavigate } from "react-router";
import type { FanProfile } from "../lib/fanProfile";
import { fanProfileDestination } from "../lib/fanProfileNavigation";
import BackToStart from "./BackToStart";
import EventBrandHeader from "./EventBrandHeader";

export type ChallengeNotification = {
  sequence: number;
  title: string;
  items: { id: string; title: string; description: string; to: string; phase: string }[];
};

type Props = {
  profile: FanProfile;
  pageTitle?: string;
  notification?: ChallengeNotification | null;
};

/** The existing demo notification and profile entry are shared by every main page. */
export default function FanQuestHeader({ profile, pageTitle, notification }: Props) {
  const navigate = useNavigate();
  const location = useLocation();
  const [expanded, setExpanded] = useState(false);
  const bell = useRef<HTMLButtonElement>(null);
  useEffect(() => { setExpanded(Boolean(notification)); }, [notification]);
  useEffect(() => {
    if (!expanded) return;
    const dismiss = (event: KeyboardEvent) => {
      if (event.key === "Escape") { setExpanded(false); bell.current?.focus({ preventScroll: true }); }
    };
    window.addEventListener("keydown", dismiss);
    return () => window.removeEventListener("keydown", dismiss);
  }, [expanded]);
  const destination = fanProfileDestination(profile);
  return <header className="fanquest-header event-page-header">
    {pageTitle && <h1 className="sr-only">{pageTitle}</h1>}
    <EventBrandHeader />
    <div className="event-header-second-row">
      <div className="event-header-details">
        <span>Spengler Cup Davos · 26–31 Dec 2026</span>
        <span aria-hidden="true" className="event-header-divider">/</span>
        <Link to="/schedule" aria-current={location.pathname === "/schedule" ? "page" : undefined}>Match Schedule <span aria-hidden="true">↗</span></Link>
      </div>
      <div className="fanquest-header-actions">
        <BackToStart />
        <button type="button" ref={bell} className="fanquest-notifications" aria-label={notification?.items.length ? `Notifications (${notification.items.length} available)` : "Notifications"} aria-controls="header-notifications" aria-expanded={expanded} onClick={() => setExpanded((value) => !value)}>
          <svg width="25" height="25" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4" /></svg>
          {Boolean(notification?.items.length) && <span className="fanquest-notification-count" aria-hidden="true">{notification?.items.length}</span>}
        </button>
        <button type="button" className="fanquest-profile-button" aria-label={profile.hasProfile ? `Open My Fan Pass for ${profile.nickname}` : "Set up your fan profile"} aria-current={profile.hasProfile && location.pathname + location.search === destination ? "page" : undefined} title={profile.hasProfile ? "My Fan Pass" : "Set up your fan profile"} onClick={() => navigate(destination)}>
          <svg width="25" height="25" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true"><circle cx="12" cy="8" r="4" /><path d="M5 21v-2a7 7 0 0 1 14 0v2" /></svg>
          {!profile.hasProfile && <span className="fanquest-profile-alert" aria-hidden="true">!</span>}
        </button>
      </div>
    </div>
    {notification && <p className="sr-only" role="status">{notification.title}. {notification.items.map((item) => item.title).join(", ")}</p>}
    {expanded && createPortal(<section style={fanThemeStyle(getFanTheme(profile.team))} data-team-theme={profile.team ?? undefined} id="header-notifications" aria-label="Challenge notifications" className="fanquest-header-notice challenge-notifications">
      <div className="challenge-notifications-heading"><h2>{notification?.title ?? "Notifications"}</h2><button type="button" aria-label="Dismiss notifications" onClick={() => { setExpanded(false); bell.current?.focus(); }}>×</button></div>
      {notification?.items.length ? <>
        <p className="challenge-notifications-demo">SIMULATED MATCH PHASE · DEMO</p>
        <ul>{notification.items.map((item) => <li key={item.id}>
          <Link to={item.to} state={{ demoPhase: item.phase }} onClick={() => setExpanded(false)}>
            <span><strong>{item.title}</strong><small>{item.description}</small></span><span aria-hidden="true">→</span>
          </Link>
        </li>)}</ul>
      </> : <p>No notifications in this demo yet.</p>}
    </section>, document.body)}
  </header>;
}
