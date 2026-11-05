import { FillText } from "../../components/Motion";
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

export default function MyTeamPage() {
  const navigate = useNavigate();
  const [profile] = useState(readFanProfile);

  const teamId = profile.team;
  const team = teamId ? TEAMS[teamId] : {
    ...NEUTRAL_THEME, id: null, short: "CUP", country: "", group: null,
  };
  const groupMembers = TEAM_ORDER.map((id) => TEAMS[id]).filter((member) => member.group === team.group).sort((a, b) => Number(b.id === teamId) - Number(a.id === teamId));

  return (
    <FanQuestLayout profile={profile} pageId="my-team" pageTitle="My Team">
        <div className="fanquest-body stagger mx-auto max-w-[1180px] space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="tag text-[var(--accent-soft)]">{teamId ? "YOUR TEAM · SPENGLER CUP 2026" : "SPENGLER CUP · NEUTRAL MODE"}</p>
              <h2 className="fanquest-page-title display mt-2 text-3xl sm:text-4xl">{teamId ? <><span>Proud</span>{" "}<FillText outline>to back</FillText>{" "}<span className="headline-accent">{team.short}.</span></> : <><span>Your</span>{" "}<FillText outline>colours.</FillText>{" "}<span className="headline-accent">Your choice.</span></>}</h2>
              <p className="mt-2 text-sm text-paper/75">Follow your team, discover the tournament and explore what lies behind the game.</p>
            </div>
            <span className="rounded-full border border-white/20 bg-[var(--surface)] px-3 py-2 text-xs font-semibold text-paper">2026 tournament preview</span>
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
              <p className="text-sm font-medium text-paper">{teamId ? `${team.country} · Group ${team.group}` : "Every fan is welcome."}</p>
              <p className="mt-2 max-w-md text-sm leading-relaxed text-paper/75">{teamId ? "Your team selection is saved for this demo. Support them by taking part in Fan Quest challenges." : "Choose your nickname, team and knowledge level to make Fan Quest your own."}</p>
              <button type="button" onClick={() => navigate(teamId ? "/challenges?tab=leaderboard" : "/onboarding/nickname")} className="mt-5 inline-flex min-h-11 items-center gap-2 rounded-md bg-[var(--accent)] px-4 py-3 text-sm font-extrabold text-ink hover:brightness-110 sm:px-6">
                {teamId ? "View Fan Duel" : "Set up your profile"} <Icon name="arrow" size={18} />
              </button>
              <button type="button" onClick={() => navigate("/players")} className="mt-3 inline-flex min-h-11 items-center gap-2 rounded-md border border-white/20 bg-[var(--raised)] px-4 py-3 text-sm font-bold text-paper hover:brightness-110 sm:ml-3">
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

          {/* Summary cards — dates intentionally have no invented kick-off times */}
          <div className="fanquest-stat-grid grid grid-cols-3 gap-2 sm:gap-4">
            <article className="fan-glass flex min-h-[155px] min-w-0 flex-col rounded-md border border-white/10 bg-[var(--surface)] p-2 text-paper [overflow-wrap:anywhere] sm:rounded-md sm:p-5">
              <div className="flex flex-col items-start gap-1 text-sm font-extrabold sm:flex-row sm:items-center sm:gap-2"><span className="shrink-0 text-volt"><Icon name="shield" /></span>Tournament group</div>
              <p className="mt-4 text-2xl font-black">{team.group ?? "—"}</p>
              <p className="mt-auto pt-2 text-sm leading-snug text-paper/70">{teamId ? "One of two groups in the 2026 tournament." : "Choose a team to see its tournament group."}</p>
            </article>
            <article className="fan-glass flex min-h-[155px] min-w-0 flex-col rounded-md border border-white/10 bg-[var(--surface)] p-2 text-paper [overflow-wrap:anywhere] sm:rounded-md sm:p-5">
              <div className="flex flex-col items-start gap-1 text-sm font-extrabold sm:flex-row sm:items-center sm:gap-2"><span className="shrink-0 text-volt"><Icon name="calendar" /></span>Tournament dates</div>
              <p className="mt-4 text-base leading-tight font-black sm:text-xl">26–31 Dec 2026</p>
              <p className="mt-auto pt-2 text-sm leading-snug text-paper/70">Exact team game times are not in this demo.</p>
            </article>
            <article className="fan-glass flex min-h-[155px] min-w-0 flex-col rounded-md border border-white/10 bg-[var(--surface)] p-2 text-paper [overflow-wrap:anywhere] sm:rounded-md sm:p-5">
              <div className="flex flex-col items-start gap-1 text-sm font-extrabold sm:flex-row sm:items-center sm:gap-2"><span className="shrink-0 text-volt"><Icon name="clock" /></span>Next match</div>
              <p className="mt-4 text-base leading-tight font-black sm:text-xl">To be announced</p>
              <p className="mt-auto pt-2 text-sm leading-snug text-paper/70">No simulated fixture is presented as real.</p>
            </article>
          </div>

          <div className="grid gap-4 xl:grid-cols-[1.25fr_0.75fr]">
            {/* Group standings/roster is a fixed participant list, NOT a ranking */}
            <section className="fan-glass rounded-md border border-white/15 bg-[var(--surface)] p-4 sm:p-6">
              <div className="mb-4">
                <p className="tag text-[var(--accent-soft)]">{team.group ? `GROUP ${team.group.toUpperCase()}` : "SPENGLER CUP"}</p>
                <h3 className="mt-1 text-xl font-extrabold">{teamId ? "Your group" : "Choose your team"}</h3>
                <p className="mt-2 text-sm leading-relaxed text-paper/75">{teamId ? "These three teams are in the same 2026 group. This is not a standings table." : "No team or group is assigned until your fan profile is complete."}</p>
              </div>
              <div className="space-y-3">
                {groupMembers.map((member) => (
                  <div key={member.id} className={`flex items-center gap-3 rounded-md border p-3 ${member.id === teamId ? "border-[var(--accent)] bg-[var(--raised)]" : "border-white/10 bg-black/10"}`}>
                    <img src={logo(member.id)} alt="" className="h-13 w-13 h-[52px] w-[52px] shrink-0 rounded-md bg-white p-1 object-contain" />
                    <div className="min-w-0 flex-1">
                      <p className="font-bold leading-snug">{member.name}</p>
                      <p className="mt-1 text-xs text-paper/75">{member.country}</p>
                    </div>
                    {member.id === teamId && <span className="rounded-full bg-[var(--accent)] px-2.5 py-1 text-[11px] font-extrabold text-ink">YOUR TEAM</span>}
                  </div>
                ))}
              </div>
            </section>

            <section className="fan-glass flex flex-col rounded-md border border-white/15 bg-[var(--surface)] p-4 sm:p-6">
              <p className="tag text-[var(--accent-soft)]">MATCH CENTER</p>
              <h3 className="mt-2 text-xl font-extrabold">See the game behind the score.</h3>
              <p className="mt-3 text-sm leading-relaxed text-paper/75">Follow recorded match action and explore the moments behind the result.</p>
              <div className="mt-4 space-y-3 rounded-md border border-white/10 bg-[var(--raised)] p-4">
                <div><p className="text-sm font-bold">Complete match replay</p><p className="mt-1 text-xs leading-relaxed text-paper/75">HC Davos vs. U.S. Collegiate Selects · 2025 historical replay, not a live 2026 match.</p></div>
                <div><p className="text-sm font-bold">Livestream · Not available yet</p><p className="mt-1 text-xs leading-relaxed text-paper/75">The future home of official broadcasts. No stream is available in this prototype.</p></div>
              </div>
              <button type="button" onClick={() => navigate("/match-center")} className="mt-4 inline-flex min-h-11 items-center justify-center gap-2 rounded-md bg-[var(--accent)] px-5 py-3 text-sm font-bold text-ink hover:brightness-110">
                Open Match Center <Icon name="play" size={18} />
              </button>
              <button type="button" onClick={() => navigate("/challenges")} className="mt-3 inline-flex min-h-11 items-center justify-center gap-2 rounded-md border border-white/20 bg-[var(--raised)] px-4 py-3 text-sm font-bold text-paper hover:brightness-110">
                Play during the breaks <Icon name="arrow" size={18} />
              </button>
            </section>
          </div>
        </div>
    </FanQuestLayout>
  );
}
