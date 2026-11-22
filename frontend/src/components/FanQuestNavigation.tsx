import { useLocation, useNavigate } from "react-router";
import { fanProfileDestination } from "../lib/fanProfileNavigation";
import { readFanProfile } from "../lib/fanProfile";

/** One menu and one icon set: top tabs on desktop, bottom tab bar on phones. */
export const NAV_ITEMS = [
  { label: "Home", path: "/home", icon: <><path d="m3 11 9-8 9 8" /><path d="M5 10v11h14V10M9 21v-7h6v7" /></> },
  { label: "Challenges", path: "/challenges", icon: <><path d="M8 4h8v7a4 4 0 0 1-8 0V4Z" /><path d="M8 6H4v3a4 4 0 0 0 4 4M16 6h4v3a4 4 0 0 1-4 4M12 15v5M8 22h8" /></> },
  { label: "Match", path: "/match-center", icon: <><rect x="3" y="4" width="18" height="14" rx="2" /><path d="m10 8 5 3-5 3V8ZM8 22h8M12 18v4" /></> },
  { label: "Ranking", path: "/challenges?tab=leaderboard", icon: <><path d="M6 20V10M12 20V4M18 20v-7" /></> },
  { label: "Profile", path: "/profile", icon: <><circle cx="12" cy="8" r="4" /><path d="M5 21v-2a7 7 0 0 1 14 0v2" /></> },
] as const;

/** The tab a path belongs to; Ranking lives on /challenges?tab=leaderboard. */
export function activeNavPath(pathname: string, search: string) {
  if (pathname === "/challenges" && new URLSearchParams(search).get("tab") === "leaderboard") return "/challenges?tab=leaderboard";
  if (pathname.startsWith("/challenges")) return "/challenges";
  if (pathname === "/schedule" || pathname === "/players") return "/match-center";
  return NAV_ITEMS.find((item) => item.path === pathname)?.path ?? null;
}

export default function FanQuestNavigation({ mobile = false }: { mobile?: boolean }) {
  const { pathname, search } = useLocation();
  const navigate = useNavigate();
  const profile = readFanProfile();
  const current = activeNavPath(pathname, search);
  return <nav aria-label="Main navigation" className={mobile ? "rd-tabbar" : "rd-nav"}>
    {NAV_ITEMS.map(({ label, path, icon }) => {
      const destination = path === "/profile" ? fanProfileDestination(profile) : path;
      return <button key={path} type="button" aria-current={current === path ? "page" : undefined} onClick={() => navigate(destination)}>
        {mobile && <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{icon}</svg>}
        <span>{label}</span>
      </button>;
    })}
  </nav>;
}
