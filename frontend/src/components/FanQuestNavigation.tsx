import { useLocation, useNavigate } from "react-router";

/** One menu and one icon set for desktop and mobile. */
const ITEMS = [
  { label: "Home", path: "/home", icon: <><path d="m3 11 9-8 9 8" /><path d="M5 10v11h14V10M9 21v-7h6v7" /></> },
  { label: "Challenges", path: "/challenges", icon: <><path d="M8 4h8v7a4 4 0 0 1-8 0V4Z" /><path d="M8 6H4v3a4 4 0 0 0 4 4M16 6h4v3a4 4 0 0 1-4 4M12 15v5M8 22h8" /></> },
  { label: "Leaderboard", path: "/leaderboard", icon: <path d="M4 20v-7h3v7M10 20V9h3v11M16 20V4h3v16" /> },
  { label: "Match Center", path: "/match-center", icon: <><rect x="3" y="4" width="18" height="14" rx="2" /><path d="m10 8 5 3-5 3V8ZM8 22h8M12 18v4" /></> },
  { label: "My Team", path: "/my-team", icon: <><circle cx="9" cy="8" r="3" /><path d="M3 21v-2a6 6 0 0 1 12 0v2M17 5a3 3 0 0 1 0 6M18 14a5 5 0 0 1 3 5v2" /></> },
  { label: "Knowledge Level", path: "/knowledge-level", icon: <><path d="M12 18V5a3 3 0 0 0-5.7-1.3A4 4 0 0 0 4 10a4 4 0 0 0 1 7.6A3.5 3.5 0 0 0 12 18ZM12 18V5a3 3 0 0 1 5.7-1.3A4 4 0 0 1 20 10a4 4 0 0 1-1 7.6A3.5 3.5 0 0 1 12 18Z" /></> },
  { label: "About Fan Quest", path: "/about", icon: <><circle cx="12" cy="12" r="9" /><path d="M12 11v5M12 7h.01" /></> },
];

export default function FanQuestNavigation({ mobile = false }: { mobile?: boolean }) {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  return <nav aria-label="Main navigation" className={mobile
    ? "fanquest-mobile-nav fan-glass-nav fixed inset-x-0 bottom-0 z-50 grid grid-cols-7 gap-1 border-t border-white/10 bg-[var(--sidebar)] px-2 pt-2 pb-[calc(0.5rem_+_env(safe-area-inset-bottom))] shadow-[0_-8px_24px_rgba(0,0,0,0.2)] lg:hidden"
    : "flex flex-col gap-1"}>
    {ITEMS.map(({ label, path, icon }) => {
      const active = pathname === path || (path === "/challenges" && pathname.startsWith("/challenges/"));
      return <button key={path} type="button" title={label} aria-current={active ? "page" : undefined} onClick={() => navigate(path)} className={`flex min-h-12 min-w-0 items-center justify-center border-l-2 p-2 transition-colors lg:justify-start lg:gap-3 lg:px-4 lg:py-3 lg:text-left ${active ? "border-[var(--accent)] bg-[var(--surface)] text-paper" : "border-transparent text-paper/70 hover:bg-[var(--surface)] hover:text-paper"}`}>
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{icon}</svg>
        <span className="sr-only lg:not-sr-only">{label}</span>
      </button>;
    })}
  </nav>;
}
