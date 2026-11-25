import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { fanThemeStyle, getFanTheme } from "../lib/fanProfile";
import { Link, useLocation, useNavigate } from "react-router";
import type { FanProfile } from "../lib/fanProfile";
import { fanProfileDestination } from "../lib/fanProfileNavigation";
import BackToStart from "./BackToStart";
import { motion, useReducedMotion } from "motion/react";
import EventBrandHeader from "./EventBrandHeader";
import EventCountdown from "./EventCountdown";
import FanQuestNavigation from "./FanQuestNavigation";
import { useSignedIn } from "../lib/useSignedIn";
import { HEADER_EASE, MOBILE_HEADER_QUERY, PHONE_HEADER, useCompactHeader, useMediaQuery } from "../lib/useCompactHeader";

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
  const signedIn = useSignedIn();
  const { compact, hidden: scrolledAway } = useCompactHeader();
  // Keyboard focus or the open notifications bring the bar back, so nothing focused is off screen.
  const [focused, setFocused] = useState(false);
  const hidden = scrolledAway && !focused && !expanded;
  const phone = useMediaQuery(MOBILE_HEADER_QUERY);
  const reduce = useReducedMotion();
  const [seen, setSeen] = useState<string[]>(() => {
    try { const saved: unknown = JSON.parse(sessionStorage.getItem("hitsch-fan-quest.read-notifications") ?? "[]"); return Array.isArray(saved) ? saved.filter((id): id is string => typeof id === "string") : []; }
    catch { return []; }
  });
  const guestNotice = !signedIn;
  const noticeIds = [
    ...(guestNotice ? ["registration"] : []),
    ...(notification?.items.map((item) => `${notification.sequence}:${item.phase}:${item.id}`) ?? []),
  ];
  const unreadCount = noticeIds.filter((id) => !seen.includes(id)).length;
  useEffect(() => {
    if (!expanded || !unreadCount) return;
    const next = [...new Set([...seen, ...noticeIds])];
    setSeen(next);
    try { sessionStorage.setItem("hitsch-fan-quest.read-notifications", JSON.stringify(next)); } catch { /* Reading still works when browser storage is blocked. */ }
  }, [expanded, unreadCount, seen, guestNotice, notification]);
  useEffect(() => {
    if (!expanded) return;
    const dismiss = (event: KeyboardEvent) => {
      if (event.key === "Escape") { setExpanded(false); bell.current?.focus({ preventScroll: true }); }
    };
    window.addEventListener("keydown", dismiss);
    return () => window.removeEventListener("keydown", dismiss);
  }, [expanded]);
  const destination = fanProfileDestination(profile);
  // Remounted at the breakpoint so Motion's inline phone sizes never reach the desktop layout.
  return <div className="quest-header-space"><motion.header key={phone ? "phone" : "desktop"} className="fanquest-header event-page-header" data-compact={compact || undefined} data-hidden={hidden || undefined}
    onFocus={() => setFocused(true)} onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) setFocused(false); }}
    initial={false} transition={{ duration: reduce ? 0 : 0.3, ease: [...HEADER_EASE] }} animate={phone ? { y: hidden ? "-100%" : "0%" } : undefined}>
    {pageTitle && <h1 className="sr-only">{pageTitle}</h1>}
    <EventBrandHeader aside={<FanQuestNavigation />} compact={compact} animate={phone} />
    <motion.div className="event-header-second-row" initial={false} transition={{ duration: reduce ? 0 : 0.28, ease: [...HEADER_EASE] }} animate={phone ? { height: PHONE_HEADER.secondRow[compact ? 1 : 0] } : undefined}>
      <div className="event-header-details">
        <span>Spengler Cup Davos · 26–31 Dec 2026</span>
        <span aria-hidden="true" className="event-header-divider">/</span>
        <Link to="/schedule" aria-current={location.pathname === "/schedule" ? "page" : undefined}>Match Schedule <span aria-hidden="true">↗</span></Link>
      </div>
      <div className="fanquest-header-actions">
        <EventCountdown />
        <BackToStart />
        <button type="button" ref={bell} className="fanquest-notifications" aria-label={unreadCount ? `Notifications (${unreadCount} unread)` : "Notifications"} aria-controls="header-notifications" aria-expanded={expanded} onClick={() => setExpanded((value) => !value)}>
          <svg width="25" height="25" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4" /></svg>
          {unreadCount > 0 && <span className="fanquest-notification-dot" aria-hidden="true" />}
        </button>
        <button type="button" className="fanquest-profile-button" aria-label={profile.hasProfile ? `Open My Fan Pass for ${profile.nickname}` : "Set up your fan profile"} aria-current={profile.hasProfile && location.pathname + location.search === destination ? "page" : undefined} title={profile.hasProfile ? "My Fan Pass" : "Set up your fan profile"} onClick={() => navigate(destination)}>
          <svg width="25" height="25" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true"><circle cx="12" cy="8" r="4" /><path d="M5 21v-2a7 7 0 0 1 14 0v2" /></svg>
          {!profile.hasProfile && <span className="fanquest-profile-alert" aria-hidden="true">!</span>}
        </button>
      </div>
    </motion.div>
    {notification && <p className="sr-only" role="status">{notification.title}. {notification.items.map((item) => item.title).join(", ")}</p>}
    {expanded && createPortal(<section style={fanThemeStyle(getFanTheme(profile.team))} data-team-theme={profile.team ?? undefined} id="header-notifications" aria-label="Challenge notifications" className="fanquest-header-notice challenge-notifications">
      <div className="challenge-notifications-heading"><h2>{notification?.title ?? "Notifications"}</h2><button type="button" aria-label="Dismiss notifications" onClick={() => { setExpanded(false); bell.current?.focus(); }}>×</button></div>
      {guestNotice && <div className="notification-registration">
        <strong>Your Fan Quest starts here</strong>
        <p>Create an account or log in to answer challenges, earn points and support your team.</p>
        <div><Link to={`/register?next=${encodeURIComponent(location.pathname + location.search)}`} onClick={() => setExpanded(false)}>Sign up</Link><Link to={`/register?mode=login&next=${encodeURIComponent(location.pathname + location.search)}`} onClick={() => setExpanded(false)}>Log in</Link></div>
      </div>}
      {notification?.items.length ? <>
        <p className="challenge-notifications-demo">SIMULATED MATCH PHASE · DEMO</p>
        <ul>{notification.items.map((item) => <li key={item.id}>
          <Link to={item.to} state={{ demoPhase: item.phase }} onClick={() => setExpanded(false)}>
            <span><strong>{item.title}</strong><small>{item.description}</small></span><span aria-hidden="true">→</span>
          </Link>
        </li>)}</ul>
      </> : !guestNotice && <p>No notifications in this demo yet.</p>}
    </section>, document.body)}
  </motion.header><FanQuestNavigation mobile /></div>;
}
