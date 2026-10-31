import { useState, type CSSProperties, type ReactNode } from "react";
import { useNavigate } from "react-router";

/**
 * Hitsch Fan Quest — Goal or Not? (self-contained frontend demo)
 * Match scene: 2025 final, HC Davos vs U.S. Collegiate Selects.
 * The 2026 experience is illustrated using a 2025 replay, not live data.
 * Points are EXAMPLE points, stored only on this device and never submitted.
 */

type TeamId = "hcd" | "scl" | "man" | "usc" | "fhc" | "ilv";
type Answer = "goal" | "no-goal";
type Level = "beginner" | "expert";
type IconName = "home" | "trophy" | "chart" | "users" | "brain" | "info" | "arrow" | "check" | "refresh";

type Theme = {
  name: string;
  page: string;
  sidebar: string;
  surface: string;
  surfaceRaised: string;
  accent: string;
  accentSoft: string;
};

// Same keys and colours as the current ChallengesPage.tsx.
const TEAM_THEMES: Record<TeamId, Theme> = {
  hcd: { name: "HC Davos", page: "#07162D", sidebar: "#081B33", surface: "#102B4B", surfaceRaised: "#18395B", accent: "#E6B93D", accentSoft: "#4CCDDD" },
  scl: { name: "SCL Tigers", page: "#20161B", sidebar: "#2B1820", surface: "#40222C", surfaceRaised: "#552C35", accent: "#F5C849", accentSoft: "#FF7886" },
  man: { name: "Adler Mannheim", page: "#071D38", sidebar: "#0A305A", surface: "#124A78", surfaceRaised: "#1D6090", accent: "#59D3E8", accentSoft: "#F07D86" },
  usc: { name: "U.S. Collegiate Selects", page: "#171528", sidebar: "#241D3A", surface: "#352943", surfaceRaised: "#473556", accent: "#F16A71", accentSoft: "#A8C9FF" },
  fhc: { name: "Frölunda HC", page: "#10271F", sidebar: "#123227", surface: "#204637", surfaceRaised: "#2A5846", accent: "#F17679", accentSoft: "#9ADEB4" },
  ilv: { name: "Ilves Tampere", page: "#14251F", sidebar: "#193427", surface: "#294835", surfaceRaised: "#345841", accent: "#F0C94C", accentSoft: "#9FE2A5" },
};

const MENU: { label: string; icon: IconName; path: string }[] = [
  { label: "Home", icon: "home", path: "/home" },
  { label: "Challenges", icon: "trophy", path: "/challenges" },
  { label: "Leaderboard", icon: "chart", path: "/leaderboard" },
  { label: "My Team", icon: "users", path: "/my-team" },
  { label: "Knowledge Level", icon: "brain", path: "/knowledge-level" },
  { label: "About Fan Quest", icon: "info", path: "/about" },
];

const ANSWER_KEY = "hitsch-fan-quest.demo.goal-or-not.2025-final-1112";
const CORRECT_ANSWER: Answer = "goal";

function Icon({ name, size = 21 }: { name: IconName; size?: number }) {
  const paths: Record<IconName, ReactNode> = {
    home: <><path d="m3 11 9-8 9 8" /><path d="M5 10v11h14V10M9 21v-7h6v7" /></>,
    trophy: <><path d="M8 4h8v7a4 4 0 0 1-8 0V4Z" /><path d="M8 6H4v3a4 4 0 0 0 4 4M16 6h4v3a4 4 0 0 1-4 4M12 15v5M8 22h8" /></>,
    chart: <><path d="M4 20v-7h3v7M10 20V9h3v11M16 20V4h3v16" /></>,
    users: <><circle cx="9" cy="8" r="3" /><path d="M3 21v-2a6 6 0 0 1 12 0v2M17 5a3 3 0 0 1 0 6M18 14a5 5 0 0 1 3 5v2" /></>,
    brain: <><path d="M12 18V5a3 3 0 0 0-5.7-1.3A4 4 0 0 0 4 10a4 4 0 0 0 1 7.6A3.5 3.5 0 0 0 12 18ZM12 18V5a3 3 0 0 1 5.7-1.3A4 4 0 0 1 20 10a4 4 0 0 1-1 7.6A3.5 3.5 0 0 1 12 18Z" /></>,
    info: <><circle cx="12" cy="12" r="9" /><path d="M12 11v5M12 7h.01" /></>,
    arrow: <path d="M4 12h16m-6-6 6 6-6 6" />,
    check: <path d="m5 12 4 4L19 6" />,
    refresh: <><path d="M20 11a8 8 0 1 0-2 6" /><path d="M20 4v7h-7" /></>,
  };
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {paths[name]}
    </svg>
  );
}

function RinkSchematic() {
  return (
    <div className="overflow-hidden rounded-md border border-white/15 bg-paper p-3 sm:p-5">
      <svg viewBox="0 0 600 255" role="img" aria-label="Simplified hockey rink illustration, not actual player-tracking positions" className="h-auto w-full">
        <rect x="13" y="13" width="574" height="229" rx="52" fill="#F6FCFE" stroke="#739FB7" strokeWidth="4" />
        <path d="M300 15v225" stroke="#D55561" strokeWidth="4" />
        <path d="M153 20v215M447 20v215" stroke="#4B91BA" strokeWidth="5" />
        <circle cx="300" cy="128" r="40" fill="none" stroke="#D55561" strokeWidth="3" />
        <circle cx="300" cy="128" r="4" fill="#D55561" />
        <circle cx="99" cy="128" r="33" fill="none" stroke="#D55561" strokeWidth="3" />
        <circle cx="501" cy="128" r="33" fill="none" stroke="#D55561" strokeWidth="3" />
        <path d="M33 98h9v60h-9M558 98h9v60h-9" fill="none" stroke="#D55561" strokeWidth="5" />
        <text x="300" y="113" fontSize="15" textAnchor="middle" fill="#476278" fontWeight="600">POWER PLAY</text>
        <text x="300" y="153" fontSize="19" textAnchor="middle" fill="#142D4F" fontWeight="800">5 vs 4</text>
        <text x="84" y="134" fontSize="13" textAnchor="middle" fill="#476278">GOAL</text>
        <text x="516" y="134" fontSize="13" textAnchor="middle" fill="#476278">GOAL</text>
      </svg>
      <p className="pt-2 text-center text-xs font-medium text-ink/60">
        Illustrative rink diagram · not measured tracking data
      </p>
    </div>
  );
}

function loadSavedAnswer(): Answer | null {
  try {
    const saved = localStorage.getItem(ANSWER_KEY);
    return saved === "goal" || saved === "no-goal" ? saved : null;
  } catch {
    return null;
  }
}

export default function GoalOrNotPage() {
  const navigate = useNavigate();
  const [profile] = useState(() => ({
    team: localStorage.getItem("hitsch-fan-quest.team") ?? "hcd",
    nickname: localStorage.getItem("hitsch-fan-quest.nickname")?.trim() || "Guest fan",
    level: localStorage.getItem("hitsch-fan-quest.level") === "expert" ? "expert" as Level : "beginner" as Level,
  }));
  const [view, setView] = useState<Level>(profile.level);
  const [answer, setAnswer] = useState<Answer | null>(loadSavedAnswer);
  const [confirmReset, setConfirmReset] = useState(false);
  const teamId: TeamId = Object.prototype.hasOwnProperty.call(TEAM_THEMES, profile.team) ? profile.team as TeamId : "hcd";
  const theme = TEAM_THEMES[teamId];
  const cssTheme = {
    "--page": theme.page,
    "--sidebar": theme.sidebar,
    "--surface": theme.surface,
    "--raised": theme.surfaceRaised,
    "--accent": theme.accent,
    "--accent-soft": theme.accentSoft,
  } as CSSProperties;
  const resolved = answer !== null;
  const correct = answer === CORRECT_ANSWER;
  const demoPoints = answer === null ? 0 : correct ? 10 : 2;

  function choose(next: Answer) {
    if (answer !== null) return;
    setAnswer(next);
    try { localStorage.setItem(ANSWER_KEY, next); } catch { /* storage is optional */ }
  }

  function resetDemo() {
    setAnswer(null);
    setConfirmReset(false);
    try { localStorage.removeItem(ANSWER_KEY); } catch { /* storage is optional */ }
  }

  const nav = MENU.map((item) => (
    <button
      key={item.label}
      type="button"
      onClick={() => navigate(item.path)}
      aria-current={item.label === "Challenges" ? "page" : undefined}
      className={`flex shrink-0 items-center gap-3 rounded-md px-4 py-3 text-left text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-paper ${item.label === "Challenges" ? "bg-[var(--surface)] text-[var(--accent)]" : "text-paper/75 hover:bg-[var(--surface)] hover:text-paper"}`}
    ><Icon name={item.icon} size={20} />{item.label}</button>
  ));

  return (
    <main style={cssTheme} className="min-h-svh grain bg-[var(--page)] text-paper lg:grid lg:grid-cols-[245px_minmax(0,1fr)]">
      <aside className="hidden min-h-svh flex-col border-r border-white/10 bg-[var(--sidebar)] px-4 py-7 lg:flex">
        <div className="mb-9 px-3">
          <img src="/images/background/mountain_white.png" alt="" className="h-12 w-28 object-contain object-left" />
          <p className="display mt-2 text-xl text-paper">Hitsch<span className="text-volt">.</span><br />Fan Quest</p>
        </div>
        <nav aria-label="Main navigation" className="flex flex-col gap-1">{nav}</nav>
        <div className="mt-auto border border-white/10 bg-[var(--surface)] p-3">
          <p className="truncate text-sm font-bold">{profile.nickname}</p>
          <p className="mt-1 text-xs text-paper/75">{theme.name} · {profile.level === "expert" ? "Expert" : "Beginner"}</p>
          <p className="mt-3 rounded-md bg-white/10 px-3 py-2 text-center text-xs font-semibold">Frontend demo</p>
        </div>
      </aside>

      <div className="min-w-0 px-4 pb-14 pt-4 sm:px-6 lg:px-9 lg:pt-7 xl:px-12">
        <header className="mb-5 flex items-center justify-between gap-4">
          <div className="lg:hidden">
            <img src="/images/background/mountain_white.png" alt="" className="h-8 w-20 object-contain object-left" />
            <p className="text-base font-extrabold text-volt">Hitsch Fan Quest</p>
          </div>
          <div className="hidden lg:block">
            <p className="tag text-[var(--accent-soft)]">Spengler Cup Davos 2026</p>
            <h1 className="display mt-1 text-2xl">Goal or Not?</h1>
          </div>
          <img src="/images/background/spengler_cup.png" alt="Spengler Cup Davos" className="h-12 w-12 object-contain sm:h-14 sm:w-14" />
        </header>
        <nav aria-label="Main navigation" className="mb-5 flex gap-1 overflow-x-auto pb-2 lg:hidden">{nav}</nav>

        <div className="mx-auto max-w-[1040px]">
          <button type="button" onClick={() => navigate("/challenges")} className="mb-4 flex min-h-11 items-center gap-2 rounded-md px-2 text-sm font-semibold text-paper hover:bg-white/10">
            <span aria-hidden="true">←</span> Back to Challenges
          </button>

          <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-md border border-white/15 bg-[var(--surface)] px-4 py-3">
            <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
              <span className="rounded-md bg-[var(--accent)] px-3 py-1.5 text-ink">2025 FINAL REPLAY</span>
              <span className="rounded-md bg-white/10 px-3 py-1.5">Practice round · 2026 experience preview</span>
            </div>
            <span className="text-xs font-bold text-[var(--accent-soft)]">1st period · 11:12</span>
          </div>

          <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(230px,0.42fr)]">
            <section aria-labelledby="question-heading" className="min-w-0 rounded-md border border-white/15 bg-[var(--surface)] p-4 sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="tag text-[var(--accent-soft)]">Power-play prediction</p>
                <span className="text-xs font-semibold text-paper/75">Question 1 of 1 · Demo</span>
              </div>

              <div className="mt-4 flex items-center justify-center gap-3 rounded-md border border-white/10 bg-black/15 px-3 py-3 sm:gap-5">
                <img src="/images/logos/hcd_logo.png" alt="HC Davos" className="h-12 w-12 object-contain sm:h-16 sm:w-16" />
                <div className="text-center">
                  <p className="tag text-paper/75">HC Davos vs U.S. Collegiate Selects</p>
                  <p className="mt-1 text-2xl font-black tracking-wide">0 : 0</p>
                  <p className="text-[11px] text-paper/75">At the moment of the question</p>
                </div>
                <img src="/images/logos/usc_logo.png" alt="U.S. Collegiate Selects" className="h-12 w-12 object-contain sm:h-16 sm:w-16" />
              </div>

              <h2 id="question-heading" className="display mt-6 text-[clamp(1.7rem,3vw,2.6rem)]">
                Will Davos score on this power play?
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-paper/75">
                U.S. Collegiate Selects receive a penalty. Davos now has an advantage. What happens next?
              </p>

              <div className="mt-5"><RinkSchematic /></div>

              <div className="mt-5 grid grid-cols-2 gap-3">
                {(["goal", "no-goal"] as Answer[]).map((option) => {
                  const selected = answer === option;
                  const label = option === "goal" ? "GOAL" : "NO GOAL";
                  const resultStyle = resolved
                    ? selected ? "border-[var(--accent)] bg-[var(--accent)] text-ink" : "border-white/20 bg-white/5 text-paper/75"
                    : "border-white/25 bg-[var(--raised)] text-paper hover:border-[var(--accent)] hover:bg-white/15";
                  return (
                    <button key={option} type="button" onClick={() => choose(option)} disabled={resolved} aria-pressed={selected} className={`flex min-h-16 items-center justify-center rounded-md border-2 px-3 py-4 text-center text-base font-black transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-paper sm:text-xl ${resultStyle} ${resolved ? "cursor-default" : ""}`}>
                      {label}{selected ? " ✓" : ""}
                    </button>
                  );
                })}
              </div>
              {!resolved && <p className="mt-3 text-center text-xs text-paper/75">Choose one answer. Your choice is locked after submission.</p>}

              {resolved && (
                <div aria-live="polite" className="mt-6 rounded-md border border-[var(--accent-soft)]/50 bg-[var(--raised)] p-5">
                  <p className="tag text-[var(--accent-soft)]">The reveal · 11:15</p>
                  <h3 className="mt-2 text-2xl font-black">GOAL! Davos score.</h3>
                  <p className="mt-2 text-sm leading-relaxed text-paper">
                    Three seconds after the penalty at 11:12, Rasmus Asplund scores the opening goal at 11:15.
                  </p>
                  <div className="mt-4 flex flex-wrap gap-2">
                    <span className="rounded-md bg-black/15 px-3 py-2 text-sm font-semibold">Your answer: {answer === "goal" ? "Goal" : "No Goal"}</span>
                    <span className="rounded-md bg-black/15 px-3 py-2 text-sm font-extrabold text-[var(--accent)]">{correct ? "Correct" : "Not quite"} · +{demoPoints} demo pts</span>
                  </div>
                  <p className="mt-3 text-xs text-paper/75">Example scoring: 10 for correct, 2 for taking part. No official team points are awarded.</p>
                </div>
              )}
            </section>

            <aside className="min-w-0 space-y-4">
              <section className="overflow-hidden rounded-md border border-white/15 bg-[var(--surface)]">
                <div className="grid grid-cols-[minmax(0,1fr)_minmax(86px,35%)] items-end gap-1 px-4 pt-4">
                  <div className="min-w-0 self-center">
                    <p className="tag text-[var(--accent-soft)]">Hitsch says</p>
                    <h3 className="mt-1 text-lg font-extrabold">Think fast!</h3>
                    <p className="mt-2 text-xs text-paper/75">A little hockey knowledge can go a long way.</p>
                  </div>
                  <img src={`/images/mascots/${teamId}_mascot1.png`} alt={`Hitsch wearing ${theme.name} colours`} onError={(event) => { const img = event.currentTarget; if (!img.src.endsWith("/images/mascots/welcome_mascot.png")) img.src = "/images/mascots/welcome_mascot.png"; }} className="max-h-48 w-full self-end object-contain object-bottom" />
                </div>
              </section>

              <section className="rounded-md border border-white/15 bg-[var(--surface)] p-4">
                <h3 className="text-sm font-extrabold">Knowledge view</h3>
                <p className="mt-1 text-xs text-paper/75">Compare how the same moment is explained.</p>
                <div className="mt-3 grid grid-cols-2 gap-2">
                  {(["beginner", "expert"] as Level[]).map((level) => (
                    <button key={level} type="button" aria-pressed={view === level} onClick={() => setView(level)} className={`min-h-11 rounded-md border px-2 text-sm font-bold ${view === level ? "border-[var(--accent)] bg-[var(--accent)] text-ink" : "border-white/20 bg-white/5 text-paper hover:bg-white/10"}`}>
                      {level === "beginner" ? "Beginner" : "Expert"}
                    </button>
                  ))}
                </div>
                <div className="mt-4 rounded-md bg-black/15 p-4 text-sm leading-relaxed text-paper">
                  {view === "beginner" ? (
                    <p>A player from the opposing team has to leave the ice temporarily. Davos gets to play with one extra player. That makes attacking easier.</p>
                  ) : (
                    <div className="space-y-2">
                      <p>A slashing penalty to Aiden Fink puts Davos on a 5-on-4 power play.</p>
                      <p>No verified shot xG or tracking coordinates are provided for this scene in the demo. The outcome will be revealed after your answer.</p>
                    </div>
                  )}
                </div>
                <p className="mt-2 text-[11px] text-paper/75">View switch is for demonstrating both explanation styles; it does not change your saved level.</p>
              </section>

              <section className="rounded-md border border-white/15 bg-[var(--surface)] p-4">
                <h3 className="text-sm font-extrabold">Round status</h3>
                <div className="mt-3 flex items-center justify-between gap-3 text-sm">
                  <span className="text-paper/75">Response</span><span className="font-bold">{resolved ? "Submitted" : "Not submitted"}</span>
                </div>
                <div className="mt-2 flex items-center justify-between gap-3 text-sm">
                  <span className="text-paper/75">Demo points</span><span className="font-bold text-[var(--accent)]">{demoPoints}</span>
                </div>
                <button type="button" onClick={() => resolved ? setConfirmReset(true) : navigate("/challenges")} className="mt-4 flex min-h-11 w-full items-center justify-center gap-2 rounded-md border border-white/25 px-3 text-sm font-bold hover:bg-white/10">
                  {resolved ? <><Icon name="refresh" size={17} /> Reset demo round</> : "Return to hub"}
                </button>
                {confirmReset && <div className="mt-3 rounded-md border border-white/20 bg-black/15 p-3 text-sm">
                  <p>Reset this local practice answer?</p>
                  <div className="mt-3 flex gap-2"><button type="button" onClick={resetDemo} className="min-h-10 rounded-md bg-[var(--accent)] px-4 font-bold text-ink">Reset</button><button type="button" onClick={() => setConfirmReset(false)} className="min-h-10 rounded-md border border-white/25 px-4">Cancel</button></div>
                </div>}
              </section>
            </aside>
          </div>
        </div>
      </div>
    </main>
  );
}
