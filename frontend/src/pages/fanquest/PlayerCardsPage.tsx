import { useEffect, useMemo, useState, type CSSProperties, type ReactNode } from "react";
import { useNavigate } from "react-router";
import PlayerCard, { type CardTheme, type PlayerStats } from "../../components/PlayerCard";
import { DEMO_PLAYERS } from "./demoPlayers";

/**
 * Hitsch Fan Quest — Player cards.
 *
 * - Statistics come from GET /api/v1/players (pipeline PlayerStats in PostgreSQL).
 * - The data is the 2025 replay match HC Davos vs. U.S. Collegiate Selects,
 *   so only teams that appear in the API response get a tab.
 * - Players without a shot or assist in that match have no stats row and no card.
 * - While the API has no data, FICTIONAL demo players (demoPlayers.ts) are shown
 *   and clearly labelled as such.
 */

type TeamId = "hcd" | "scl" | "man" | "usc" | "fhc" | "ilv";
type IconName = "home" | "trophy" | "chart" | "users" | "brain" | "info" | "arrow";
type Team = CardTheme & { id: TeamId; name: string; sidebar: string; surface: string };

// Same team themes as the other Fan Quest pages.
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
  };
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{drawings[name]}</svg>;
}

const teamByName = (name: string) => TEAMS.find((team) => team.name === name);

export default function PlayerCardsPage() {
  const navigate = useNavigate();
  const [profile] = useState(() => ({
    team: localStorage.getItem("hitsch-fan-quest.team") ?? "hcd",
    nickname: localStorage.getItem("hitsch-fan-quest.nickname")?.trim() || "Guest fan",
    level: localStorage.getItem("hitsch-fan-quest.level") || "beginner",
  }));
  const ownTeam = TEAMS.find((team) => team.id === profile.team) ?? TEAMS[0];
  const [apiPlayers, setPlayers] = useState<PlayerStats[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selectedTeam, setSelectedTeam] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    fetch("/api/v1/players")
      .then(async (response) => {
        const payload = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(payload.detail || `Request failed (${response.status})`);
        if (active) setPlayers(payload as PlayerStats[]);
      })
      .catch((reason: Error) => active && setError(reason.message))
      .finally(() => active && setLoading(false));
    return () => { active = false; };
  }, []);

  const isDemo = !loading && apiPlayers.length === 0;
  const players = isDemo ? DEMO_PLAYERS : apiPlayers;

  // Only teams that actually have stats get a tab; the fan's own team first.
  const teamNames = useMemo(() => {
    const names = [...new Set(players.map((player) => player.team_name))];
    return names.sort((a, b) => Number(b === ownTeam.name) - Number(a === ownTeam.name) || a.localeCompare(b));
  }, [players, ownTeam.name]);
  const activeTeam = selectedTeam ?? teamNames[0] ?? null;
  const teamPlayers = players.filter((player) => player.team_name === activeTeam);
  const topScorerId = teamPlayers[0]?.points ? teamPlayers[0].player_id : null;

  const cssTheme = {
    "--page": ownTeam.page,
    "--sidebar": ownTeam.sidebar,
    "--surface": ownTeam.surface,
    "--raised": ownTeam.surfaceRaised,
    "--accent": ownTeam.accent,
    "--accent-soft": ownTeam.accentSoft,
  } as CSSProperties;

  const navItems = MENU.map(({ label, icon, path }) => {
    const active = label === "My Team";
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

      <div className="min-w-0 px-4 pb-[calc(6rem_+_env(safe-area-inset-bottom))] pt-4 sm:px-6 lg:px-9 lg:pb-10 lg:pt-7 xl:px-12">
        <header className="mb-5 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="lg:hidden">
              <img src="/images/background/mountain_white.png" alt="" className="h-8 w-20 object-contain object-left" />
              <p className="text-base font-extrabold text-volt">Hitsch Fan Quest</p>
            </div>
            <div className="hidden lg:block">
              <p className="tag text-[var(--accent-soft)]">Spengler Cup Davos 2026</p>
              <h1 className="display mt-1 text-2xl">Player Cards</h1>
            </div>
          </div>
          <img src="/images/background/spengler_cup.png" alt="Spengler Cup Davos" className="h-12 w-12 object-contain sm:h-14 sm:w-14" />
        </header>
        <nav aria-label="Main navigation" className="fixed inset-x-0 bottom-0 z-50 grid grid-cols-6 gap-1 border-t border-white/15 bg-[var(--sidebar)] px-2 pt-2 pb-[calc(0.5rem_+_env(safe-area-inset-bottom))] shadow-[0_-8px_24px_rgba(0,0,0,0.2)] lg:hidden">{navItems}</nav>

        <div className="stagger mx-auto max-w-[1180px] space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="tag text-[var(--accent-soft)]">{isDemo ? "PLAYER CARDS · PREVIEW" : "PLAYER CARDS · 2025 REPLAY"}</p>
              <h2 className="display mt-2 text-3xl sm:text-4xl">Know the faces on the ice.</h2>
              <p className="mt-2 max-w-xl text-sm leading-relaxed text-paper/75">
                {isDemo
                  ? "A preview of the card design with fictional players. Real cards appear once match data is loaded."
                  : "Every card shows what a player did in the 2025 game HC Davos vs. U.S. Collegiate Selects."}
              </p>
            </div>
            {isDemo
              ? <span className="rounded-md border border-amber-300/40 bg-amber-100 px-3 py-2 text-xs font-extrabold tracking-wide text-ink/60">FICTIONAL PLAYERS · DEMO DATA</span>
              : <span className="rounded-md border border-white/20 bg-[var(--surface)] px-3 py-2 text-xs font-bold text-paper">2025 MATCH DATA · NOT LIVE</span>}
          </div>

          {teamNames.length > 1 && (
            <div className="flex flex-wrap gap-2" role="group" aria-label="Select team">
              {teamNames.map((name) => {
                const team = teamByName(name);
                const active = name === activeTeam;
                return (
                  <button
                    key={name}
                    type="button"
                    onClick={() => setSelectedTeam(name)}
                    aria-pressed={active}
                    className={`flex min-h-11 items-center gap-2 rounded-md border px-3 py-2 text-sm font-bold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)] ${active ? "border-[var(--accent)] bg-[var(--accent)] text-ink" : "border-white/15 bg-white/5 text-paper/75 hover:border-white/30 hover:bg-white/10"}`}
                  >
                    {team && <img src={team.logo} alt="" className="h-6 w-6 rounded bg-white p-0.5 object-contain" />}
                    {name}
                  </button>
                );
              })}
            </div>
          )}

          {loading && <p className="rounded-md border border-white/15 bg-[var(--surface)] p-5 text-sm text-paper/75">Loading player cards…</p>}
          {isDemo && error && (
            <p role="status" className="rounded-md border border-white/15 bg-[var(--surface)] p-3 text-xs text-paper/75">Match data could not be loaded ({error}), showing demo players instead.</p>
          )}

          {teamPlayers.length > 0 && (
            <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 xl:grid-cols-4">
              {teamPlayers.map((player) => {
                const team = teamByName(player.team_name) ?? ownTeam;
                return (
                  <li key={player.player_id} className="min-w-0">
                    <PlayerCard player={player} theme={team} badge={player.player_id === topScorerId ? "Top scorer" : undefined} />
                  </li>
                );
              })}
            </ul>
          )}

          <p className="text-xs leading-relaxed text-paper/75">
            {isDemo && "Data note: All names and numbers on this page are invented for the design preview. "}
            {!isDemo && "Data note: "}G = goals, A = assists, PTS = points, SOG = shots on goal, SHOTS = all shot attempts, xG = expected goals. {!isDemo && "Only players with at least one shot or assist in the 2025 replay match have a card."}
          </p>
          <button type="button" onClick={() => navigate("/my-team")} className="inline-flex min-h-11 items-center gap-2 text-sm font-bold text-[var(--accent)] hover:underline">
            Back to My Team <Icon name="arrow" size={18} />
          </button>
        </div>
      </div>
    </main>
  );
}
