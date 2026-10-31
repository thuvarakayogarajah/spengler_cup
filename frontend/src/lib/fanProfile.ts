import type { CSSProperties } from "react";

export const TEAM_IDS = ["hcd", "scl", "man", "usc", "fhc", "ilv"] as const;
export type TeamId = (typeof TEAM_IDS)[number];

export const CUP_MASCOT = "/images/mascots/cup_mascot1.png";
export const NEUTRAL_THEME = {
  name: "Spengler Cup",
  page: "#111214",
  sidebar: "#111214",
  surface: "#1b1c1f",
  surfaceRaised: "#26282c",
  accent: "#facb0e",
  accentSoft: "#78bae6",
};

export function isTeamId(value: string | null): value is TeamId {
  return TEAM_IDS.some((team) => team === value);
}

export type KnowledgeLevel = "beginner" | "expert";

type FanProfile = {
  team: TeamId | null;
  nickname: string;
  level: KnowledgeLevel;
  hasProfile: boolean;
};

export function readFanProfile(storage?: Pick<Storage, "getItem">): FanProfile {
  const guest: FanProfile = {
    team: null, nickname: "Guest fan", level: "beginner", hasProfile: false,
  };
  try {
    const source = storage ?? window.localStorage;
    const nickname = source.getItem("hitsch-fan-quest.nickname")?.trim() ?? "";
    const team = source.getItem("hitsch-fan-quest.team");
    const level = source.getItem("hitsch-fan-quest.level");
    if (!nickname || !isTeamId(team) || (level !== "beginner" && level !== "expert")) {
      return guest;
    }
    // A complete demo profile enables team styling; this is not account authentication.
    return { nickname, team, level, hasProfile: true };
  } catch {
    // Browsers with storage blocked can still explore the neutral home page.
    return guest;
  }
}

export type FanTheme = {
  name: string;
  page: string;
  sidebar: string;
  surface: string;
  surfaceRaised: string;
  accent: string;
  accentSoft: string;
};

export const TEAM_THEMES: Record<TeamId, FanTheme> = {
  hcd: {
    name: "HC Davos",
    page: "#07162D",
    sidebar: "#081B33",
    surface: "#102B4B",
    surfaceRaised: "#18395B",
    accent: "#E6B93D",
    accentSoft: "#4CCDDD",
  },
  scl: {
    name: "SCL Tigers",
    page: "#20161B",
    sidebar: "#2B1820",
    surface: "#40222C",
    surfaceRaised: "#552C35",
    accent: "#F5C849",
    accentSoft: "#FF7886",
  },
  man: {
    name: "Adler Mannheim",
    page: "#071D38",
    sidebar: "#0A305A",
    surface: "#124A78",
    surfaceRaised: "#1D6090",
    accent: "#59D3E8",
    accentSoft: "#F07D86",
  },
  usc: {
    name: "U.S. Collegiate Selects",
    page: "#171528",
    sidebar: "#241D3A",
    surface: "#352943",
    surfaceRaised: "#473556",
    accent: "#F16A71",
    accentSoft: "#A8C9FF",
  },
  fhc: {
    name: "Frölunda HC",
    page: "#10271F",
    sidebar: "#123227",
    surface: "#204637",
    surfaceRaised: "#2A5846",
    accent: "#F17679",
    accentSoft: "#9ADEB4",
  },
  ilv: {
    name: "Ilves Tampere",
    page: "#14251F",
    sidebar: "#193427",
    surface: "#294835",
    surfaceRaised: "#345841",
    accent: "#F0C94C",
    accentSoft: "#9FE2A5",
  },
};

export const CUP_LOGO = "/images/background/spengler_cup.png";

export function fanMascot(team: TeamId | null) {
  return team ? `/images/mascots/${team}_mascot1.png` : CUP_MASCOT;
}

export function getFanTheme(team: TeamId | null): FanTheme {
  return team ? TEAM_THEMES[team] : NEUTRAL_THEME;
}

export function fanThemeStyle(theme: FanTheme): CSSProperties {
  return {
    "--page": theme.page,
    "--sidebar": theme.sidebar,
    "--surface": theme.surface,
    "--raised": theme.surfaceRaised,
    "--accent": theme.accent,
    "--accent-soft": theme.accentSoft,
  } as CSSProperties;
}
