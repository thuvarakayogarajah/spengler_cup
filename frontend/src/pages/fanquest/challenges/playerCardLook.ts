import type { CSSProperties } from "react";
import { NEUTRAL_THEME, TEAM_IDS, TEAM_THEMES } from "../../../lib/fanProfile";

// Helpers behind the player-card look (PlayerCardKit.tsx): team colours and player names.

export type TeamLook = { logo: string | null; color: string; short: string; top: string; bottom: string; soft: string };

/** Logo, colours and short name of a team by its name; unknown teams get the cup look. */
export function teamLook(name: string | undefined): TeamLook {
  const id = TEAM_IDS.find((team) => TEAM_THEMES[team].name === name);
  if (!id) return { logo: null, color: NEUTRAL_THEME.accent, short: "CUP", top: NEUTRAL_THEME.surfaceRaised, bottom: NEUTRAL_THEME.page, soft: NEUTRAL_THEME.accentSoft };
  const theme = TEAM_THEMES[id];
  return { logo: `/images/logos/${id}_logo.png`, color: theme.accent, short: id.toUpperCase(), top: theme.surfaceRaised, bottom: theme.page, soft: theme.accentSoft };
}

/** CSS variables of the card frame in a team's colours. */
export function cardStyle(look: TeamLook): CSSProperties {
  return { "--card-top": look.top, "--card-bottom": look.bottom, "--card-accent": look.color, "--card-soft": look.soft } as CSSProperties;
}

const PLAYER_NAME = /^#(\d{1,2})\s+(.+)$/;

/** "#19 Adam Tambellini" (the events' player name) → number and name. */
export function parsePlayer(raw: string | null | undefined): { jersey: number | null; name: string | null } {
  const text = raw?.trim();
  if (!text) return { jersey: null, name: null };
  const match = PLAYER_NAME.exec(text);
  return match ? { jersey: Number(match[1]), name: match[2] } : { jersey: null, name: text };
}
