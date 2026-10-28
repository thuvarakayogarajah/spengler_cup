import { useMemo, useState, type CSSProperties, type ReactNode } from "react";
import { useNavigate } from "react-router";

/**
 * Hitsch Fan Quest — Leaderboard overview (frontend demo).
 * All fans, scores, and ranks below are GENERATED DEMO DATA, NOT 2025 Wisehockey
 * match data, official Spengler Cup 2026 standings, or live player activity.
 * Replace SAMPLE_FANS / calculated rankings with verified server results later.
 */

type TeamId = "hcd" | "scl" | "man" | "usc" | "fhc" | "ilv";
type IconName = "home" | "trophy" | "chart" | "users" | "brain" | "info" | "arrow" | "star" | "shield";
type Team = {
  id: TeamId;
  name: string;
  short: string;
  page: string;
  sidebar: string;
  surface: string;
  surfaceRaised: string;
  accent: string;
  accentSoft: string;
  logo: string;
};
type Fan = { id: string; nickname: string; points: number; team: TeamId };

// Same colours and image paths used by the existing Hitsch pages.
// The Mannheim / USC palettes use the more distinctive updated variants.
const TEAMS: Team[] = [
  { id: "hcd", name: "HC Davos", short: "HCD", page: "#07162D", sidebar: "#081B33", surface: "#102B4B", surfaceRaised: "#18395B", accent: "#E6B93D", accentSoft: "#4CCDDD", logo: "/images/logos/hcd_logo.png" },
  { id: "scl", name: "SCL Tigers", short: "SCL", page: "#20161B", sidebar: "#2B1820", surface: "#40222C", surfaceRaised: "#552C35", accent: "#F5C849", accentSoft: "#FF7886", logo: "/images/logos/scl_logo.png" },
  { id: "man", name: "Adler Mannheim", short: "MAN", page: "#071D38", sidebar: "#0A305A", surface: "#124A78", surfaceRaised: "#1D6090", accent: "#59D3E8", accentSoft: "#F07D86", logo: "/images/logos/man_logo.png" },
  { id: "usc", name: "U.S. Collegiate Selects", short: "USC", page: "#171528", sidebar: "#241D3A", surface: "#352943", surfaceRaised: "#473556", accent: "#F16A71", accentSoft: "#A8C9FF", logo: "/images/logos/usc_logo.png" },
  { id: "fhc", name: "Frölunda HC", short: "FHC", page: "#10271F", sidebar: "#123227", surface: "#204637", surfaceRaised: "#2A5846", accent: "#F17679", accentSoft: "#9ADEB4", logo: "/images/logos/fhc_logo.png" },
  { id: "ilv", name: "Ilves Tampere", short: "ILV", page: "#14251F", sidebar: "#193427", surface: "#294835", surfaceRaised: "#345841", accent: "#F0C94C", accentSoft: "#9FE2A5", logo: "/images/logos/ilv_logo.png" },
];

const MENU: { label: string; path: string; icon: IconName }[] = [
  { label: "Home", path: "/home", icon: "home" },
  { label: "Challenges", path: "/challenges", icon: "trophy" },
  { label: "Leaderboard", path: "/leaderboard", icon: "chart" },
  { label: "My Team", path: "/my-team", icon: "users" },
  { label: "Knowledge Level", path: "/knowledge-level", icon: "brain" },
  { label: "About Fan Quest", path: "/about", icon: "info" },
];

function Icon({ name, size = 20 }: { name: IconName; size?: number }) {
  const drawings: Record<IconName, ReactNode> = {
    home: <><path d="m3 11 9-8 9 8"/><path d="M5 10v11h14V10M9 21v-7h6v7"/></>,
    trophy: <><path d="M8 4h8v7a4 4 0 0 1-8 0V4Z"/><path d="M8 6H4v3a4 4 0 0 0 4 4M16 6h4v3a4 4 0 0 1-4 4M12 15v5M8 22h8"/></>,
    chart: <><path d="M4 20v-7h3v7M10 20V9h3v11M16 20V4h3v16"/></>,
    users: <><circle cx="9" cy="8" r="3"/><path d="M3 21v-2a6 6 0 0 1 12 0v2M17 5a3 3 0 0 1 0 6M18 14a5 5 0 0 1 3 5v2"/></>,
    brain: <><path d="M12 18V5a3 3 0 0 0-5.7-1.3A4 4 0 0 0 4 10a4 4 0 0 0 1 7.6A3.5 3.5 0 0 0 12 18ZM12 18V5a3 3 0 0 1 5.7-1.3A4 4 0 0 1 20 10a4 4 0 0 1-1 7.6A3.5 3.5 0 0 1 12 18Z"/></>,
    info: <><circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 7h.01"/></>,
    arrow: <><path d="M4 12h16m-6-6 6 6-6 6"/></>,
    star: <path d="m12 2 3.1 6.4 7.1 1-5.1 5 .9 7-6-3.2-6.1 3.2 1.1-7-5.2-5 7.1-1L12 2Z"/>,
    shield: <><path d="M12 2 4 5v6c0 5 3.5 8.5 8 11 4.5-2.5 8-6 8-11V5l-8-3Z"/><path d="m8 12 3 3 5-6"/></>,
  };
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{drawings[name]}</svg>;
}

// Deterministic sample activity, so every reload gives the same visual demo.
// No fictitious number is presented as an actual player statistic.
const SAMPLE_FANS: Fan[] = TEAMS.flatMap((team, index) => {
  const base = [117, 100, 109, 114, 124, 96][index];
  const numberOfFans = 28 + index * 3;
  return Array.from({ length: numberOfFans }, (_, i) => ({
    id: `${team.id}-${i + 1}`,
    nickname: `${team.short}_PuckFan${String(i + 1).padStart(2, "0")}`,
    points: base + ((i * 17 + index * 13) % 41) - 20 + (i % 4) * 3,
    team: team.id,
  }));
});

const STANDINGS = TEAMS.map((team) => {
  const fans = SAMPLE_FANS.filter((fan) => fan.team === team.id);
  const total = fans.reduce((sum, fan) => sum + fan.points, 0);
  return { team, fans, total, average: total / fans.length };
}).sort((a, b) => b.average - a.average);

function formatPoints(points: number) {
  return points.toFixed(1);
}

export default function LeaderboardPage() {
  const navigate = useNavigate();
  const [profile] = useState(() => ({
    team: localStorage.getItem("hitsch-fan-quest.team") ?? "hcd",
    nickname: localStorage.getItem("hitsch-fan-quest.nickname")?.trim() || "Guest fan",
    level: localStorage.getItem("hitsch-fan-quest.level") || "beginner",
  }));
  const ownTeam = TEAMS.find((team) => team.id === profile.team) ?? TEAMS[0];
  const [fansTeam, setFansTeam] = useState<TeamId>(ownTeam.id);
  const theme = ownTeam;
  const cssTheme = {
    "--page": theme.page,
    "--sidebar": theme.sidebar,
    "--surface": theme.surface,
    "--raised": theme.surfaceRaised,
    "--accent": theme.accent,
    "--accent-soft": theme.accentSoft,
  } as CSSProperties;

  const ownPlace = STANDINGS.findIndex((entry) => entry.team.id === ownTeam.id) + 1;
  const maxAverage = STANDINGS[0].average;
  const topFans = useMemo(
    () => SAMPLE_FANS.filter((fan) => fan.team === fansTeam)
      .sort((a, b) => b.points - a.points || a.nickname.localeCompare(b.nickname))
      .slice(0, 20),
    [fansTeam]
  );
  const chosenRankingTeam = TEAMS.find((team) => team.id === fansTeam) ?? ownTeam;
  const totalDemoFans = SAMPLE_FANS.length;

  const navItems = MENU.map(({ label, icon, path }) => {
    const active = label === "Leaderboard";
    return (
      <button
        key={label}
        type="button"
        onClick={() => navigate(path)}
        aria-current={active ? "page" : undefined}
        className={`flex min-h-12 min-w-0 items-center justify-center border-l-2 p-2 font-mono text-xs uppercase tracking-[0.08em] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-paper lg:justify-start lg:gap-3 lg:px-4 lg:py-3 lg:text-left ${active ? "border-[var(--accent)] bg-[var(--surface)] text-paper" : "border-transparent text-paper/60 hover:bg-[var(--surface)] hover:text-paper"}`}
      >
        <Icon name={icon} size={20} /><span className="sr-only lg:not-sr-only">{label}</span>
      </button>
    );
  });

  return (
    <main style={cssTheme} className="min-h-svh grain bg-[var(--page)] text-paper lg:grid lg:grid-cols-[245px_minmax(0,1fr)]">
      {/* Desktop sidebar, matching the current Home Page */}
      <aside className="sticky top-0 hidden h-svh flex-col overflow-y-auto border-r border-white/10 bg-[var(--sidebar)] px-4 py-7 lg:flex">
        <div className="mb-9 px-3">
          <img src="/images/background/mountain_white.png" alt="" className="h-12 w-28 object-contain object-left" />
          <p className="display mt-2 text-xl text-paper">Hitsch<span className="text-volt">.</span><br />Fan Quest</p>
        </div>
        <nav aria-label="Main navigation" className="flex flex-col gap-1">{navItems}</nav>
        <div className="mt-auto border border-white/10 bg-[var(--surface)] p-3">
          <div className="flex items-center gap-3">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white/10 text-[var(--accent-soft)]"><Icon name="users" /></span>
            <div className="min-w-0">
              <p className="truncate text-sm font-bold">{profile.nickname}</p>
              <p className="mt-1 text-xs text-paper/75">Guest mode · {profile.level === "expert" ? "Expert" : "Beginner"}</p>
            </div>
          </div>
          <button type="button" onClick={() => navigate("/onboarding/nickname")} className="arrow-link mt-3 w-full justify-center rounded-full bg-volt px-3 py-2 text-xs text-ink hover:bg-volt-2">Register to play →</button>
        </div>
      </aside>

      {/* Content */}
      <div className="min-w-0 px-4 pb-[calc(6rem_+_env(safe-area-inset-bottom))] pt-4 sm:px-6 lg:px-9 lg:pb-10 lg:pt-7 xl:px-12">
        <header className="mb-5 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="lg:hidden">
              <img src="/images/background/mountain_white.png" alt="" className="h-8 w-20 object-contain object-left" />
              <p className="text-base font-extrabold text-volt">Hitsch Fan Quest</p>
            </div>
            <div className="hidden lg:block">
              <p className="tag text-[var(--accent-soft)]">Spengler Cup Davos 2026</p>
              <h1 className="display mt-1 text-2xl">Leaderboard</h1>
            </div>
          </div>
          <img src="/images/background/spengler_cup.png" alt="Spengler Cup Davos" className="h-12 w-12 object-contain sm:h-14 sm:w-14" />
        </header>

        <nav aria-label="Main navigation" className="fixed inset-x-0 bottom-0 z-50 grid grid-cols-6 gap-1 border-t border-white/15 bg-[var(--sidebar)] px-2 pt-2 pb-[calc(0.5rem_+_env(safe-area-inset-bottom))] shadow-[0_-8px_24px_rgba(0,0,0,0.2)] lg:hidden">{navItems}</nav>

        <div className="stagger mx-auto max-w-[1180px] space-y-5">
          {/* Explain provenance prominently and throughout the views */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="tag text-[var(--accent-soft)]">FAN DUEL · TEAM RANKINGS</p>
              <h2 className="display mt-2 text-3xl sm:text-4xl">Every fan counts.</h2>
              <p className="mt-2 max-w-xl text-sm leading-relaxed text-paper/75">Compete for your team. Every correct answer makes a difference.</p>
            </div>
            <span className="rounded-md border border-amber-300/40 bg-amber-100 px-3 py-2 text-xs font-extrabold tracking-wide text-ink/60">SIMULATED RANKINGS · DEMO DATA</span>
          </div>

          {/* At-a-glance */}
          <div className="grid grid-cols-3 gap-2 sm:gap-3">
            <article className="min-w-0 rounded-md border border-white/15 bg-[var(--surface)] p-2 [overflow-wrap:anywhere] sm:rounded-md sm:p-5">
              <p className="text-sm font-semibold text-paper/75">Leading fan team</p>
              <div className="mt-3 flex flex-col items-start gap-2 xl:flex-row xl:items-center xl:gap-3">
                <img src={STANDINGS[0].team.logo} alt="" className="h-10 w-10 shrink-0 rounded-md sm:h-14 sm:w-14 bg-white p-1 object-contain" />
                <div className="min-w-0"><p className="text-sm font-extrabold sm:text-base">{STANDINGS[0].team.name}</p><p className="mt-1 text-sm text-[var(--accent-soft)]">{formatPoints(STANDINGS[0].average)} avg pts</p></div>
              </div>
            </article>
            <article className="min-w-0 rounded-md border border-white/15 bg-[var(--surface)] p-2 [overflow-wrap:anywhere] sm:rounded-md sm:p-5">
              <p className="text-sm font-semibold text-paper/75">Your fan team</p>
              <div className="mt-3 flex flex-col items-start gap-2 xl:flex-row xl:items-center xl:gap-3">
                <img src={ownTeam.logo} alt="" className="h-10 w-10 shrink-0 rounded-md sm:h-14 sm:w-14 bg-white p-1 object-contain" />
                <div className="min-w-0"><p className="text-sm font-extrabold sm:text-base">{ownTeam.name}</p><p className="mt-1 text-sm text-[var(--accent-soft)]">#{ownPlace} in demo standings</p></div>
              </div>
            </article>
            <article className="min-w-0 rounded-md border border-white/15 bg-[var(--surface)] p-2 [overflow-wrap:anywhere] sm:rounded-md sm:p-5">
              <p className="text-sm font-semibold text-paper/75">Your player ranking</p>
              <p className="mt-4 text-lg leading-tight font-black sm:text-2xl">Not ranked</p>
              <p className="mt-1 text-sm text-paper/75">Guest profiles do not appear in the sample standings.</p>
            </article>
          </div>

          {/* Fair and transparently calculated team standings */}
          <section className="rounded-md border border-white/15 bg-[var(--surface)] p-4 sm:p-6" aria-labelledby="team-rank-heading">
            <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
              <div>
                <h3 id="team-rank-heading" className="text-xl font-extrabold">Fan Duel standings</h3>
                <p className="mt-1 text-sm leading-relaxed text-paper/75">Teams are ranked by <strong>average points per active fan</strong>, not by total fans.</p>
              </div>
              <span className="rounded-full bg-white/10 px-3 py-1.5 text-xs font-semibold text-paper">{totalDemoFans} simulated fans</span>
            </div>
            <div className="space-y-3">
              {STANDINGS.map(({ team, fans, average }, rank) => {
                const yourTeam = ownTeam.id === team.id;
                return (
                  <div key={team.id} className={`rounded-md border p-3 sm:p-4 ${yourTeam ? "border-[var(--accent)] bg-white/10" : "border-white/10 bg-black/10"}`}>
                    <div className="flex items-center gap-3">
                      <span className="w-7 shrink-0 text-center text-lg font-black text-paper">{rank + 1}</span>
                      <img src={team.logo} alt="" className="h-11 w-11 shrink-0 rounded-md bg-white p-1 object-contain sm:h-13 sm:w-13" />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-bold sm:text-base">{team.name} {yourTeam && <span className="ml-1 text-xs font-semibold text-[var(--accent)]">· YOUR TEAM</span>}</p>
                        <p className="mt-1 text-xs text-paper/75">{fans.length} simulated active fans</p>
                      </div>
                      <p className="shrink-0 text-right text-base font-black sm:text-lg">{formatPoints(average)}<span className="ml-1 text-xs font-medium text-paper/75">pts avg</span></p>
                    </div>
                    <div className="mt-3 h-2 overflow-hidden rounded-full bg-white/10" role="img" aria-label={`${team.name}: ${formatPoints(average)} average points`}>
                      <div className="grow-x h-full rounded-full" style={{ width: `${(average / maxAverage) * 100}%`, backgroundColor: team.accent, "--delay": `${200 + rank * 60}ms` } as CSSProperties} />
                    </div>
                  </div>
                );
              })}
            </div>
            <p className="mt-5 rounded-md border border-white/10 bg-[var(--raised)] px-4 py-3 text-xs leading-relaxed text-paper/75">
              <strong>How scoring works:</strong> add each participating fan's points, then divide by the number of active fans on that team. All example scores shown here are generated for UI testing; real rankings will require a backend.
            </p>
          </section>

          {/* Top 20 demo members on a selectable team */}
          <section className="rounded-md border border-white/15 bg-[var(--surface)] p-4 text-paper sm:p-6" aria-labelledby="top-fans-heading">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h3 id="top-fans-heading" className="text-xl font-extrabold">Top 20 fans</h3>
                <p className="mt-1 text-sm text-paper/75">Select a team to explore its example fan ranking.</p>
              </div>
              <span className="rounded-md border border-white/10 bg-white/5 px-3 py-2 text-xs font-bold text-paper/75">SAMPLE FAN ACCOUNTS</span>
            </div>
            <div className="mt-5 grid grid-cols-6 gap-1 sm:gap-2" role="group" aria-label="Select team for Top 20 fans">
              {TEAMS.map((team) => (
                <button
                  key={team.id}
                  type="button"
                  onClick={() => setFansTeam(team.id)}
                  aria-pressed={fansTeam === team.id}
                  aria-label={team.name}
                  title={team.name}
                  className={`flex min-h-11 min-w-0 flex-col items-center justify-center gap-1 rounded-md border px-0.5 py-2 text-xs font-bold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)] sm:flex-row sm:gap-2 sm:rounded-md sm:px-2 sm:text-sm ${fansTeam === team.id ? "border-[var(--accent)] bg-[var(--accent)] text-ink" : "border-white/15 bg-white/5 text-paper/75 hover:border-white/30 hover:bg-white/10"}`}
                >
                  <img src={team.logo} alt="" className="h-6 w-6 rounded bg-white p-0.5 object-contain" />
                  {team.short}
                </button>
              ))}
            </div>
            <div className="mt-5 flex items-center gap-3 rounded-md border border-white/10 bg-[var(--raised)] p-3">
              <img src={chosenRankingTeam.logo} alt="" className="h-12 w-12 rounded-md bg-white p-1 object-contain" />
              <div><p className="font-bold">{chosenRankingTeam.name}</p><p className="text-xs text-paper/75">Top 20 · demo points</p></div>
            </div>
            <div className="mt-3 overflow-hidden rounded-md border border-white/15">
              <table className="w-full table-fixed border-collapse text-left text-sm">
                <thead className="bg-black/15 text-xs uppercase tracking-wide text-paper/75">
                  <tr><th scope="col" className="w-14 px-3 py-3 sm:w-20 sm:px-5">Rank</th><th scope="col" className="px-2 py-3 sm:px-5">Fan nickname</th><th scope="col" className="w-24 px-3 py-3 text-right sm:w-32 sm:px-5">Points</th></tr>
                </thead>
                <tbody>
                  {topFans.map((fan, idx) => (
                    <tr key={fan.id} className="border-t border-white/10 transition-colors hover:bg-white/5">
                      <td className={`px-3 py-3 font-extrabold sm:px-5 ${idx < 3 ? "text-volt" : "text-paper/75"}`}>#{idx + 1}</td>
                      <td className="truncate px-2 py-3 font-semibold text-paper sm:px-5">{fan.nickname}</td>
                      <td className="px-3 py-3 text-right font-extrabold tabular-nums text-paper sm:px-5">{fan.points}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <p className="text-xs leading-relaxed text-paper/75">Data note: This page demonstrates a planned feature for the Spengler Cup 2026. The original match dataset is from 2025, but none of the sample fan scores or rankings displayed here come from that dataset.</p>
        </div>
      </div>
    </main>
  );
}
