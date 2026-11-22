import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { fanThemeStyle, getFanTheme } from "../lib/fanProfile";
import { Link, useLocation } from "react-router";
import type { FanProfile } from "../lib/fanProfile";
import FanQuestNavigation, { activeNavPath, NAV_ITEMS } from "./FanQuestNavigation";
import { OPEN_HITSCH } from "./HitschChat";
import { useFanProgress } from "../lib/fanPoints";
import { useSignedIn } from "../lib/useSignedIn";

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
/** "Break game alerts" in Profile settings; on unless the fan switched it off on this device. */
function breakAlertsOn() {
  try { return localStorage.getItem("hitsch-fan-quest.break-alerts") !== "off"; } catch { return true; }
}

export default function FanQuestHeader({ profile, pageTitle, notification: incoming }: Props) {
  const notification = incoming && breakAlertsOn() ? incoming : null;
  const location = useLocation();
  const [expanded, setExpanded] = useState(false);
  const bell = useRef<HTMLButtonElement>(null);
  const signedIn = useSignedIn();
  const { progress } = useFanProgress();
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
  const tab = NAV_ITEMS.find((item) => item.path === activeNavPath(location.pathname, location.search));
  const mobileTitle = !tab || tab.path === "/home" ? "Hitsch.Fan Quest" : tab.label;
  const points = progress?.total_points ?? 0;
  return <div className="rd-header-space"><header className="rd-header">
    {pageTitle && <h1 className="sr-only">{pageTitle}</h1>}
    <Link to="/home" className="rd-wordmark" aria-label="Hitsch Fan Quest, home">
      <span className="rd-wordmark-full">Hitsch<span className="rd-dot">.</span>Fan Quest</span>
      <span className={`rd-wordmark-page${mobileTitle === "Hitsch.Fan Quest" ? " is-brand" : ""}`} aria-hidden="true">{mobileTitle}</span>
    </Link>
    <FanQuestNavigation />
    <div className="rd-actions">
      <span className="rd-points" title={signedIn ? "Your points" : "Points are saved once you sign up"}>
        <svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="m12 2 3 6.9 7.5.7-5.7 5 1.7 7.4L12 18.3 5.5 22l1.7-7.4-5.7-5 7.5-.7z" /></svg>
        <span><span className="sr-only">Points: </span>{points}</span>
      </span>
      <button type="button" ref={bell} className="rd-icon-button" aria-label={unreadCount ? `Notifications (${unreadCount} unread)` : "Notifications"} aria-controls="header-notifications" aria-expanded={expanded} onClick={() => setExpanded((value) => !value)}>
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4" /></svg>
        {unreadCount > 0 && <span className="rd-unread" aria-hidden="true" />}
      </button>
      <button type="button" className="rd-hitsch" onClick={() => window.dispatchEvent(new Event(OPEN_HITSCH))} aria-label="Ask Hitsch">
        <img src="/images/mascots/chatbot.png" alt="" width={28} height={28} />
        <span>Ask Hitsch</span>
      </button>
    </div>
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
  </header><FanQuestNavigation mobile /></div>;
}
