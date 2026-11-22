import type { CSSProperties } from "react";

export const TEAM_IDS = ["hcd", "scl", "man", "usc", "fhc", "ilv"] as const;
export type TeamId = (typeof TEAM_IDS)[number];
export const TEAM_GROUPS: { name: string; teams: readonly TeamId[] }[] = [
  { name: "Group Cattini", teams: ["hcd", "fhc", "usc"] },
  { name: "Group Torriani", teams: ["scl", "man", "ilv"] },
];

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

export type FanProfile = {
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
  accentDark?: string;
  glow?: string;
};


export const TEAM_THEMES: Record<TeamId, FanTheme> = {
  hcd: {
    name: "HC Davos",
    page: "#071B37",
    sidebar: "#0A2442EB",
    surface: "#12365FBD",
    surfaceRaised: "#204875E6",
    accent: "#FFD633",
    accentSoft: "#78B8FF",
    accentDark: "#215FB2",
    glow: "#258BFF",
  },

  scl: {
    name: "SCL Tigers",
    page: "#260D18",
    sidebar: "#32111FEB",
    surface: "#451B2CBD",
    surfaceRaised: "#592237E6",
    accent: "#FFD044",
    accentSoft: "#FF7B8C",
    accentDark: "#BF334C",
    glow: "#BF334C",
  },

  man: {
    name: "Adler Mannheim",
    page: "#071A2A",
    sidebar: "#0B2538EB",
    surface: "#10364CBD",
    surfaceRaised: "#17415DE6",
    accent: "#85BDFF",
    accentSoft: "#FF7B8C",
    accentDark: "#BF334C",
    glow: "#215FB2",
  },

  usc: {
    name: "U.S. Collegiate Selects",
    page: "#101938",
    sidebar: "#16234BEB",
    surface: "#222F60BD",
    surfaceRaised: "#303C74E6",
    accent: "#85BDFF",
    accentSoft: "#FF7B8C",
    accentDark: "#BF334C",
    glow: "#215FB2",
  },

  fhc: {
    name: "Frölunda HC",
    page: "#06241B",
    sidebar: "#0B3125EB",
    surface: "#123F30BD",
    surfaceRaised: "#18513CE6",
    accent: "#FF8991",
    accentSoft: "#83D6A3",
    accentDark: "#197444",
    glow: "#197444",
  },

  ilv: {
    name: "Ilves Tampere",
    page: "#11230F",
    sidebar: "#1A3018EB",
    surface: "#284425BD",
    surfaceRaised: "#34542BE6",
    accent: "#FFE03C",
    accentSoft: "#83D6A3",
    accentDark: "#197444",
    glow: "#197444",
  },
};


export const CUP_LOGO = "/images/background/spengler_cup_white.png";

export function fanMascot(team: TeamId | null) {
  return team ? `/images/mascots/${team}_mascot1.png` : CUP_MASCOT;
}

export function getFanTheme(team: TeamId | null): FanTheme {
  return team ? TEAM_THEMES[team] : NEUTRAL_THEME;
}

export function fanThemeStyle(teamTheme: FanTheme): CSSProperties {
  // One palette for every fan: the team shows in logos and names, not in page colours.
  const theme: FanTheme = { ...NEUTRAL_THEME, name: teamTheme.name };
  return {
    "--page": theme.page,
    "--sidebar": theme.sidebar,
    "--surface": theme.surface,
    "--raised": theme.surfaceRaised,
    "--accent": theme.accent,
    "--accent-soft": theme.accentSoft,
    "--accent-dark": theme.accentDark ?? theme.accent,
    "--accent-dark-ink": theme.accentDark ? "#ffffff" : "#111214",
    "--accent-tint": `color-mix(in srgb, ${theme.accent} 8%, transparent)`,
    "--color-volt": theme.accent,
    "--color-volt-2": `color-mix(in srgb, ${theme.accent} 88%, white)`,
    "--color-ice": theme.accentSoft,
    ...(theme.accentDark ? { "--color-flare": theme.accentDark, "--color-blue": theme.accentSoft } : {}),
    "--glow": theme.glow ?? theme.accentSoft,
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
