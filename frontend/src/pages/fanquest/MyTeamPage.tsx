import FanQuestLayout from "../../components/FanQuestLayout";
import { useState, type ReactNode } from "react";
import { useNavigate } from "react-router";
import { CUP_LOGO, NEUTRAL_THEME, readFanProfile } from "../../lib/fanProfile";

const TEAM_CUP_MASCOT = "/images/mascots/cup_mascot5.png";

/**
 * Hitsch Fan Quest — My Team overview (frontend-only demo).
 *
 * - Team selection comes from the existing onboarding localStorage key.
 * - The 2026 groups come from the project brief.
 * - Replays and future livestreams are available in Match Center.
 * - There are deliberately no invented 2026 fixtures, player statistics, or fan points.
 *
 * Codex handles routes; this file is a standalone Page component.
 */

type TeamId = "hcd" | "scl" | "man" | "usc" | "fhc" | "ilv";
type IconName =
  | "home" | "trophy" | "chart" | "users" | "brain" | "info"
  | "arrow" | "calendar" | "clock" | "shield" | "play" | "check";

type Team = {
  id: TeamId;
  name: string;
  short: string;
  country: string;
  group: "Cattini" | "Torriani";
  page: string;
  sidebar: string;
  surface: string;
  surfaceRaised: string;
  accent: string;
  accentSoft: string;
};

// Same demo themes as the Leaderboard and Challenges pages, including the
// distinctly blue Mannheim and midnight-red USC variants.
const TEAMS: Record<TeamId, Team> = {
  hcd: { id: "hcd", name: "HC Davos", short: "HCD", country: "Switzerland", group: "Cattini", page: "#07162D", sidebar: "#081B33", surface: "#102B4B", surfaceRaised: "#18395B", accent: "#E6B93D", accentSoft: "#4CCDDD" },
  scl: { id: "scl", name: "SCL Tigers", short: "SCL", country: "Switzerland", group: "Torriani", page: "#20161B", sidebar: "#2B1820", surface: "#40222C", surfaceRaised: "#552C35", accent: "#F5C849", accentSoft: "#FF7886" },
  man: { id: "man", name: "Adler Mannheim", short: "MAN", country: "Germany", group: "Torriani", page: "#071D38", sidebar: "#0A305A", surface: "#124A78", surfaceRaised: "#1D6090", accent: "#59D3E8", accentSoft: "#F07D86" },
  usc: { id: "usc", name: "U.S. Collegiate Selects", short: "USC", country: "United States", group: "Cattini", page: "#171528", sidebar: "#241D3A", surface: "#352943", surfaceRaised: "#473556", accent: "#F16A71", accentSoft: "#A8C9FF" },
  fhc: { id: "fhc", name: "Frölunda HC", short: "FHC", country: "Sweden", group: "Cattini", page: "#10271F", sidebar: "#123227", surface: "#204637", surfaceRaised: "#2A5846", accent: "#F17679", accentSoft: "#9ADEB4" },
  ilv: { id: "ilv", name: "Ilves Tampere", short: "ILV", country: "Finland", group: "Torriani", page: "#14251F", sidebar: "#193427", surface: "#294835", surfaceRaised: "#345841", accent: "#F0C94C", accentSoft: "#9FE2A5" },
};

const TEAM_ORDER: TeamId[] = ["hcd", "fhc", "usc", "scl", "man", "ilv"];

function Icon({ name, size = 20 }: { name: IconName; size?: number }) {
  const paths: Record<IconName, ReactNode> = {
    home: <><path d="m3 11 9-8 9 8" /><path d="M5 10v11h14V10M9 21v-7h6v7" /></>,
    trophy: <><path d="M8 4h8v7a4 4 0 0 1-8 0V4Z" /><path d="M8 6H4v3a4 4 0 0 0 4 4M16 6h4v3a4 4 0 0 1-4 4M12 15v5M8 22h8" /></>,
    chart: <><path d="M4 20v-7h3v7M10 20V9h3v11M16 20V4h3v16" /></>,
    users: <><circle cx="9" cy="8" r="3" /><path d="M3 21v-2a6 6 0 0 1 12 0v2M17 5a3 3 0 0 1 0 6M18 14a5 5 0 0 1 3 5v2" /></>,
    brain: <><path d="M12 18V5a3 3 0 0 0-5.7-1.3A4 4 0 0 0 4 10a4 4 0 0 0 1 7.6A3.5 3.5 0 0 0 12 18ZM12 18V5a3 3 0 0 1 5.7-1.3A4 4 0 0 1 20 10a4 4 0 0 1-1 7.6A3.5 3.5 0 0 1 12 18Z" /></>,
    info: <><circle cx="12" cy="12" r="9" /><path d="M12 11v5M12 7h.01" /></>,
    arrow: <><path d="M4 12h16m-6-6 6 6-6 6" /></>,
    calendar: <><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M7 3v4M17 3v4M3 10h18" /></>,
    clock: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>,
    shield: <><path d="M12 2 4 5v6c0 5 3.5 8.5 8 11 4.5-2.5 8-6 8-11V5l-8-3Z" /><path d="m8 12 3 3 5-6" /></>,
    play: <path d="m8 5 11 7-11 7V5Z" />,
    check: <path d="m5 12 4 4L19 6" />,
  };
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {paths[name]}
    </svg>
  );
}

const logo = (id: TeamId | null) => id ? `/images/logos/${id}_logo.png` : CUP_LOGO;

export default function MyTeamPage({ embedded = false }: { embedded?: boolean }) {
  const navigate = useNavigate();
  const [profile] = useState(readFanProfile);

  const teamId = profile.team;
  const team = teamId ? TEAMS[teamId] : {
    ...NEUTRAL_THEME, id: null, short: "CUP", country: "", group: null,
  };
  const groupMembers = TEAM_ORDER.map((id) => TEAMS[id])
    .filter((member) => member.group === team.group)
    .sort((a, b) => Number(b.id === teamId) - Number(a.id === teamId));
  const otherGroup = team.group === "Cattini" ? "Torriani" : team.group === "Torriani" ? "Cattini" : null;
  const otherGroupMembers = TEAM_ORDER.map((id) => TEAMS[id]).filter((member) => member.group === otherGroup);

  return (
    <FanQuestLayout profile={profile} pageId="my-team" pageTitle="Profile & Team" embedded={embedded}>
        <div className="fanquest-body stagger mx-auto max-w-[1180px] space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="tag text-[var(--accent-soft)]">YOUR FAN PROFILE · SPENGLER CUP 2026</p>
              <h2 className="fanquest-page-title display mt-2 text-3xl sm:text-4xl">{profile.nickname}</h2>
              <p className="mt-2 text-sm text-paper/75">Your profile and selected team.</p>
            </div>
            <span className="rounded-full border border-white/20 bg-[var(--surface)] px-3 py-2 text-xs font-semibold text-paper">Fan profile</span>
          </div>

          {/* Hero — Hitsch stays on the right across screen widths */}
          <section className="fan-glass grid min-h-[250px] grid-cols-[minmax(0,1fr)_minmax(95px,33%)] items-center overflow-hidden rounded-md border border-white/15 bg-[var(--surface)] sm:min-h-[300px]">
            <div className="relative z-10 min-w-0 px-4 py-6 sm:px-7 lg:px-9">
              <div className="mb-4 flex items-center gap-3">
                <div className="fanquest-team-mark flex shrink-0 items-center justify-center p-3">
                  <img src={logo(teamId)} alt={`${team.name} logo`} className="h-full w-full object-contain" />
                </div>
                <div className="min-w-0">
                  <p className="tag text-[var(--accent-soft)]">{teamId ? "Your chosen team" : "Spengler Cup"}</p>
                  <p className="mt-1 text-xl font-black leading-tight sm:text-3xl">{teamId ? team.name : "No team selected"}</p>
                </div>
              </div>
              <p className="text-sm font-medium text-paper">{teamId ? team.country : "Every fan is welcome."}</p>
              <p className="mt-2 max-w-md text-sm leading-relaxed text-paper/75">{teamId ? "Every Fan Quest challenge you play supports your team. Explore the player cards to get to know the players." : "Choose your nickname, team and knowledge level to make Fan Quest your own."}</p>
              <button type="button" onClick={() => navigate("/players")} className="mt-5 inline-flex min-h-11 items-center gap-2 rounded-md border border-white/20 bg-[var(--raised)] px-4 py-3 text-sm font-bold text-paper hover:brightness-110">
                View player cards <Icon name="users" size={18} />
              </button>
            </div>
            <div className="fanquest-mascot-stage">
              <img
                src={teamId ? `/images/mascots/${teamId}_mascot5.png` : TEAM_CUP_MASCOT}
                onError={(event) => {
                  const picture = event.currentTarget;
                  if (!picture.src.endsWith(TEAM_CUP_MASCOT)) {
                    picture.src = TEAM_CUP_MASCOT;
                  }
                }}
                alt={teamId ? `Hitsch wearing ${team.name} colours` : "Hitsch, the neutral Spengler Cup mascot"}
                className={teamId ? "" : "mix-blend-lighten"}
              />
            </div>
          </section>

          <div>
            {/* Group standings/roster is a fixed participant list, NOT a ranking */}
            <section className="fan-glass rounded-md border border-white/15 bg-[var(--surface)] p-4 sm:p-6">
              <div className="mb-4">
                <p className="tag text-[var(--accent-soft)]">{team.group ? `GROUP ${team.group.toUpperCase()}` : "SPENGLER CUP"}</p>
                <h3 className="mt-1 text-xl font-extrabold">{teamId ? "Your group" : "Choose your team"}</h3>
                <p className="mt-2 text-sm leading-relaxed text-paper/75">{teamId ? "All three teams in your 2026 group are listed here. Your team is highlighted." : "No team or group is assigned until your fan profile is complete."}</p>
              </div>
              <div className="space-y-3">
                {groupMembers.map((member) => (
                  <div key={member.id} className={`flex items-center gap-3 rounded-md border p-3 ${member.id === teamId ? "border-[#ff3158] bg-[var(--raised)] shadow-[0_0_6px_#ff3158,0_0_18px_#ff315866]" : "border-white/10 bg-black/10"}`}>
                    <img src={logo(member.id)} alt="" className="h-13 w-13 h-[52px] w-[52px] shrink-0 rounded-md bg-white p-1 object-contain" />
                    <div className="min-w-0 flex-1">
                      <p className="font-bold leading-snug">{member.name}</p>
                      <p className="mt-1 text-xs text-paper/75">{member.country}</p>
                    </div>
                    {member.id === teamId && <span className="rounded-full bg-[var(--accent)] px-2.5 py-1 text-[11px] font-extrabold text-ink">YOUR TEAM</span>}
                  </div>
                ))}
              </div>
              {otherGroup && (
                <details className="mt-5 rounded-md border border-white/15 bg-[var(--raised)]">
                  <summary className="cursor-pointer rounded-md px-4 py-3 text-sm font-bold text-paper marker:text-[var(--accent)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]">
                    <span className="mr-2 text-[var(--accent)]" aria-hidden="true">ⓘ</span>
                    See the other group · {otherGroup}
                  </summary>
                  <ul className="space-y-2 px-4 pb-4">
                    {otherGroupMembers.map((member) => (
                      <li key={member.id} className="flex items-center gap-3 rounded-md border border-white/10 bg-black/10 p-3">
                        <img src={logo(member.id)} alt="" className="h-[44px] w-[44px] shrink-0 rounded-md bg-white p-1 object-contain" />
                        <div>
                          <p className="font-bold leading-snug">{member.name}</p>
                          <p className="mt-1 text-xs text-paper/75">{member.country}</p>
                        </div>
                      </li>
                    ))}
                  </ul>
                </details>
              )}
            </section>
          </div>
        </div>
    </FanQuestLayout>
  );
}
