import type { TeamSide } from "./api";

export function replayTeamColors(name: string, side: TeamSide) {
  const normalized = name.trim().toLowerCase();
  if (normalized === "hc davos") return { fill: "#1465b8", trim: "#facb0e" };
  if (["u.s. collegiate selects", "us collegiate selects", "usc"].includes(normalized)) {
    return { fill: "#b63851", trim: "#fff" };
  }
  return { fill: side === "Home" ? "#1465b8" : "#b63851", trim: "#fff" };
}
