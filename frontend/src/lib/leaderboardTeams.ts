import { TEAM_IDS, TEAM_THEMES, type TeamId } from "./fanProfile";

/** The teams of the tournament with their logo, for the team filter and the team ranking. */
export const TEAMS = TEAM_IDS.map((id) => ({
  ...TEAM_THEMES[id], id, short: id.toUpperCase(), logo: `/images/logos/${id}_logo.png`,
}));

/** The API names teams by their full name ("HC Davos"); the page by id ("hcd"). */
export function teamByName(name: string): (typeof TEAMS)[number] | undefined {
  return TEAMS.find((team) => team.name === name);
}

export type { TeamId };
