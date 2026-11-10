/** The 2026 Spengler Cup schedule, shared by the schedule page and the home dashboard. */
export type TeamKey =
  | "hcd"
  | "scl"
  | "man"
  | "usc"
  | "fhc"
  | "ilv"
  | "loser"
  | "winner"
  | "final"
  | "torriani"
  | "cattini";

export type TeamToken = {
  key: TeamKey;
  label: string;
};

export type Match = {
  dateLabel: string;
  date: string;
  time: string;
  gameNumber: string;
  left: TeamToken;
  right: TeamToken;
};

export const preliminaryMatches: Match[] = [
  {
    dateLabel: "Saturday",
    date: "26.12.2026",
    time: "15:10",
    gameNumber: "01",
    left: { key: "scl", label: "SCL Tigers" },
    right: { key: "man", label: "Adler Mannheim" },
  },
  {
    dateLabel: "Saturday",
    date: "26.12.2026",
    time: "20:15",
    gameNumber: "02",
    left: { key: "fhc", label: "Frölunda HC" },
    right: { key: "usc", label: "U.S. Collegiate Selects" },
  },
  {
    dateLabel: "Sunday",
    date: "27.12.2026",
    time: "15:10",
    gameNumber: "03",
    left: { key: "ilv", label: "Ilves Tampere" },
    right: { key: "loser", label: "Loser Game 1" },
  },
  {
    dateLabel: "Sunday",
    date: "27.12.2026",
    time: "20:15",
    gameNumber: "04",
    left: { key: "hcd", label: "HC Davos" },
    right: { key: "loser", label: "Loser Game 2" },
  },
  {
    dateLabel: "Monday",
    date: "28.12.2026",
    time: "15:10",
    gameNumber: "05",
    left: { key: "winner", label: "Winner Game 1" },
    right: { key: "ilv", label: "Ilves Tampere" },
  },
  {
    dateLabel: "Monday",
    date: "28.12.2026",
    time: "20:15",
    gameNumber: "06",
    left: { key: "winner", label: "Winner Game 2" },
    right: { key: "hcd", label: "HC Davos" },
  },
];

/** Start time of a match in Davos (CET), whatever the visitor's timezone. */
export function matchStart(match: Match): Date {
  const [day, month, year] = match.date.split(".");
  return new Date(`${year}-${month}-${day}T${match.time}:00+01:00`);
}
