import { TEAM_IDS, TEAM_THEMES } from "../lib/fanProfile";

/** Resolve known tournament teams; keep an honest neutral mark for unknown teams. */
export default function ReplayTeamMark({ name }: { name: string }) {
  const normalized = name.trim().toLowerCase();
  const team = TEAM_IDS.find((id) => id === normalized || TEAM_THEMES[id].name.toLowerCase() === normalized)
    ?? (["us collegiate selects", "u.s. collegiate selects"].includes(normalized) ? "usc" : null);
  return team ? <img className="replay-team-logo" src={`/images/logos/${team}_logo.png`} alt="" /> : <span className="replay-team-placeholder" aria-hidden="true">◇</span>;
}
