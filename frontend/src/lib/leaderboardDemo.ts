import { TEAM_IDS, TEAM_THEMES, type TeamId } from "./fanProfile";

// Generated sample rankings for the UI demo; these are not account scores or live standings.
export type Fan = { id: string; nickname: string; points: number; team: TeamId };

// Keep the existing order: the demo data is deterministically based on this index.
export const TEAMS = TEAM_IDS.map((id) => ({
  ...TEAM_THEMES[id], id, short: id.toUpperCase(), logo: `/images/logos/${id}_logo.png`,
}));

// Deterministic sample activity, so every reload gives the same visual demo.
// No fictitious number is presented as an actual player statistic.
export const SAMPLE_FANS: Fan[] = TEAMS.flatMap((team, index) => {
  const base = [117, 100, 109, 114, 124, 96][index];
  const numberOfFans = 28 + index * 3;
  return Array.from({ length: numberOfFans }, (_, i) => ({
    id: `${team.id}-${i + 1}`,
    nickname: `${team.short}_PuckFan${String(i + 1).padStart(2, "0")}`,
    points: base + ((i * 17 + index * 13) % 41) - 20 + (i % 4) * 3,
    team: team.id,
  }));
});

export const STANDINGS = TEAMS.map((team) => {
  const fans = SAMPLE_FANS.filter((fan) => fan.team === team.id);
  const total = fans.reduce((sum, fan) => sum + fan.points, 0);
  return { team, fans, total, average: total / fans.length };
}).sort((a, b) => b.average - a.average);

