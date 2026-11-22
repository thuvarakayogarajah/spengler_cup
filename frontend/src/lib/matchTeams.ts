import { TEAM_IDS, TEAM_THEMES, type TeamId } from "./fanProfile";

/** Short display names used in the schedule and the Match Center. */
export const TEAM_SHORT_NAMES: Record<TeamId, string> = {
  hcd: "Davos", scl: "SCL Tigers", man: "Mannheim", usc: "US Selects", fhc: "Frölunda", ilv: "Ilves",
};

/** Resolve a team name from the replay data or the schedule to a known tournament team. */
export function teamIdFor(name: string): TeamId | null {
  const normalized = name.trim().toLowerCase();
  const known = TEAM_IDS.find((id) => id === normalized || TEAM_THEMES[id].name.toLowerCase() === normalized
    || TEAM_SHORT_NAMES[id].toLowerCase() === normalized);
  if (known) return known;
  return ["us collegiate selects", "u.s. collegiate selects"].includes(normalized) ? "usc" : null;
}

/** "HC Davos" → "HCD" on phones; unknown teams keep their first letters. */
export function teamCodeFor(name: string) {
  const id = teamIdFor(name);
  if (id) return id.toUpperCase();
  return name.split(/\s+/).map((word) => word[0] ?? "").join("").slice(0, 3).toUpperCase() || name;
}

export function teamDisplayName(name: string) {
  const id = teamIdFor(name);
  return id === "usc" ? "US Selects" : id ? TEAM_THEMES[id].name : name;
}
