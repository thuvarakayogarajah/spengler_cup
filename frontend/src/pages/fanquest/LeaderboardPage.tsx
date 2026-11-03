import FanQuestLayout from "../../components/FanQuestLayout";
import { useMemo, useState, type CSSProperties } from "react";
import { CUP_LOGO, readFanProfile } from "../../lib/fanProfile";

/**
 * Hitsch Fan Quest — Leaderboard overview (frontend demo).
 * All fans, scores, and ranks below are GENERATED DEMO DATA, NOT 2025 Wisehockey
 * match data, official Spengler Cup 2026 standings, or live player activity.
 * Replace SAMPLE_FANS / calculated rankings with verified server results later.
 */

type TeamId = "hcd" | "scl" | "man" | "usc" | "fhc" | "ilv";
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
  const [profile] = useState(readFanProfile);
  const ownTeam = TEAMS.find((team) => team.id === profile.team);
  const [fansTeam, setFansTeam] = useState<TeamId | "all">("all");

  const ownPlace = STANDINGS.findIndex((entry) => entry.team.id === ownTeam?.id) + 1;
  const maxAverage = STANDINGS[0].average;
  const topFans = useMemo(
    () => SAMPLE_FANS.filter((fan) => fansTeam === "all" || fan.team === fansTeam)
      .sort((a, b) => b.points - a.points || a.nickname.localeCompare(b.nickname))
      .slice(0, 10),
    [fansTeam]
  );
  const chosenRankingTeam = TEAMS.find((team) => team.id === fansTeam);
  const totalDemoFans = SAMPLE_FANS.length;

  return (
    <FanQuestLayout profile={profile} pageId="leaderboard" pageTitle="Leaderboard">
        <div className="fanquest-body stagger mx-auto max-w-[1180px] space-y-5">
          {/* Explain provenance prominently and throughout the views */}
          <div className="leaderboard-intro">
            <div className="leaderboard-intro-copy">
              <p className="tag text-[var(--accent-soft)]">FAN DUEL · TEAM RANKINGS</p>
              <h2 className="fanquest-page-title display mt-2 text-3xl sm:text-4xl">Every fan counts.</h2>
              <p className="mt-2 max-w-xl text-sm leading-relaxed text-paper/75">Compete for your team. Every correct answer makes a difference.</p>
              <span className="mt-3 inline-block max-w-full rounded-md border border-amber-300/40 bg-amber-100 px-3 py-2 text-xs font-extrabold tracking-wide text-ink/60">SIMULATED RANKINGS · DEMO DATA</span>
            </div>
            <img
              src={`/images/mascots/${profile.team ?? "cup"}_mascot6.png`}
              alt={ownTeam ? `Hitsch wearing ${ownTeam.name} colours` : "Hitsch, the neutral Spengler Cup mascot"}
              className={`leaderboard-mascot ${profile.team ? "" : "mix-blend-lighten"}`}
              onError={(event) => {
                const image = event.currentTarget;
                const fallback = "/images/mascots/cup_mascot6.png";
                if (!image.src.endsWith(fallback)) image.src = fallback;
              }}
            />
          </div>

          {/* At-a-glance */}
          <div className="fanquest-stat-grid grid grid-cols-3 gap-2 sm:gap-3">
            <article className="fan-glass min-w-0 rounded-md border border-white/15 bg-[var(--surface)] p-2 [overflow-wrap:anywhere] sm:rounded-md sm:p-5">
              <p className="text-sm font-semibold text-paper/75">Leading fan team</p>
              <div className="mt-3 flex flex-col items-start gap-2 xl:flex-row xl:items-center xl:gap-3">
                <img src={STANDINGS[0].team.logo} alt="" className="h-10 w-10 shrink-0 rounded-md sm:h-14 sm:w-14 bg-white p-1 object-contain" />
                <div className="min-w-0"><p className="text-sm font-extrabold sm:text-base">{STANDINGS[0].team.name}</p><p className="mt-1 text-sm text-[var(--accent-soft)]">{formatPoints(STANDINGS[0].average)} avg pts</p></div>
              </div>
            </article>
            <article className="fan-glass min-w-0 rounded-md border border-white/15 bg-[var(--surface)] p-2 [overflow-wrap:anywhere] sm:rounded-md sm:p-5">
              <p className="text-sm font-semibold text-paper/75">Your fan team</p>
              <div className="mt-3 flex flex-col items-start gap-2 xl:flex-row xl:items-center xl:gap-3">
                <img src={ownTeam?.logo ?? CUP_LOGO} alt="" className={`h-10 w-10 shrink-0 rounded-md sm:h-14 sm:w-14 p-1 object-contain ${ownTeam ? "bg-white" : "bg-ink"}`} />
                <div className="min-w-0"><p className="text-sm font-extrabold sm:text-base">{ownTeam?.name ?? "No team selected"}</p><p className="mt-1 text-sm text-[var(--accent-soft)]">{ownTeam ? `#${ownPlace} in demo standings` : "Set up your fan profile to choose a team."}</p></div>
              </div>
            </article>
            <article className="fan-glass min-w-0 rounded-md border border-white/15 bg-[var(--surface)] p-2 [overflow-wrap:anywhere] sm:rounded-md sm:p-5">
              <p className="text-sm font-semibold text-paper/75">Your player ranking</p>
              <p className="mt-4 text-lg leading-tight font-black sm:text-2xl">Not ranked</p>
              <p className="mt-1 text-sm text-paper/75">Guest profiles do not appear in the sample standings.</p>
            </article>
          </div>

          {/* Fair and transparently calculated team standings */}
          <section className="fan-glass rounded-md border border-white/15 bg-[var(--surface)] p-4 sm:p-6" aria-labelledby="team-rank-heading">
            <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
              <div>
                <h3 id="team-rank-heading" className="text-xl font-extrabold">Fan Duel standings</h3>
                <p className="mt-1 text-sm leading-relaxed text-paper/75">Teams are ranked by <strong>average points per active fan</strong>, not by total fans.</p>
              </div>
              <span className="rounded-full bg-white/10 px-3 py-1.5 text-xs font-semibold text-paper">{totalDemoFans} simulated fans</span>
            </div>
            <div className="space-y-3">
              {STANDINGS.map(({ team, fans, average }, rank) => {
                const yourTeam = ownTeam?.id === team.id;
                return (
                  <div key={team.id} data-podium={rank < 3 ? rank + 1 : undefined} className={`rounded-md border p-3 sm:p-4 ${yourTeam ? "border-[var(--accent)] bg-white/10" : "border-white/10 bg-black/10"}`}>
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

          {/* Top 10 demo fans across all teams or within a selected team */}
          <section className="fan-glass rounded-md border border-white/15 bg-[var(--surface)] p-4 text-paper sm:p-6" aria-labelledby="top-fans-heading">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h3 id="top-fans-heading" className="text-xl font-extrabold">Top 10 fans</h3>
                <p className="mt-1 text-sm text-paper/75">Explore the best fans across all teams or select a team for its example ranking.</p>
              </div>
              <span className="rounded-md border border-white/10 bg-white/5 px-3 py-2 text-xs font-bold text-paper/75">SAMPLE FAN ACCOUNTS</span>
            </div>
            <div className="mt-5 grid grid-cols-3 gap-1 sm:grid-cols-7 sm:gap-2" role="group" aria-label="Select all teams or a team for Top 10 fans">
              <button
                type="button"
                onClick={() => setFansTeam("all")}
                aria-pressed={fansTeam === "all"}
                className={`flex min-h-11 min-w-0 items-center justify-center rounded-md border px-2 py-2 text-xs font-bold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)] sm:text-sm ${fansTeam === "all" ? "border-[var(--accent)] bg-[var(--accent)] text-ink" : "border-white/15 bg-white/5 text-paper/75 hover:border-white/30 hover:bg-white/10"}`}
              >
                All teams
              </button>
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
              <img src={chosenRankingTeam?.logo ?? "/images/background/spengler_cup_black.png"} alt="" className="h-12 w-12 rounded-md bg-white p-1 object-contain" />
              <div><p className="font-bold">{chosenRankingTeam?.name ?? "Overall ranking · All teams"}</p><p className="text-xs text-paper/75">Top 10 · demo points</p></div>
            </div>
            <div className="mt-3 overflow-hidden rounded-md border border-white/15">
              <table className="w-full table-fixed border-collapse text-left text-sm">
                <thead className="bg-black/15 text-xs uppercase tracking-wide text-paper/75">
                  <tr><th scope="col" className="w-14 px-3 py-3 sm:w-20 sm:px-5">Rank</th><th scope="col" className="px-2 py-3 sm:px-5">Fan nickname</th><th scope="col" className="w-24 px-3 py-3 text-right sm:w-32 sm:px-5">Points</th></tr>
                </thead>
                <tbody>
                  {topFans.map((fan, idx) => {
                    const team = TEAMS.find((entry) => entry.id === fan.team)!;
                    return (
                      <tr key={fan.id} data-podium={idx < 3 ? idx + 1 : undefined} className="border-t border-white/10 transition-colors hover:bg-white/5">
                        <td className={`px-3 py-3 font-extrabold sm:px-5 ${idx < 3 ? "text-volt" : "text-paper/75"}`}>#{idx + 1}</td>
                        <td className="px-2 py-3 text-paper sm:px-5">
                          <p className="truncate font-semibold" title={fan.nickname}>{fan.nickname}</p>
                          <div className="mt-1 flex min-w-0 items-center gap-1.5 text-xs text-paper/75">
                            <img src={team.logo} alt="" className="h-5 w-5 shrink-0 rounded bg-white p-0.5 object-contain" />
                            <span className="truncate" title={team.name}>{team.name}</span>
                          </div>
                        </td>
                        <td className="px-3 py-3 text-right font-extrabold tabular-nums text-paper sm:px-5">{fan.points}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>

          <p className="text-xs leading-relaxed text-paper/75">Data note: This page demonstrates a planned feature for the Spengler Cup 2026. The original match dataset is from 2025, but none of the sample fan scores or rankings displayed here come from that dataset.</p>
        </div>
    </FanQuestLayout>
  );
}
