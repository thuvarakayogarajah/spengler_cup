import { useState, type ReactNode } from "react";
import { useNavigate } from "react-router";
import { CUP_LOGO, CUP_MASCOT, NEUTRAL_THEME, fanMascot, fanThemeStyle, getFanTheme, readFanProfile } from "../../lib/fanProfile";

/**
 * Hitsch Fan Quest — My Team overview (frontend-only demo).
 *
 * - Team selection comes from the existing onboarding localStorage key.
 * - The 2026 groups come from the project brief.
 * - The ONLY match shown is explicitly labelled as the 2025 historical replay.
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
const MENU: { label: string; path: string; icon: IconName }[] = [
  { label: "Home", path: "/home", icon: "home" },
  { label: "Challenges", path: "/challenges", icon: "trophy" },
  { label: "Leaderboard", path: "/leaderboard", icon: "chart" },
  { label: "My Team", path: "/my-team", icon: "users" },
  { label: "Knowledge Level", path: "/knowledge-level", icon: "brain" },
  { label: "About Fan Quest", path: "/about", icon: "info" },
];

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
  const [showReplay, setShowReplay] = useState(false);

  const teamId = profile.team;
  const team = teamId ? TEAMS[teamId] : {
    ...NEUTRAL_THEME, id: null, short: "CUP", country: "", group: null,
  };
  const groupMembers = TEAM_ORDER.map((id) => TEAMS[id]).filter((member) => member.group === team.group);
  const isReplayParticipant = teamId === "hcd" || teamId === "usc";
  const themeStyle = fanThemeStyle(getFanTheme(teamId));

  const navItems = MENU.map((item) => {
    const active = item.label === "My Team";
    return (
      <button
        key={item.label}
        type="button"
        onClick={() => navigate(item.path)}
        aria-current={active ? "page" : undefined}
        className={`flex min-h-12 min-w-0 items-center justify-center border-l-2 p-2 font-mono text-xs uppercase tracking-[0.08em] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-paper lg:justify-start lg:gap-3 lg:px-4 lg:py-3 lg:text-left ${active ? "border-[var(--accent)] bg-[var(--surface)] text-paper" : "border-transparent text-paper/60 hover:bg-[var(--surface)] hover:text-paper"}`}
      >
        <Icon name={item.icon} size={20} /><span className="sr-only lg:not-sr-only">{item.label}</span>
      </button>
    );
  });

  return (
    <main data-team-theme={profile.team ?? undefined} style={themeStyle} className="min-h-svh grain bg-[var(--page)] text-paper lg:grid lg:grid-cols-[245px_minmax(0,1fr)]">
      {/* Sidebar — consistent with existing dashboard pages */}
      <aside className="fan-glass-nav sticky top-0 hidden h-svh flex-col overflow-y-auto border-r border-white/10 bg-[var(--sidebar)] px-4 py-7 lg:flex">
        <div className="mb-9 px-3">
          <img src="/images/background/mountain_white.png" alt="" className="h-12 w-28 object-contain object-left" />
          <p className="display mt-2 text-xl text-paper">Hitsch<span className="text-volt">.</span><br />Fan Quest</p>
        </div>
        <nav aria-label="Main navigation" className="flex flex-col gap-1">{navItems}</nav>
        <div className="fan-glass mt-auto border border-white/10 bg-[var(--surface)] p-3">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white/10 text-[var(--accent-soft)]"><Icon name="users" size={22} /></div>
            <div className="min-w-0">
              <p className="truncate text-sm font-bold">{profile.nickname}</p>
              <p className="mt-1 text-xs text-paper/75">Guest mode · {profile.level === "expert" ? "Expert" : "Beginner"}</p>
            </div>
          </div>
          <button type="button" onClick={() => navigate("/onboarding/nickname")} className="arrow-link mt-3 w-full justify-center rounded-full bg-volt px-3 py-2 text-xs text-ink hover:bg-volt-2">
            Register to play →
          </button>
        </div>
      </aside>

      {/* Main view */}
      <div className="min-w-0 px-4 pb-[calc(6rem_+_env(safe-area-inset-bottom))] pt-4 sm:px-6 lg:px-9 lg:pb-10 lg:pt-7 xl:px-12">
        <header className="mb-5 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="lg:hidden">
              <img src="/images/background/mountain_white.png" alt="" className="h-8 w-20 object-contain object-left" />
              <p className="text-base font-extrabold text-volt">Hitsch Fan Quest</p>
            </div>
            <div className="hidden lg:block">
              <p className="tag text-[var(--accent-soft)]">Spengler Cup Davos 2026</p>
              <h1 className="display mt-1 text-2xl">My Team</h1>
            </div>
          </div>
          <img src="/images/background/spengler_cup.png" alt="Spengler Cup Davos" className="h-12 w-12 object-contain sm:h-14 sm:w-14" />
        </header>
        <nav aria-label="Main navigation" className="fan-glass-nav fixed inset-x-0 bottom-0 z-50 grid grid-cols-6 gap-1 border-t border-white/15 bg-[var(--sidebar)] px-2 pt-2 pb-[calc(0.5rem_+_env(safe-area-inset-bottom))] shadow-[0_-8px_24px_rgba(0,0,0,0.2)] lg:hidden">{navItems}</nav>

        <div className="stagger mx-auto max-w-[1180px] space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="tag text-[var(--accent-soft)]">{teamId ? "YOUR TEAM · SPENGLER CUP 2026" : "SPENGLER CUP · NEUTRAL MODE"}</p>
              <h2 className="display mt-2 text-3xl sm:text-4xl">{teamId ? `Proud to back ${team.short}.` : "Your colours. Your choice."}</h2>
              <p className="mt-2 text-sm text-paper/75">Follow your team, discover the tournament and explore what lies behind the game.</p>
            </div>
            <span className="rounded-full border border-white/20 bg-[var(--surface)] px-3 py-2 text-xs font-semibold text-paper">2026 tournament preview</span>
          </div>

          {/* Hero — Hitsch stays on the right across screen widths */}
          <section className="fan-glass grid min-h-[250px] grid-cols-[minmax(0,1fr)_minmax(95px,33%)] items-center overflow-hidden rounded-md border border-white/15 bg-[var(--surface)] sm:min-h-[300px]">
            <div className="relative z-10 min-w-0 px-4 py-6 sm:px-7 lg:px-9">
              <div className="mb-4 flex items-center gap-3">
                <div className={`flex h-16 w-16 shrink-0 items-center justify-center rounded-md p-2 shadow-sm sm:h-20 sm:w-20 ${teamId ? "bg-white" : "bg-ink"}`}>
                  <img src={logo(teamId)} alt={`${team.name} logo`} className="h-full w-full object-contain" />
                </div>
                <div className="min-w-0">
                  <p className="tag text-[var(--accent-soft)]">{teamId ? "Your chosen team" : "Spengler Cup"}</p>
                  <p className="mt-1 text-xl font-black leading-tight sm:text-3xl">{teamId ? team.name : "No team selected"}</p>
                </div>
              </div>
              <p className="text-sm font-medium text-paper">{teamId ? `${team.country} · Group ${team.group}` : "Every fan is welcome."}</p>
              <p className="mt-2 max-w-md text-sm leading-relaxed text-paper/75">{teamId ? "Your team selection is saved for this demo. Support them by taking part in Fan Quest challenges." : "Choose your nickname, team and knowledge level to make Fan Quest your own."}</p>
              <button type="button" onClick={() => navigate(teamId ? "/leaderboard" : "/onboarding/nickname")} className="mt-5 inline-flex min-h-11 items-center gap-2 rounded-md bg-[var(--accent)] px-4 py-3 text-sm font-extrabold text-ink hover:brightness-110 sm:px-6">
                {teamId ? "View Fan Duel" : "Set up your profile"} <Icon name="arrow" size={18} />
              </button>
            </div>
            <div className="flex h-full min-w-0 items-end justify-center pr-1 pt-5 sm:pr-4">
              <img
                src={fanMascot(teamId)}
                onError={(event) => {
                  const picture = event.currentTarget;
                  if (!picture.src.endsWith(CUP_MASCOT)) {
                    picture.src = CUP_MASCOT;
                  }
                }}
                alt={teamId ? `Hitsch wearing ${team.name} colours` : "Hitsch, the neutral Spengler Cup mascot"}
                className={`max-h-[230px] w-full object-contain object-bottom sm:max-h-[290px] ${teamId ? "" : "mix-blend-lighten"}`}
              />
            </div>
          </section>

          {/* Summary cards — dates intentionally have no invented kick-off times */}
          <div className="grid grid-cols-3 gap-2 sm:gap-4">
            <article className="flex min-h-[155px] min-w-0 flex-col rounded-md border border-ink/10 bg-paper p-2 text-ink [overflow-wrap:anywhere] sm:rounded-md sm:p-5">
              <div className="flex flex-col items-start gap-1 text-sm font-extrabold sm:flex-row sm:items-center sm:gap-2"><span className="shrink-0 text-volt"><Icon name="shield" /></span>Tournament group</div>
              <p className="mt-4 text-2xl font-black">{team.group ?? "—"}</p>
              <p className="mt-auto pt-2 text-sm leading-snug text-ink/60">{teamId ? "One of two groups in the 2026 tournament." : "Choose a team to see its tournament group."}</p>
            </article>
            <article className="flex min-h-[155px] min-w-0 flex-col rounded-md border border-ink/10 bg-paper p-2 text-ink [overflow-wrap:anywhere] sm:rounded-md sm:p-5">
              <div className="flex flex-col items-start gap-1 text-sm font-extrabold sm:flex-row sm:items-center sm:gap-2"><span className="shrink-0 text-volt"><Icon name="calendar" /></span>Tournament dates</div>
              <p className="mt-4 text-base leading-tight font-black sm:text-xl">26–31 Dec 2026</p>
              <p className="mt-auto pt-2 text-sm leading-snug text-ink/60">Exact team game times are not in this demo.</p>
            </article>
            <article className="flex min-h-[155px] min-w-0 flex-col rounded-md border border-ink/10 bg-paper p-2 text-ink [overflow-wrap:anywhere] sm:rounded-md sm:p-5">
              <div className="flex flex-col items-start gap-1 text-sm font-extrabold sm:flex-row sm:items-center sm:gap-2"><span className="shrink-0 text-volt"><Icon name="clock" /></span>Next match</div>
              <p className="mt-4 text-base leading-tight font-black sm:text-xl">To be announced</p>
              <p className="mt-auto pt-2 text-sm leading-snug text-ink/60">No simulated fixture is presented as real.</p>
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
              <p className="tag text-[var(--accent-soft)]">FAN SUPPORT</p>
              <h3 className="mt-2 text-xl font-extrabold">Make your support count.</h3>
              <p className="mt-3 text-sm leading-relaxed text-paper/75">Fans from all six teams take part in challenges. The Fan Duel compares teams by average points per participating fan.</p>
              <div className="mt-6 rounded-md border border-white/10 bg-[var(--raised)] p-4">
                <p className="tag text-[var(--accent-soft)]">Your contribution</p>
                <p className="mt-2 text-xl font-black">Not available yet</p>
                <p className="mt-1 text-xs leading-relaxed text-paper/75">Individual scores and team standings are demo-only until a shared backend is connected.</p>
              </div>
              <button type="button" onClick={() => navigate("/challenges")} className="mt-auto inline-flex min-h-11 items-center justify-center gap-2 pt-5 text-sm font-bold text-[var(--accent)] hover:underline">
                Explore challenges <Icon name="arrow" size={18} />
              </button>
            </section>
          </div>

          {/* Historical sample match; never confuse it with a 2026 game */}
          <section className="rounded-md border border-ink/10 bg-paper p-5 text-ink sm:p-7">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="tag text-ink/60">HISTORICAL DATA SPOTLIGHT</p>
                <h3 className="mt-2 text-xl font-black sm:text-2xl">See the game behind the score.</h3>
                <p className="mt-2 max-w-2xl text-sm leading-relaxed text-ink/60">
                  This prototype uses a real game from 31 December 2025: HC Davos versus U.S. Collegiate Selects. It is a replay example for the 2026 fan experience, not a live 2026 result.
                </p>
              </div>
              <span className="rounded-md border border-ink/10 bg-paper px-3 py-2 text-xs font-bold text-ink/60">2025 REPLAY · NOT LIVE</span>
            </div>

            <div className="mt-5 flex flex-wrap items-center justify-center gap-3 rounded-md bg-paper px-4 py-5 sm:gap-7">
              <div className="flex items-center gap-3">
                <img src={logo("hcd")} alt="" className="h-12 w-12 object-contain sm:h-16 sm:w-16" />
                <span className="text-sm font-extrabold sm:text-base">HC Davos</span>
              </div>
              <span className="text-2xl font-black sm:text-3xl">6 : 3</span>
              <div className="flex items-center gap-3">
                <span className="text-right text-sm font-extrabold sm:text-base">U.S. Collegiate Selects</span>
                <img src={logo("usc")} alt="" className="h-12 w-12 object-contain sm:h-16 sm:w-16" />
              </div>
            </div>
            {teamId && !isReplayParticipant && (
              <p className="mt-3 rounded-md bg-paper p-3 text-xs font-semibold leading-relaxed text-ink/60">
                {team.name} was not one of the two teams in this replay. Match statistics here must not be attributed to your 2026 team.
              </p>
            )}
            <div className="mt-5 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => navigate("/replay")}
              className="inline-flex min-h-11 items-center gap-2 rounded-md bg-ink px-5 py-3 text-sm font-bold text-paper hover:bg-ink-3"
            >
              Open match replay <Icon name="play" size={18} />
            </button>
            <button
              type="button"
              aria-expanded={showReplay}
              onClick={() => setShowReplay((current) => !current)}
              className="inline-flex min-h-11 items-center gap-2 rounded-md bg-ink px-5 py-3 text-sm font-bold text-paper hover:bg-ink-3"
            >
              {showReplay ? "Hide key moment" : "Discover a key moment"} <Icon name={showReplay ? "check" : "play"} size={18} />
            </button>
            <button
              type="button"
              onClick={() => navigate("/players")}
              className="inline-flex min-h-11 items-center gap-2 rounded-md border border-ink/20 px-5 py-3 text-sm font-bold text-ink hover:bg-ink/5"
            >
              View player cards <Icon name="arrow" size={18} />
            </button>
            </div>
            {showReplay && (
              <div className="mt-4 rounded-md border border-ink/10 bg-white p-4 sm:p-5">
                <p className="text-sm font-extrabold">Power play, 1st period</p>
                <ol className="mt-3 space-y-3 text-sm leading-relaxed text-ink/60">
                  <li><strong>11:12:</strong> Aiden Fink receives a slashing penalty.</li>
                  <li><strong>11:15:</strong> Rasmus Asplund scores for HC Davos.</li>
                </ol>
                <p className="mt-3 text-xs leading-relaxed text-ink/60">The times and event descriptions come from the 2025 final example in the project documents. Further analytics require verified match data.</p>
              </div>
            )}
          </section>
        </div>
      </div>
    </main>
  );
}
