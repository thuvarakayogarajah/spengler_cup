import { useState, type ReactNode } from "react";
import { useNavigate } from "react-router";
import { CUP_MASCOT, fanMascot, fanThemeStyle, getFanTheme, readFanProfile, type KnowledgeLevel as Level } from "../../lib/fanProfile";

/**
 * Hitsch Fan Quest — Knowledge Level overview (frontend demo).
 *
 * - Uses the same team themes and sidebar as MyTeamPage / LeaderboardPage.
 * - Reads the selected knowledge level from existing onboarding localStorage.
 * - Both levels are freely selectable without a points requirement.
 * - Both levels see the same game situations and use the same scoring rules.
 */

type IconName =
  | "home" | "trophy" | "chart" | "users" | "brain" | "info"
  | "arrow" | "check" | "sparkles" | "target" | "shield" | "book";

const STORAGE_KEY = "hitsch-fan-quest.level";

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
    home: <><path d="m3 11 9-8 9 8"/><path d="M5 10v11h14V10M9 21v-7h6v7"/></>,
    trophy: <><path d="M8 4h8v7a4 4 0 0 1-8 0V4Z"/><path d="M8 6H4v3a4 4 0 0 0 4 4M16 6h4v3a4 4 0 0 1-4 4M12 15v5M8 22h8"/></>,
    chart: <><path d="M4 20v-7h3v7M10 20V9h3v11M16 20V4h3v16"/></>,
    users: <><circle cx="9" cy="8" r="3"/><path d="M3 21v-2a6 6 0 0 1 12 0v2M17 5a3 3 0 0 1 0 6M18 14a5 5 0 0 1 3 5v2"/></>,
    brain: <><path d="M12 18V5a3 3 0 0 0-5.7-1.3A4 4 0 0 0 4 10a4 4 0 0 0 1 7.6A3.5 3.5 0 0 0 12 18ZM12 18V5a3 3 0 0 1 5.7-1.3A4 4 0 0 1 20 10a4 4 0 0 1-1 7.6A3.5 3.5 0 0 1 12 18Z"/></>,
    info: <><circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 7h.01"/></>,
    arrow: <path d="M4 12h16m-6-6 6 6-6 6"/>,
    check: <path d="m5 12 4 4L19 6"/>,
    sparkles: <><path d="m12 2 2.5 7.5L22 12l-7.5 2.5L12 22l-2.5-7.5L2 12l7.5-2.5L12 2Z"/></>,
    target: <><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/></>,
    shield: <><path d="M12 2 4 5v6c0 5 3.5 8.5 8 11 4.5-2.5 8-6 8-11V5l-8-3Z"/><path d="m8 12 3 3 5-6"/></>,
    book: <><path d="M12 5c-3-2-6-2-9-1v15c3-1 6-1 9 1 3-2 6-2 9-1V4c-3-1-6-1-9 1Z"/><path d="M12 5v15"/></>,
  };
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {paths[name]}
    </svg>
  );
}

const beginnerFeatures = [
  "Plain-language hockey explanations",
  "Simple, easy-to-read game visuals",
  "Key events, rules and player roles",
  "Hitsch explains why each moment matters",
];
const expertFeatures = [
  "More detailed hockey terminology",
  "Context such as power plays and formations",
  "Advanced metrics when data is available",
  "Additional comparisons and tactical insights",
];

export default function KnowledgeLevelPage() {
  const navigate = useNavigate();
  const [profile] = useState(readFanProfile);
  const [level, setLevel] = useState<Level>(profile.level);
  const [preview, setPreview] = useState<Level>(profile.level);
  const [feedback, setFeedback] = useState("");

  const teamId = profile.team;
  const team = getFanTheme(teamId);
  const cssTheme = fanThemeStyle(team);

  function selectLevel(next: Level) {
    localStorage.setItem(STORAGE_KEY, next);
    setLevel(next);
    setPreview(next);
    setFeedback(`${next === "beginner" ? "Beginner" : "Expert"} mode selected for this browser demo.`);
  }

  const navigation = MENU.map((item) => {
    const active = item.path === "/knowledge-level";
    return (
      <button
        key={item.path}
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
    <main data-team-theme={profile.team ?? undefined} style={cssTheme} className="min-h-svh grain bg-[var(--page)] text-paper lg:grid lg:grid-cols-[245px_minmax(0,1fr)]">
      {/* Desktop sidebar: matches other dashboard pages */}
      <aside className="fan-glass-nav sticky top-0 hidden h-svh flex-col overflow-y-auto border-r border-white/10 bg-[var(--sidebar)] px-4 py-7 lg:flex">
        <div className="mb-9 px-3">
          <img src="/images/background/mountain_white.png" alt="" className="h-12 w-28 object-contain object-left" />
          <p className="display mt-2 text-xl text-paper">Hitsch<span className="text-volt">.</span><br />Fan Quest</p>
        </div>
        <nav aria-label="Main navigation" className="flex flex-col gap-1">{navigation}</nav>
        <div className="fan-glass mt-auto border border-white/10 bg-[var(--surface)] p-3">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white/10 text-[var(--accent-soft)]"><Icon name="users" size={22}/></div>
            <div className="min-w-0">
              <p className="truncate text-sm font-bold">{profile.nickname}</p>
              <p className="mt-1 text-xs text-paper/75">Guest mode · {level === "expert" ? "Expert" : "Beginner"}</p>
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
              <h1 className="display mt-1 text-2xl">Knowledge Level</h1>
            </div>
          </div>
          <img src="/images/background/spengler_cup.png" alt="Spengler Cup Davos" className="h-12 w-12 object-contain sm:h-14 sm:w-14" />
        </header>
        <nav aria-label="Main navigation" className="fan-glass-nav fixed inset-x-0 bottom-0 z-50 grid grid-cols-6 gap-1 border-t border-white/15 bg-[var(--sidebar)] px-2 pt-2 pb-[calc(0.5rem_+_env(safe-area-inset-bottom))] shadow-[0_-8px_24px_rgba(0,0,0,0.2)] lg:hidden">{navigation}</nav>

        <div className="stagger mx-auto max-w-[1180px] space-y-5">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="tag text-[var(--accent-soft)]">LEARN MORE · PLAY SMARTER</p>
              <h2 className="display mt-2 text-3xl sm:text-4xl">Your game. Your level.</h2>
              <p className="mt-2 max-w-2xl text-sm leading-relaxed text-paper/75">Understand every moment at your own pace. Choose how much detail Hitsch shows you.</p>
            </div>
            <span className="rounded-full border border-white/20 bg-[var(--surface)] px-4 py-2 text-xs font-extrabold uppercase tracking-wide text-[var(--accent)]">{level} mode</span>
          </div>

          {/* Hero: text and Hitsch remain side by side on narrow viewports */}
          <section className="fan-glass grid min-h-[210px] grid-cols-[minmax(0,1fr)_minmax(90px,30%)] items-center overflow-hidden rounded-md border border-white/15 bg-[var(--surface)] sm:min-h-[260px] sm:grid-cols-[minmax(0,1fr)_minmax(180px,32%)]">
            <div className="min-w-0 px-4 py-6 sm:px-7 lg:px-9">
              <span className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1.5 text-xs font-extrabold text-[var(--accent-soft)]"><Icon name="brain" size={15}/> CURRENT MODE</span>
              <h3 className="mt-4 text-3xl font-black tracking-tight sm:text-4xl">{level === "expert" ? "Expert" : "Beginner"}</h3>
              <p className="mt-3 max-w-lg text-sm leading-relaxed text-paper/75">{level === "expert" ? "Explore detailed game analysis, advanced metrics and tactical context." : "Learn the essentials with clear explanations, key moments and friendly guidance."}</p>
              <p className="mt-4 text-sm font-semibold text-[var(--accent)]">Same game. Same challenge. Same points.</p>
            </div>
            <div className="flex h-full min-w-0 items-end justify-center pr-1 pt-5 sm:pr-4">
              <img
                src={fanMascot(teamId)}
                alt={teamId ? `Hitsch wearing ${team.name} colours` : "Hitsch, the neutral Spengler Cup mascot"}
                onError={(event) => {
                  const picture = event.currentTarget;
                  if (!picture.src.endsWith(CUP_MASCOT)) picture.src = CUP_MASCOT;
                }}
                className={`max-h-[210px] w-full object-contain object-bottom sm:max-h-[265px] ${teamId ? "" : "mix-blend-lighten"}`}
              />
            </div>
          </section>

          {/* Both levels are available without progression requirements. */}
          <section className="rounded-md border border-ink/10 bg-paper p-5 text-ink sm:p-7">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="tag text-ink/60">YOUR CHOICE</p>
                <h3 className="mt-2 text-xl font-black sm:text-2xl">Both modes are available</h3>
                <p className="mt-2 text-sm leading-relaxed text-ink/60">Choose Beginner or Expert from the start and switch whenever you like. No minimum score is required.</p>
              </div>
              <span className="inline-flex items-center gap-2 rounded-full bg-paper px-3 py-2 text-xs font-bold text-ink/60">
                <Icon name="check" size={16} />Available
              </span>
            </div>
          </section>

          {/* Two modes: same situation and points, different explanation depth */}
          <section className="grid grid-cols-2 gap-2 sm:gap-4" aria-label="Compare knowledge levels">
            <article className={`fan-glass flex min-w-0 flex-col rounded-md border p-3 [overflow-wrap:anywhere] sm:rounded-md sm:p-6 ${level === "beginner" ? "border-[var(--accent)] bg-[var(--surface)]" : "border-white/15 bg-[var(--surface)]"}`}>
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="flex h-10 w-10 shrink-0 items-center sm:h-12 sm:w-12 justify-center rounded-md bg-white/10 text-[var(--accent-soft)]"><Icon name="book" size={27}/></div>
                {level === "beginner" && <span className="rounded-full bg-[var(--accent)] px-2 py-1.5 text-xs sm:px-3 font-extrabold text-ink">ACTIVE</span>}
              </div>
              <h3 className="mt-4 text-xl sm:mt-5 sm:text-2xl font-black">Beginner</h3>
              <p className="mt-1 text-sm text-paper/75">Learn as you play.</p>
              <ul className="mt-4 flex-1 space-y-3 sm:mt-5 sm:space-y-4">
                {beginnerFeatures.map((item) => <li key={item} className="flex items-start gap-1.5 text-sm sm:gap-3 text-paper"><span className="mt-0.5 shrink-0 text-[var(--accent-soft)]"><Icon name="check" size={18}/></span>{item}</li>)}
              </ul>
              <button type="button" disabled={level === "beginner"} onClick={() => selectLevel("beginner")} className="mt-7 min-h-12 rounded-md border border-white/20 bg-white/10 px-2 py-3 text-sm sm:px-5 font-extrabold text-paper enabled:hover:bg-white/20 disabled:cursor-default disabled:opacity-65">
                {level === "beginner" ? "Current level" : "Switch to Beginner"}
              </button>
            </article>

            <article className={`fan-glass flex min-w-0 flex-col rounded-md border p-3 [overflow-wrap:anywhere] sm:rounded-md sm:p-6 ${level === "expert" ? "border-[var(--accent)] bg-[var(--surface)]" : "border-white/15 bg-[var(--surface)]"}`}>
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="flex h-10 w-10 shrink-0 items-center sm:h-12 sm:w-12 justify-center rounded-md bg-white/10 text-[var(--accent-soft)]"><Icon name="chart" size={27}/></div>
                <span className={`inline-flex items-center gap-2 rounded-full px-2 py-1.5 text-xs sm:px-3 font-extrabold ${level === "expert" ? "bg-[var(--accent)] text-ink" : "bg-white/10 text-paper/75"}`}>
                  {level === "expert" ? "ACTIVE" : "AVAILABLE"}
                </span>
              </div>
              <h3 className="mt-4 text-xl sm:mt-5 sm:text-2xl font-black">Expert</h3>
              <p className="mt-1 text-sm text-paper/75">Go deeper into the game.</p>
              <ul className="mt-4 flex-1 space-y-3 sm:mt-5 sm:space-y-4">
                {expertFeatures.map((item) => <li key={item} className="flex items-start gap-1.5 text-sm sm:gap-3 text-paper"><span className="mt-0.5 shrink-0 text-[var(--accent-soft)]"><Icon name="check" size={18}/></span>{item}</li>)}
              </ul>
              <button type="button" disabled={level === "expert"} onClick={() => selectLevel("expert")} className="mt-7 inline-flex min-h-12 items-center justify-center gap-2 rounded-md bg-[var(--accent)] px-2 py-3 text-sm sm:px-5 font-extrabold text-ink enabled:hover:brightness-110 disabled:cursor-default disabled:opacity-55">
                {level === "expert" ? "Current level" : "Switch to Expert"}
              </button>
            </article>
          </section>
          {feedback && <p role="status" className="rounded-md border border-white/15 bg-[var(--surface)] p-4 text-sm font-semibold text-[var(--accent-soft)]">{feedback}</p>}

          {/* Explanation preview does not change the selected level. */}
          <section className="fan-glass rounded-md border border-white/15 bg-[var(--surface)] p-5 sm:p-7">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <p className="tag text-[var(--accent-soft)]">SAME EVENT · DIFFERENT EXPLANATION</p>
                <h3 className="mt-2 text-xl font-extrabold sm:text-2xl">See the difference.</h3>
                <p className="mt-2 text-sm text-paper/75">Example: HC Davos power play, 2025 final replay.</p>
              </div>
              <div className="flex gap-1 rounded-md border border-white/15 bg-black/10 p-1" role="group" aria-label="Preview explanation style">
                {(["beginner", "expert"] as const).map((option) => (
                  <button key={option} type="button" onClick={() => setPreview(option)} aria-pressed={preview === option} className={`min-h-10 rounded-md px-4 py-2 text-xs font-bold sm:text-sm ${preview === option ? "bg-[var(--accent)] text-ink" : "text-paper/75 hover:bg-white/10"}`}>{option === "beginner" ? "Beginner" : "Expert"}</button>
                ))}
              </div>
            </div>
            <div className="mt-5 rounded-md border border-white/15 bg-[var(--raised)] p-4 sm:p-5">
              <div className="flex items-center gap-2 text-sm font-extrabold text-[var(--accent-soft)]"><Icon name={preview === "beginner" ? "book" : "chart"} size={20}/>{preview === "beginner" ? "Hitsch explains · Beginner" : "Hitsch explains · Expert"}</div>
              {preview === "beginner" ? (
                <p className="mt-3 max-w-3xl text-sm leading-relaxed text-paper sm:text-base">One Selects player has to sit out for a penalty. Davos now has one extra player on the ice, making it easier to attack. A few seconds later, Davos scores!</p>
              ) : (
                <p className="mt-3 max-w-3xl text-sm leading-relaxed text-paper sm:text-base">At 11:12 of the first period, a slashing penalty against Aiden Fink creates a 5-on-4 power play. Rasmus Asplund scores at 11:15. In Expert Mode, additional verified shot information and advanced metrics can accompany this play.</p>
              )}
              <p className="mt-4 text-xs leading-relaxed text-paper/75">Illustrative explanation based on the 31 Dec 2025 final, not a live Spengler Cup 2026 event. This preview does not change your selected mode.</p>
            </div>
          </section>

          <section className="fan-glass flex flex-wrap items-center justify-between gap-4 rounded-md border border-white/15 bg-[var(--surface)] p-5 sm:p-6">
            <div>
              <h3 className="text-lg font-extrabold">Ready for the next challenge?</h3>
              <p className="mt-1 text-sm leading-relaxed text-paper/75">Both modes answer the same questions for the same points. The difference is how Hitsch explains the game.</p>
            </div>
            <button type="button" onClick={() => navigate("/challenges")} className="inline-flex min-h-12 items-center justify-center gap-2 rounded-md bg-[var(--accent)] px-6 py-3 text-sm font-extrabold text-ink hover:brightness-110">Explore challenges <Icon name="arrow" size={18}/></button>
          </section>
        </div>
      </div>
    </main>
  );
}
