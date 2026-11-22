import { Link } from "react-router";
import "./MatchCenter.css";

const TABS = [
  { label: "Live & Replay", path: "/match-center" },
  { label: "Schedule", path: "/schedule" },
  { label: "Players", path: "/players" },
] as const;

/** Underline tabs inside Match. On the Match Center itself they show only on phones (the desktop side column has its own tabs). */
export default function MatchTabs({ current, phoneOnly = false }: { current: (typeof TABS)[number]["path"]; phoneOnly?: boolean }) {
  return <nav className={`rd-tabs mc-tabs${phoneOnly ? " is-phone-only" : ""}`} aria-label="Match sections">
    {TABS.map((tab) => <Link key={tab.path} to={tab.path} aria-current={tab.path === current ? "page" : undefined}>{tab.label}</Link>)}
  </nav>;
}
