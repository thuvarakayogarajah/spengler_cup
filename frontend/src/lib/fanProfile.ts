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
      // Knowledge level is freely selectable even before the team profile is complete.
      return { ...guest, level: level === "expert" ? "expert" : "beginner" };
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
  glow?: string;
};

export const TEAM_THEMES: Record<TeamId, FanTheme> = {
  hcd: {
    name: "HC Davos",
    page: "#090F1D",
    sidebar: "#0B1322EB",
    surface: "#111E32BD",
    surfaceRaised: "#1B2C43E6",
    accent: "#F4D032",
    accentSoft: "#93BBFF",
    glow: "#205FC4",
  },
  scl: {
    name: "SCL Tigers",
    page: "#170E13",
    sidebar: "#1A1116EB",
    surface: "#2B1922BD",
    surfaceRaised: "#3B2630E6",
    accent: "#F5C849",
    accentSoft: "#FF7886",
    glow: "#B72C49",
  },
  man: {
    name: "Adler Mannheim",
    page: "#09131D",
    sidebar: "#0D1925EB",
    surface: "#12283ABD",
    surfaceRaised: "#193B50E6",
    accent: "#F07881",
    accentSoft: "#8DBBFF",
    glow: "#1878AF",
  },
  usc: {
    name: "U.S. Collegiate Selects",
    page: "#100F18",
    sidebar: "#15131FEB",
    surface: "#242132BD",
    surfaceRaised: "#342C43E6",
    accent: "#F16A71",
    accentSoft: "#A8C9FF",
    glow: "#774454",
  },
  fhc: {
    name: "Frölunda HC",
    page: "#0A1512",
    sidebar: "#0D1B17EB",
    surface: "#142E24BD",
    surfaceRaised: "#214234E6",
    accent: "#F17679",
    accentSoft: "#9ADEB4",
    glow: "#217550",
  },
  ilv: {
    name: "Ilves Tampere",
    page: "#10170F",
    sidebar: "#152015EB",
    surface: "#243322BD",
    surfaceRaised: "#33452AE6",
    accent: "#F0C94C",
    accentSoft: "#9FE2A5",
    glow: "#647C34",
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
    "--accent-hover": theme.glow ? `color-mix(in srgb, ${theme.accent} 88%, white)` : "#ecebe6",
    "--theme-atmosphere": theme.glow
      ? `radial-gradient(ellipse at 88% 0%, ${theme.glow}38, transparent 62%), radial-gradient(ellipse at 12% 36%, ${theme.accent}0c, transparent 55%)`
      : "none",
    "--glass-sheen": "linear-gradient(145deg, #ffffff0a, #ffffff00 55%)",
    "--glass-shadow": "inset 0 1px 0 #ffffff0b, 0 18px 48px #00000024",
    "--glass-blur": "blur(14px) saturate(115%)",
    "--glass-border": theme.glow ? "#ffffff1f" : "#34363b",
    "--surface-opaque": theme.surface.slice(0, 7),
    "--sidebar-opaque": theme.sidebar.slice(0, 7),
  } as CSSProperties;
}
