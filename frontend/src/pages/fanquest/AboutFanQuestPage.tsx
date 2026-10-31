import { useState, type CSSProperties, type ReactNode } from "react";
import { useNavigate } from "react-router";

/**
 * About Fan Quest — informational page for the Spengler Cup 2026 concept.
 * The demo uses historical 2025 match data, not a 2026 live feed.
 * No extra libraries are required beyond React, React Router and Tailwind.
 */

type TeamId = "hcd" | "scl" | "man" | "usc" | "fhc" | "ilv";
type IconName =
  | "home" | "trophy" | "chart" | "users" | "brain" | "info"
  | "arrow" | "check" | "clock" | "target" | "shield" | "play"
  | "book" | "database" | "sparkles" | "pause" | "lock" | "help"
  | "flag" | "chevron" | "star";

type TeamTheme = {
  name: string;
  page: string;
  sidebar: string;
  surface: string;
  surfaceRaised: string;
  accent: string;
  accentSoft: string;
};

// Same values as the current KnowledgeLevelPage / MyTeamPage / LeaderboardPage.
const THEMES: Record<TeamId, TeamTheme> = {
  hcd: { name: "HC Davos", page: "#07162D", sidebar: "#081B33", surface: "#102B4B", surfaceRaised: "#18395B", accent: "#E6B93D", accentSoft: "#4CCDDD" },
  scl: { name: "SCL Tigers", page: "#20161B", sidebar: "#2B1820", surface: "#40222C", surfaceRaised: "#552C35", accent: "#F5C849", accentSoft: "#FF7886" },
  man: { name: "Adler Mannheim", page: "#071D38", sidebar: "#0A305A", surface: "#124A78", surfaceRaised: "#1D6090", accent: "#59D3E8", accentSoft: "#F07D86" },
  usc: { name: "U.S. Collegiate Selects", page: "#171528", sidebar: "#241D3A", surface: "#352943", surfaceRaised: "#473556", accent: "#F16A71", accentSoft: "#A8C9FF" },
  fhc: { name: "Frölunda HC", page: "#10271F", sidebar: "#123227", surface: "#204637", surfaceRaised: "#2A5846", accent: "#F17679", accentSoft: "#9ADEB4" },
  ilv: { name: "Ilves Tampere", page: "#14251F", sidebar: "#193427", surface: "#294835", surfaceRaised: "#345841", accent: "#F0C94C", accentSoft: "#9FE2A5" },
};

const MENU: { label: string; path: string; icon: IconName }[] = [
  { label: "Home", path: "/home", icon: "home" },
  { label: "Challenges", path: "/challenges", icon: "trophy" },
  { label: "Leaderboard", path: "/leaderboard", icon: "chart" },
  { label: "My Team", path: "/my-team", icon: "users" },
  { label: "Knowledge Level", path: "/knowledge-level", icon: "brain" },
  { label: "About Fan Quest", path: "/about", icon: "info" },
];

function Icon({ name, size = 20 }: { name: IconName; size?: number }) {
  const artwork: Record<IconName, ReactNode> = {
    home: <><path d="m3 11 9-8 9 8"/><path d="M5 10v11h14V10M9 21v-7h6v7"/></>,
    trophy: <><path d="M8 4h8v7a4 4 0 0 1-8 0V4Z"/><path d="M8 6H4v3a4 4 0 0 0 4 4M16 6h4v3a4 4 0 0 1-4 4M12 15v5M8 22h8"/></>,
    chart: <><path d="M4 20v-7h3v7M10 20V9h3v11M16 20V4h3v16"/></>,
    users: <><circle cx="9" cy="8" r="3"/><path d="M3 21v-2a6 6 0 0 1 12 0v2M17 5a3 3 0 0 1 0 6M18 14a5 5 0 0 1 3 5v2"/></>,
    brain: <><path d="M12 18V5a3 3 0 0 0-5.7-1.3A4 4 0 0 0 4 10a4 4 0 0 0 1 7.6A3.5 3.5 0 0 0 12 18ZM12 18V5a3 3 0 0 1 5.7-1.3A4 4 0 0 1 20 10a4 4 0 0 1-1 7.6A3.5 3.5 0 0 1 12 18Z"/></>,
    info: <><circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 7h.01"/></>,
    arrow: <path d="M4 12h16m-6-6 6 6-6 6"/>,
    check: <path d="m5 12 4 4L19 6"/>,
    clock: <><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></>,
    target: <><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/></>,
    shield: <><path d="M12 2 4 5v6c0 5 3.5 8.5 8 11 4.5-2.5 8-6 8-11V5l-8-3Z"/><path d="m8 12 3 3 5-6"/></>,
    play: <path d="m8 5 12 7-12 7V5Z"/>,
    book: <><path d="M12 5c-3-2-6-2-9-1v15c3-1 6-1 9 1 3-2 6-2 9-1V4c-3-1-6-1-9 1Z"/><path d="M12 5v15"/></>,
    database: <><ellipse cx="12" cy="5" rx="9" ry="3"/><path d="M3 5v14c0 2 4 3 9 3s9-1 9-3V5M3 12c0 2 4 3 9 3s9-1 9-3"/></>,
    sparkles: <><path d="m12 2 2.5 7.5L22 12l-7.5 2.5L12 22l-2.5-7.5L2 12l7.5-2.5L12 2Z"/></>,
    pause: <><rect x="6" y="5" width="4" height="14" rx="1"/><rect x="14" y="5" width="4" height="14" rx="1"/></>,
    lock: <><rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/></>,
    help: <><circle cx="12" cy="12" r="9"/><path d="M9 9a3 3 0 0 1 6 1c0 2-3 2-3 4M12 18h.01"/></>,
    flag: <><path d="M4 22V3M4 4c6-4 10 4 16 0v11c-6 4-10-4-16 0"/></>,
    chevron: <path d="m6 9 6 6 6-6"/>,
    star: <path d="m12 2 3 6.5 7 .9-5 4.9 1.2 7-6.2-3.3-6.2 3.3 1.2-7-5-4.9 7-.9L12 2Z"/>,
  };
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {artwork[name]}
    </svg>
  );
}

const steps: { icon: IconName; number: string; title: string; text: string }[] = [
  { icon: "users", number: "01", title: "Pick your team", text: "Choose one of the six teams and make Fan Quest your own with team colours and a matching Hitsch." },
  { icon: "brain", number: "02", title: "Choose your level", text: "Start with beginner-friendly explanations and unlock deeper insights as you progress." },
  { icon: "target", number: "03", title: "Play in the breaks", text: "Predict moments and answer quick hockey questions during short breaks and intermissions." },
  { icon: "trophy", number: "04", title: "Support your team", text: "Earn points for your fan profile and compare fan-team performance on the leaderboard." },
];

const frequentlyAsked: { question: string; answer: string }[] = [
  {
    question: "Is this showing live Spengler Cup 2026 data?",
    answer: "Not yet. This is a hackathon prototype for the 2026 fan experience. Its match examples and replay concepts use historical 2025 data; no live 2026 feed is connected.",
  },
  {
    question: "Can I explore without an account?",
    answer: "Yes. The current frontend can be explored as a guest. Account registration and persistent, cross-device scores are planned features and are not implemented as a real service in this demo.",
  },
  {
    question: "Why are some challenges locked?",
    answer: "The full concept unlocks short games during play stoppages and longer games during intermissions. The Challenges page lets you simulate those phases for the demo.",
  },
  {
    question: "Do beginner and expert fans get different situations?",
    answer: "They can explore the same hockey moments. Beginner explanations use everyday language; expert explanations add terminology and statistics when available. Scoring balance will be tested before a real launch.",
  },
  {
    question: "Are the current rankings and points official?",
    answer: "No. Prototype challenge scores and the fan leaderboard are demo values. Verified scoring and anti-cheating checks would need a backend in the live version.",
  },
];

export default function AboutFanQuestPage() {
  const navigate = useNavigate();
  const [profile] = useState(() => ({
    team: localStorage.getItem("hitsch-fan-quest.team") ?? "hcd",
    nickname: localStorage.getItem("hitsch-fan-quest.nickname")?.trim() || "Guest fan",
    level: localStorage.getItem("hitsch-fan-quest.level") === "expert" ? "expert" : "beginner",
  }));
  const [expandedFaq, setExpandedFaq] = useState<number | null>(0);

  const teamId: TeamId = Object.prototype.hasOwnProperty.call(THEMES, profile.team)
    ? (profile.team as TeamId)
    : "hcd";
  const theme = THEMES[teamId];
  const cssTheme = {
    "--page": theme.page,
    "--sidebar": theme.sidebar,
    "--surface": theme.surface,
    "--raised": theme.surfaceRaised,
    "--accent": theme.accent,
    "--accent-soft": theme.accentSoft,
  } as CSSProperties;

  const navigation = MENU.map(({ label, path, icon }) => {
    const active = path === "/about";
    return (
      <button
        type="button"
        key={path}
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
      {/* Sidebar — consistent with the other overview pages. */}
      <aside className="sticky top-0 hidden h-svh flex-col overflow-y-auto border-r border-white/10 bg-[var(--sidebar)] px-4 py-7 lg:flex">
        <div className="mb-9 px-3">
          <img src="/images/background/mountain_white.png" alt="" className="h-12 w-28 object-contain object-left" />
          <p className="display mt-2 text-xl text-paper">Hitsch<span className="text-volt">.</span><br />Fan Quest</p>
        </div>
        <nav aria-label="Main navigation" className="flex flex-col gap-1">{navigation}</nav>
        <div className="mt-auto border border-white/10 bg-[var(--surface)] p-3">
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

      {/* Main content */}
      <div className="min-w-0 px-4 pb-[calc(6rem_+_env(safe-area-inset-bottom))] pt-4 sm:px-6 lg:px-9 lg:pb-10 lg:pt-7 xl:px-12">
        <header className="mb-5 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="lg:hidden">
              <img src="/images/background/mountain_white.png" alt="" className="h-8 w-20 object-contain object-left" />
              <p className="text-base font-extrabold text-volt">Hitsch Fan Quest</p>
            </div>
            <div className="hidden lg:block">
              <p className="tag text-[var(--accent-soft)]">Spengler Cup Davos 2026</p>
              <h1 className="display mt-1 text-2xl">About Fan Quest</h1>
            </div>
          </div>
          <img src="/images/background/spengler_cup.png" alt="Spengler Cup Davos" className="h-12 w-12 object-contain sm:h-14 sm:w-14" />
        </header>
        <nav aria-label="Main navigation" className="fixed inset-x-0 bottom-0 z-50 grid grid-cols-6 gap-1 border-t border-white/15 bg-[var(--sidebar)] px-2 pt-2 pb-[calc(0.5rem_+_env(safe-area-inset-bottom))] shadow-[0_-8px_24px_rgba(0,0,0,0.2)] lg:hidden">{navigation}</nav>

        <div className="stagger mx-auto max-w-[1180px] space-y-5">
          <div>
            <p className="tag text-[var(--accent-soft)]">THE STORY BEHIND THE QUEST</p>
            <h2 className="display mt-2 text-3xl sm:text-4xl">Hockey is more than a score.</h2>
            <p className="mt-2 max-w-2xl text-sm leading-relaxed text-paper/75 sm:text-base">Learn the game, understand the big moments and cheer for your team — with Hitsch by your side.</p>
          </div>

          {/* Hero: white-on-dark, Hitsch on the right on all viewport widths. */}
          <section className="grid min-h-[255px] grid-cols-[minmax(0,1fr)_minmax(100px,33%)] items-center overflow-hidden rounded-md border border-white/15 bg-[var(--surface)] sm:min-h-[305px]">
            <div className="min-w-0 px-4 py-7 sm:px-7 lg:px-9">
              <span className="inline-flex rounded-full border border-white/20 bg-[var(--raised)] px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider text-[var(--accent-soft)]">A fan-first experience</span>
              <h3 className="mt-4 max-w-xl text-2xl font-black leading-tight tracking-tight sm:text-4xl">Feel the action.<br /><span className="text-[var(--accent)]">Understand the game.</span></h3>
              <p className="mt-3 max-w-lg text-sm leading-relaxed text-paper/75 sm:text-base">Whether it is your first hockey game or your hundredth, Fan Quest turns game events and statistics into simple, fun challenges.</p>
              <button type="button" onClick={() => navigate("/challenges")} className="mt-5 inline-flex min-h-11 items-center gap-2 rounded-md bg-[var(--accent)] px-4 py-3 text-sm font-extrabold text-ink transition-colors hover:brightness-110 sm:px-6">Explore challenges <Icon name="arrow" size={18} /></button>
            </div>
            <div className="flex h-full min-w-0 items-end justify-center pr-1 pt-5 sm:pr-4">
              <img
                src={`/images/mascots/${teamId}_mascot1.png`}
                onError={(event) => {
                  const image = event.currentTarget;
                  if (!image.src.endsWith("/images/mascots/welcome_mascot.png")) image.src = "/images/mascots/welcome_mascot.png";
                }}
                alt={`Hitsch wearing ${theme.name} colours`}
                className="max-h-[240px] w-full object-contain object-bottom sm:max-h-[305px]"
              />
            </div>
          </section>

          {/* Core user journey */}
          <section aria-labelledby="how-it-works" className="space-y-4">
            <div>
              <p className="tag text-[var(--accent-soft)]">GET STARTED</p>
              <h3 id="how-it-works" className="mt-1 text-2xl font-extrabold">How Fan Quest works</h3>
            </div>
            <div className="grid grid-cols-2 gap-2 sm:gap-3">
              {steps.map((step) => (
                <article key={step.number} className="flex min-w-0 flex-col rounded-md border border-white/15 bg-[var(--surface)] p-3 [overflow-wrap:anywhere] sm:p-5">
                  <div className="flex items-center justify-between">
                    <span className="flex h-11 w-11 items-center justify-center rounded-md bg-[var(--raised)] text-[var(--accent)]"><Icon name={step.icon} size={23} /></span>
                    <span className="text-xl font-black text-[var(--accent-soft)]">{step.number}</span>
                  </div>
                  <h4 className="mt-5 text-lg font-extrabold">{step.title}</h4>
                  <p className="mt-2 text-sm leading-relaxed text-paper/75">{step.text}</p>
                </article>
              ))}
            </div>
          </section>

          {/* Timing overview */}
          <section aria-labelledby="when-to-play" className="rounded-md border border-white/15 bg-[var(--surface)] p-3 sm:p-7">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="tag text-[var(--accent-soft)]">GAME-DAY EXPERIENCE</p>
                <h3 id="when-to-play" className="mt-1 text-2xl font-extrabold">When can you play?</h3>
              </div>
              <span className="rounded-full border border-white/20 px-3 py-1.5 text-xs font-semibold text-paper/75">2026 concept · demo simulation</span>
            </div>
            <div className="mt-5 grid grid-cols-3 gap-2 sm:gap-3">
              <article className="min-w-0 rounded-md bg-[var(--raised)] p-2 [overflow-wrap:anywhere] sm:p-4">
                <span className="inline-flex h-10 w-10 items-center justify-center rounded-md bg-white/10 text-[var(--accent-soft)]"><Icon name="clock" /></span>
                <h4 className="mt-3 text-base font-extrabold">Short break</h4>
                <p className="mt-2 text-sm leading-snug text-paper/75 sm:leading-relaxed">Quick questions such as “Goal or Not?” are designed for short stoppages in play.</p>
              </article>
              <article className="min-w-0 rounded-md bg-[var(--raised)] p-2 [overflow-wrap:anywhere] sm:p-4">
                <span className="inline-flex h-10 w-10 items-center justify-center rounded-md bg-white/10 text-[var(--accent-soft)]"><Icon name="pause" /></span>
                <h4 className="mt-3 text-base font-extrabold">Intermission</h4>
                <p className="mt-2 text-sm leading-snug text-paper/75 sm:leading-relaxed">More time means longer challenges: a period quiz or a team-vs-team fan round.</p>
              </article>
              <article className="min-w-0 rounded-md bg-[var(--raised)] p-2 [overflow-wrap:anywhere] sm:p-4">
                <span className="inline-flex h-10 w-10 items-center justify-center rounded-md bg-white/10 text-[var(--accent-soft)]"><Icon name="book" /></span>
                <h4 className="mt-3 text-base font-extrabold">Practice anytime</h4>
                <p className="mt-2 text-sm leading-snug text-paper/75 sm:leading-relaxed">Explore challenges outside the live match flow. Practice does not count toward the official fan duel.</p>
              </article>
            </div>
            <p className="mt-4 text-xs leading-relaxed text-paper/75">The final timing depends on actual match events and available data. In the current prototype, the phases are switched manually on the Challenges page.</p>
          </section>

          {/* Knowledge personalization + draft scoring */}
          <div className="grid gap-4 xl:grid-cols-2">
            <section className="flex flex-col rounded-md border border-white/15 bg-[var(--surface)] p-5 sm:p-7">
              <p className="tag text-[var(--accent-soft)]">PERSONALIZED LEARNING</p>
              <h3 className="mt-2 text-2xl font-extrabold">One moment. Two perspectives.</h3>
              <p className="mt-2 text-sm leading-relaxed text-paper/75">Everyone can explore the same game situation. Hitsch adjusts how it is explained.</p>
              <div className="mt-5 space-y-3">
                <div className="rounded-md border border-white/10 bg-[var(--raised)] p-4">
                  <div className="flex items-center gap-2 text-sm font-extrabold text-[var(--accent-soft)]"><Icon name="book" /> Beginner</div>
                  <p className="mt-2 text-sm text-paper">“One player is sent to the penalty box, so the other team has one extra player on the ice.”</p>
                </div>
                <div className="rounded-md border border-white/10 bg-[var(--raised)] p-4">
                  <div className="flex items-center gap-2 text-sm font-extrabold text-[var(--accent-soft)]"><Icon name="brain" /> Expert</div>
                  <p className="mt-2 text-sm text-paper">“A penalty creates a 5-on-4 power play. Advanced context can include shot quality and positioning.”</p>
                </div>
              </div>
              <button type="button" onClick={() => navigate("/knowledge-level")} className="mt-auto inline-flex min-h-11 items-center gap-2 self-start pt-5 text-sm font-bold text-[var(--accent)] hover:underline">Compare knowledge levels <Icon name="arrow" size={17} /></button>
            </section>

            <section className="flex flex-col rounded-md border border-white/15 bg-[var(--surface)] p-5 sm:p-7">
              <p className="tag text-[var(--accent-soft)]">FAIR & TRANSPARENT</p>
              <h3 className="mt-2 text-2xl font-extrabold">How points are intended to work</h3>
              <p className="mt-2 text-sm leading-relaxed text-paper/75">Our scoring system is still a proposal. The current playable prototype uses simplified demo points.</p>
              <div className="mt-5 space-y-3">
                <div className="flex gap-3 rounded-md bg-[var(--raised)] p-4">
                  <span className="mt-0.5 text-[var(--accent)]"><Icon name="target" /></span>
                  <div><p className="font-bold">Goal or Not? · draft rule</p><p className="mt-1 text-sm text-paper/75">Correct: 5 base points plus an xG-based surprise bonus. Incorrect: 0 points.</p></div>
                </div>
                <div className="flex gap-3 rounded-md bg-[var(--raised)] p-4">
                  <span className="mt-0.5 text-[var(--accent)]"><Icon name="star" /></span>
                  <div><p className="font-bold">Quizzes · draft rule</p><p className="mt-1 text-sm text-paper/75">Usually 10 points for a correct answer; harder expert questions may have a different value.</p></div>
                </div>
                <div className="flex gap-3 rounded-md bg-[var(--raised)] p-4">
                  <span className="mt-0.5 text-[var(--accent)]"><Icon name="users" /></span>
                  <div><p className="font-bold">Fan Duel · fair team comparison</p><p className="mt-1 text-sm text-paper/75">Teams are compared by average points per participating fan, not simply by total fan count.</p></div>
                </div>
              </div>
              <p className="mt-4 text-xs leading-relaxed text-paper/75">For clarity: the current Goal or Not? demo awards 10 points for a correct answer or 2 participation points. The proposed xG rule is not connected yet.</p>
              <button type="button" onClick={() => navigate("/leaderboard")} className="mt-auto inline-flex min-h-11 items-center gap-2 self-start pt-5 text-sm font-bold text-[var(--accent)] hover:underline">Explore the leaderboard <Icon name="arrow" size={17} /></button>
            </section>
          </div>

          {/* What is real, what is planned? */}
          <section aria-labelledby="data-and-transparency" className="rounded-md border border-ink/10 bg-paper p-5 text-ink sm:p-7">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="tag text-blue">THE DATA BEHIND THE EXPERIENCE</p>
                <h3 id="data-and-transparency" className="mt-2 text-2xl font-black">Built on real hockey. Designed for 2026.</h3>
              </div>
              <span className="rounded-full bg-paper px-3 py-1.5 text-xs font-bold text-blue">Hackathon prototype</span>
            </div>
            <div className="mt-5 grid grid-cols-2 gap-2 sm:gap-3">
              <div className="min-w-0 rounded-md border border-ink/10 bg-white p-3 [overflow-wrap:anywhere] sm:p-4">
                <div className="flex flex-col items-start gap-2 text-blue sm:flex-row sm:items-center"><Icon name="database" /><span className="text-sm font-extrabold">2025 · Historical match data</span></div>
                <p className="mt-2 text-sm leading-relaxed text-ink/60">Our demonstration is based on historical Spengler Cup 2025 match events and statistics. Scenarios are replayed rather than shown live.</p>
              </div>
              <div className="min-w-0 rounded-md border border-ink/10 bg-white p-3 [overflow-wrap:anywhere] sm:p-4">
                <div className="flex flex-col items-start gap-2 text-blue sm:flex-row sm:items-center"><Icon name="flag" /><span className="text-sm font-extrabold">2026 · Intended fan experience</span></div>
                <p className="mt-2 text-sm leading-relaxed text-ink/60">The goal is to support fans during the Spengler Cup 2026 with timely challenges, explanations and team-based engagement.</p>
              </div>
            </div>
            <div className="mt-4 flex items-start gap-3 rounded-md bg-paper p-4">
              <span className="shrink-0 text-blue"><Icon name="shield" size={22}/></span>
              <p className="text-sm leading-relaxed text-ink/60">Some features shown elsewhere in this prototype — including rankings, demo scores, registration and match-phase controls — are simulations. Real-time connections, verified scoring, account handling and rights clearance are future integration tasks.</p>
            </div>
          </section>

          {/* Functional FAQ accordion */}
          <section aria-labelledby="faq-title" className="rounded-md border border-white/15 bg-[var(--surface)] p-5 sm:p-7">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-md bg-[var(--raised)] text-[var(--accent)]"><Icon name="help" size={23}/></div>
              <div>
                <p className="tag text-[var(--accent-soft)]">GOOD TO KNOW</p>
                <h3 id="faq-title" className="text-2xl font-extrabold">Frequently asked questions</h3>
              </div>
            </div>
            <div className="mt-5 divide-y divide-white/10 border-t border-white/10">
              {frequentlyAsked.map((item, index) => {
                const isExpanded = expandedFaq === index;
                return (
                  <div key={item.question} className="py-1">
                    <button
                      type="button"
                      aria-expanded={isExpanded}
                      aria-controls={`faq-answer-${index}`}
                      onClick={() => setExpandedFaq(isExpanded ? null : index)}
                      className="flex min-h-14 w-full items-center justify-between gap-4 py-3 text-left text-sm font-bold focus-visible:outline-2 focus-visible:outline-[var(--accent)] sm:text-base"
                    >
                      <span>{item.question}</span>
                      <span className={`shrink-0 text-[var(--accent)] transition-transform ${isExpanded ? "rotate-180" : ""}`}><Icon name="chevron" /></span>
                    </button>
                    {isExpanded && (
                      <p id={`faq-answer-${index}`} className="max-w-3xl pb-4 pr-6 text-sm leading-relaxed text-paper/75">{item.answer}</p>
                    )}
                  </div>
                );
              })}
            </div>
          </section>

          {/* CTA */}
          <section className="flex flex-col gap-4 rounded-md border border-white/15 bg-[var(--surface)] p-5 sm:flex-row sm:items-center sm:justify-between sm:p-7">
            <div>
              <p className="tag text-[var(--accent-soft)]">YOUR QUEST STARTS HERE</p>
              <h3 className="mt-2 text-2xl font-extrabold">Ready to see hockey differently?</h3>
              <p className="mt-2 text-sm text-paper/75">Explore the challenges and learn what makes every moment matter.</p>
            </div>
            <button type="button" onClick={() => navigate("/challenges")} className="inline-flex min-h-12 shrink-0 items-center justify-center gap-2 rounded-md bg-[var(--accent)] px-5 py-3 text-sm font-extrabold text-ink hover:brightness-110">Explore challenges <Icon name="arrow" size={18} /></button>
          </section>
          <p className="pb-4 text-center text-xs leading-relaxed text-paper/75">Hitsch Fan Quest · Student hackathon prototype · 2025 historical data / 2026 concept</p>
        </div>
      </div>
    </main>
  );
}
