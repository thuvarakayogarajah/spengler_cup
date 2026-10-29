import type { PlayerStats } from "../../components/PlayerCard";

/**
 * FICTIONAL demo players for the Player Cards page.
 * Names and numbers are invented and NOT real team members; the stats are
 * generated deterministically so every reload shows the same cards.
 * Shown only while GET /api/v1/players returns no data.
 */

const ROSTERS: Record<string, [string, number][]> = {
  "HC Davos": [["Luca Bernasconi", 17], ["Nico Walser", 9], ["Jonas Caduff", 44], ["Reto Ambühl", 27], ["Mattia Pedrini", 71]],
  "U.S. Collegiate Selects": [["Tyler Brooks", 12], ["Ethan Caldwell", 8], ["Mason Whitaker", 21], ["Owen Gallagher", 5], ["Cole Ramsey", 33]],
  "SCL Tigers": [["Simon Lüthi", 19], ["Fabian Gerber", 7], ["Yannick Rüegg", 63], ["Dario Schenk", 24]],
  "Adler Mannheim": [["Lukas Brandt", 11], ["Felix Kowalski", 91], ["Max Lindner", 4], ["Tim Hauser", 28]],
  "Frölunda HC": [["Erik Lindqvist", 14], ["Oscar Nyberg", 22], ["Viktor Holm", 3], ["Axel Sandström", 39]],
  "Ilves Tampere": [["Aleksi Virtanen", 10], ["Juho Leinonen", 26], ["Eetu Mäkelä", 6], ["Otto Rantala", 88]],
};

export const DEMO_PLAYERS: PlayerStats[] = Object.entries(ROSTERS).flatMap(([team_name, roster], t) =>
  roster.map(([full_name, jersey_number], i) => {
    const shot_attempts = 2 + ((i * 5 + t * 3) % 8);
    const shots_on_goal = Math.ceil(shot_attempts * 0.6);
    const goals = (i + t) % 3 === 0 ? Math.min(2, shots_on_goal) : (i + t) % 3 === 1 ? 1 : 0;
    const assists = (i * 2 + t) % 3;
    return {
      player_id: `demo-${t}-${i}`,
      full_name,
      jersey_number,
      team_name,
      shot_attempts,
      shots_on_goal,
      goals,
      assists,
      points: goals + assists,
      xg_total: Math.round(shot_attempts * (0.07 + ((i + t) % 4) * 0.02) * 100) / 100,
    };
  })
).sort((a, b) => b.points - a.points || b.goals - a.goals || b.shots_on_goal - a.shots_on_goal || a.full_name.localeCompare(b.full_name));
