import type { CSSProperties } from "react";

/**
 * Trading-card style view of one player's real match statistics
 * (PlayerStats from the pipeline, served by GET /api/v1/players).
 * The card shows only measured values, no invented ratings.
 */

export type PlayerStats = {
  player_id: string;
  full_name: string;
  jersey_number: number | null;
  team_name: string;
  shot_attempts: number;
  shots_on_goal: number;
  goals: number;
  assists: number;
  points: number;
  xg_total: number;
};

export type CardTheme = {
  short: string;
  logo: string;
  page: string;
  surfaceRaised: string;
  accent: string;
  accentSoft: string;
};

type Props = {
  player: PlayerStats;
  theme: CardTheme;
  badge?: string;
  // false hides the stat boxes, e.g. before a Fan Duel pick: the stats come after the choice.
  showStats?: boolean;
};

export default function PlayerCard({ player, theme, badge, showStats = true }: Props) {
  const number = player.jersey_number ?? "–";
  const style = {
    "--card-top": theme.surfaceRaised,
    "--card-bottom": theme.page,
    "--card-accent": theme.accent,
    "--card-soft": theme.accentSoft,
  } as CSSProperties;
  const stats = [
    { label: "Goals", short: "G", value: player.goals },
    { label: "Assists", short: "A", value: player.assists },
    { label: "Points", short: "PTS", value: player.points },
    { label: "Shots on goal", short: "SOG", value: player.shots_on_goal },
    { label: "Shot attempts", short: "SHOTS", value: player.shot_attempts },
    { label: "Expected goals", short: "xG", value: player.xg_total.toFixed(2) },
  ];

  return (
    <article
      style={style}
      aria-label={`${player.full_name}, number ${number}, ${player.team_name}`}
      className="player-card relative flex aspect-[5/7] min-w-0 flex-col overflow-hidden rounded-xl border-2 border-[var(--card-accent)] bg-[linear-gradient(160deg,var(--card-top)_0%,var(--card-bottom)_70%)] p-3 text-paper shadow-[0_10px_30px_rgba(0,0,0,0.35)] sm:p-4"
    >
      {/* Big jersey number as card art */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute -right-2 top-6 select-none font-black leading-none text-transparent [-webkit-text-stroke:2px_var(--card-soft)] opacity-35 text-[9rem] sm:text-[10rem]"
      >
        {number}
      </span>

      <header className="relative flex items-start justify-between gap-2">
        <div className="flex flex-col items-start">
          <span className="text-3xl font-black leading-none text-[var(--card-accent)] sm:text-4xl">{number}</span>
          <span className="mt-1 font-mono text-[10px] uppercase tracking-[0.12em] text-paper/70">{theme.short}</span>
        </div>
        <img src={theme.logo} alt="" className="h-10 w-10 shrink-0 rounded-md bg-white p-1 object-contain sm:h-12 sm:w-12" />
      </header>

      {badge && (
        <span className="relative mt-3 self-start rounded-full bg-[var(--card-accent)] px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-wide text-ink">
          {badge}
        </span>
      )}

      <div className="relative mt-auto">
        <h3 className="text-lg font-black uppercase leading-tight [overflow-wrap:anywhere] sm:text-xl">{player.full_name}</h3>
        {showStats && <dl className="mt-3 grid grid-cols-3 gap-1.5">
          {stats.map((stat) => (
            <div key={stat.short} title={stat.label} className="rounded-md bg-black/25 px-1 py-1.5 text-center">
              <dt className="font-mono text-[10px] uppercase tracking-wider text-paper/65">
                <abbr title={stat.label} className="no-underline">{stat.short}</abbr>
              </dt>
              <dd className="text-base font-black tabular-nums sm:text-lg">{stat.value}</dd>
            </div>
          ))}
        </dl>}
      </div>
    </article>
  );
}
