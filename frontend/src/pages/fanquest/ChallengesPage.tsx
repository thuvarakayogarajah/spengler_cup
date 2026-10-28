import { useState, type CSSProperties, type ReactNode } from "react";
import { Navigate, useNavigate, useParams } from "react-router";

// Hitsch Fan Quest — Challenges Hub (frontend demo)
// 2025 match data is intended for replay; the 2026 live version needs real triggers.
// No real match clock, account verification, or points calculation is implemented here.

type TeamId = "hcd" | "scl" | "man" | "usc" | "fhc" | "ilv";
type MatchPhase = "playing" | "short_break" | "intermission" | "finished";
type ChallengeId = "goal" | "period" | "duel";
type ChallengeStatus = "available" | "upcoming" | "closed" | "completed" | "practice";
type IconName =
  | "home" | "trophy" | "chart" | "users" | "brain" | "info" | "bell"
  | "clock" | "target" | "lock" | "check" | "arrow" | "bolt" | "eye"
  | "sliders" | "shield" | "sparkles" | "chevron" | "user";

type TeamTheme = {
  name: string;
  page: string;
  sidebar: string;
  surface: string;
  surfaceRaised: string;
  accent: string;
  accentSoft: string;
};

// Matches the HomePage theme keys. If Codex centralises them later,
// both pages can import the same shared theme map.
const TEAM_THEMES: Record<TeamId, TeamTheme> = {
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

const PHASES: { id: MatchPhase; label: string; explanation: string }[] = [
  { id: "playing", label: "Game in progress", explanation: "Break challenges are waiting for the next pause." },
  { id: "short_break", label: "Short break", explanation: "Quick-fire rounds become available." },
  { id: "intermission", label: "Intermission", explanation: "The period quiz and Fan Duel open." },
  { id: "finished", label: "Final whistle", explanation: "This match's challenge windows have closed." },
];

const CHALLENGES: {
  id: ChallengeId;
  title: string;
  kicker: string;
  summary: string;
  icon: IconName;
  unlock: MatchPhase;
  when: string;
  duration: string;
  detail: string;
}[] = [
  {
    id: "goal",
    title: "Goal or Not?",
    kicker: "QUICK CHALLENGE",
    summary: "See a shot situation. Predict whether the puck goes in.",
    icon: "target",
    unlock: "short_break",
    when: "Short breaks",
    duration: "30–90 sec concept",
    detail: "A shot scene is displayed on an ice rink. Choose Goal or No Goal, then discover the result and why the moment mattered.",
  },
  {
    id: "period",
    title: "Period Quiz",
    kicker: "INTERMISSION QUIZ",
    summary: "How well did you follow the last period?",
    icon: "brain",
    unlock: "intermission",
    when: "Intermissions",
    duration: "5–10 min concept",
    detail: "Answer questions about the period that just ended. Beginners get straightforward explanations; experts get more analytical context.",
  },
  {
    id: "duel",
    title: "Fan Duel",
    kicker: "TEAM CHALLENGE",
    summary: "Make predictions and represent your chosen team.",
    icon: "trophy",
    unlock: "intermission",
    when: "Intermissions",
    duration: "5–10 min concept",
    detail: "A set of shot predictions contributes to a team competition. In the full product, a server will validate answers and calculate fair team results.",
  },
];

function Icon({ name, size = 22 }: { name: IconName; size?: number }) {
  const artwork: Record<IconName, ReactNode> = {
    home: <><path d="m3 11 9-8 9 8" /><path d="M5 10v11h14V10M9 21v-7h6v7" /></>,
    trophy: <><path d="M8 4h8v7a4 4 0 0 1-8 0V4Z" /><path d="M8 6H4v3a4 4 0 0 0 4 4M16 6h4v3a4 4 0 0 1-4 4M12 15v5M8 22h8" /></>,
    chart: <><path d="M4 20v-7h3v7M10 20V9h3v11M16 20V4h3v16" /></>,
    users: <><circle cx="9" cy="8" r="3" /><path d="M3 21v-2a6 6 0 0 1 12 0v2M17 5a3 3 0 0 1 0 6M18 14a5 5 0 0 1 3 5v2" /></>,
    user: <><circle cx="12" cy="8" r="4" /><path d="M5 21v-2a7 7 0 0 1 14 0v2" /></>,
    brain: <><path d="M12 18V5a3 3 0 0 0-5.7-1.3A4 4 0 0 0 4 10a4 4 0 0 0 1 7.6A3.5 3.5 0 0 0 12 18ZM12 18V5a3 3 0 0 1 5.7-1.3A4 4 0 0 1 20 10a4 4 0 0 1-1 7.6A3.5 3.5 0 0 1 12 18Z" /></>,
    info: <><circle cx="12" cy="12" r="9" /><path d="M12 11v5M12 7h.01" /></>,
    bell: <><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4" /></>,
    clock: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>,
    target: <><circle cx="12" cy="12" r="9" /><circle cx="12" cy="12" r="5" /><circle cx="12" cy="12" r="1" /></>,
    lock: <><rect x="5" y="10" width="14" height="11" rx="2" /><path d="M8 10V7a4 4 0 0 1 8 0v3" /></>,
    check: <path d="m5 12 4 4L19 6" />,
    arrow: <><path d="M4 12h16m-6-6 6 6-6 6" /></>,
    bolt: <path d="m13 2-9 12h7l-1 8 10-12h-7l0-8Z" />,
    eye: <><path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12Z" /><circle cx="12" cy="12" r="3" /></>,
    sliders: <><path d="M4 6h16M4 12h16M4 18h16" /><circle cx="8" cy="6" r="2" fill="currentColor" stroke="none" /><circle cx="16" cy="12" r="2" fill="currentColor" stroke="none" /><circle cx="10" cy="18" r="2" fill="currentColor" stroke="none" /></>,
    shield: <><path d="M12 2 4 5v6c0 5 3.5 8.5 8 11 4.5-2.5 8-6 8-11V5l-8-3Z" /><path d="m8 12 3 3 5-6" /></>,
    sparkles: <><path d="m12 2 2 7 7 3-7 2-2 8-2-8-7-2 7-3 2-7Z" /></>,
    chevron: <path d="m9 18 6-6-6-6" />,
  };
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {artwork[name]}
    </svg>
  );
}

function statusLabel(status: ChallengeStatus) {
  switch (status) {
    case "available": return "Available now";
    case "practice": return "Practice preview";
    case "completed": return "Completed · demo";
    case "closed": return "Window closed";
    default: return "Locked";
  }
}

export default function ChallengesPage() {
  const navigate = useNavigate();
  const { challengeId } = useParams<{ challengeId: string }>();
  const [profile] = useState(() => ({
    team: localStorage.getItem("hitsch-fan-quest.team") ?? "hcd",
    nickname: localStorage.getItem("hitsch-fan-quest.nickname")?.trim() || "Guest fan",
    level: localStorage.getItem("hitsch-fan-quest.level") || "beginner",
    registered: localStorage.getItem("hitsch-fan-quest.registered") === "true",
  }));
  const [phase, setPhase] = useState<MatchPhase>("playing");
  const [practiceMode, setPracticeMode] = useState(false);
  const [completed, setCompleted] = useState<ChallengeId[]>([]);
  const [notice, setNotice] = useState("");
  const [notificationsOpen, setNotificationsOpen] = useState(false);

  const selectedTeam = Object.prototype.hasOwnProperty.call(TEAM_THEMES, profile.team)
    ? (profile.team as TeamId) : "hcd";
  const theme = TEAM_THEMES[selectedTeam];
  const cssTheme = {
    "--page": theme.page,
    "--sidebar": theme.sidebar,
    "--surface": theme.surface,
    "--raised": theme.surfaceRaised,
    "--accent": theme.accent,
    "--accent-soft": theme.accentSoft,
  } as CSSProperties;

  const currentPhase = PHASES.find((item) => item.id === phase)!;
  const selectedChallenge = CHALLENGES.find((item) => item.id === challengeId);

  function getStatus(id: ChallengeId, unlock: MatchPhase): ChallengeStatus {
    if (completed.includes(id)) return "completed";
    if (practiceMode) return "practice";
    if (phase === unlock) return "available";
    if (phase === "finished") return "closed";
    return "upcoming";
  }

  function handleNav(label: string, path: string) {
    if (label === "Challenges" || label === "Home" || label === "Leaderboard" || label === "My Team" || label === "Knowledge Level" || label === "About Fan Quest") {
      navigate(path);
    } else {
      setNotice(`${label} will be available in the next demo page.`);
    }
  }

  const navItems = MENU.map(({ label, icon, path }) => {
    const active = label === "Challenges";
    return (
      <button
        key={label}
        type="button"
        onClick={() => handleNav(label, path)}
        aria-current={active ? "page" : undefined}
        className={`flex min-h-12 min-w-0 items-center justify-center border-l-2 p-2 font-mono text-xs uppercase tracking-[0.08em] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-paper lg:justify-start lg:gap-3 lg:px-4 lg:py-3 lg:text-left ${active ? "border-[var(--accent)] bg-[var(--surface)] text-paper" : "border-transparent text-paper/60 hover:bg-[var(--surface)] hover:text-paper"}`}
      >
        <Icon name={icon} size={20} /><span className="sr-only lg:not-sr-only">{label}</span>
      </button>
    );
  });

  if (challengeId && !selectedChallenge) return <Navigate to="/challenges" replace />;

  return (
    <main style={cssTheme} className="min-h-svh grain bg-[var(--page)] text-paper lg:grid lg:grid-cols-[245px_minmax(0,1fr)]">
      {/* Desktop sidebar - same structure as HomePage */}
      <aside className="sticky top-0 hidden h-svh flex-col overflow-y-auto border-r border-white/10 bg-[var(--sidebar)] px-4 py-7 lg:flex">
        <div className="mb-9 px-3">
          <img src="/images/background/mountain_white.png" alt="" className="h-12 w-28 object-contain object-left" />
          <p className="display mt-2 text-xl text-paper">Hitsch<span className="text-volt">.</span><br />Fan Quest</p>
        </div>
        <nav aria-label="Main navigation" className="flex flex-col gap-1">{navItems}</nav>
        <div className="mt-auto border border-white/10 bg-[var(--surface)] p-3">
          <p className="truncate text-sm font-bold">{profile.nickname}</p>
          <p className="mt-1 text-xs text-paper/75">{theme.name} · {profile.level === "expert" ? "Expert" : "Beginner"}</p>
          <p className="mt-3 rounded-md bg-white/10 px-3 py-2 text-center text-xs font-semibold text-paper/75">Frontend demo</p>
        </div>
      </aside>

      {/* Main content */}
      <div className="min-w-0 px-4 pb-[calc(6rem_+_env(safe-area-inset-bottom))] pt-4 sm:px-6 lg:px-9 lg:pb-10 lg:pt-7 xl:px-12">
        <header className="mb-5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="lg:hidden">
              <img
                src="/images/background/mountain_white.png"
                alt=""
                className="h-8 w-20 object-contain object-left"
              />
              <p className="display text-sm text-paper sm:text-base">Hitsch<span className="text-volt">.</span>Fan Quest</p>
            </div>
            <div className="hidden lg:block">
              <p className="tag text-[var(--accent-soft)]">
                Spengler Cup Davos 2026
              </p>
              <h1 className="display mt-1 text-2xl">Challenges</h1>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-1 sm:gap-3">
            <button
              type="button"
              onClick={() => setNotificationsOpen((previous) => !previous)}
              aria-label="Notifications"
              aria-expanded={notificationsOpen}
              className="flex h-11 w-11 items-center justify-center rounded-md text-paper hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-paper"
            >
              <Icon name="bell" />
            </button>
            <button
              type="button"
              onClick={() => navigate(profile.registered ? "/onboarding/confirm" : "/onboarding/nickname")}
              aria-label={profile.registered ? `Open profile for ${profile.nickname}` : `Profile for ${profile.nickname}: not registered. Register now`}
              title={profile.registered ? profile.nickname : `${profile.nickname} · Register to play`}
              className="relative flex h-11 w-11 items-center justify-center rounded-full border border-white/20 bg-[var(--surface)] text-[var(--accent-soft)] hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-paper"
            >
              <Icon name="user" />
              {!profile.registered && (
                <span aria-hidden="true" className="absolute -right-0.5 -top-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-volt text-[11px] font-black text-ink ring-2 ring-[var(--page)]">
                  !
                </span>
              )}
            </button>
            <img
              src="/images/background/spengler_cup.png"
              alt="Spengler Cup Davos"
              className="h-10 w-10 object-contain sm:h-14 sm:w-14"
            />
          </div>
        </header>
        <nav aria-label="Main navigation" className="fixed inset-x-0 bottom-0 z-50 grid grid-cols-6 gap-1 border-t border-white/15 bg-[var(--sidebar)] px-2 pt-2 pb-[calc(0.5rem_+_env(safe-area-inset-bottom))] shadow-[0_-8px_24px_rgba(0,0,0,0.2)] lg:hidden">{navItems}</nav>
        {notificationsOpen && <p className="mb-4 rounded-md border border-white/15 bg-[var(--surface)] p-3 text-sm" role="status">No notifications are connected in this demo yet.</p>}

        <div className="stagger mx-auto max-w-[1180px]">
          {!selectedChallenge && (<>
          <div className="mb-5 grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3 sm:items-center">
            <div className="min-w-0">
              <p className="tag text-[var(--accent-soft)] sm:text-sm">Your next challenge awaits</p>
              <h2 className="display mt-1 text-2xl sm:text-4xl">Play. Predict. Earn.</h2>
              <p className="mt-2 text-base text-paper/75">Short games for hockey breaks. Bigger rounds for intermissions.</p>
            </div>
            <div className="flex w-28 flex-col items-center gap-1 rounded-md border border-white/15 bg-[var(--surface)] px-2 py-2 text-center sm:w-auto sm:flex-row sm:gap-2 sm:px-3 sm:text-left">
              <img src={`/images/logos/${selectedTeam}_logo.png`} alt="" className="h-8 w-8 shrink-0 object-contain sm:h-10 sm:w-10" />
              <div className="min-w-0"><p className="text-xs text-paper/75 sm:text-sm">Playing for</p><p className="max-w-[160px] text-sm font-bold leading-snug break-words sm:text-base">{theme.name}</p></div>
            </div>
          </div>

          {/* Important separation between planned 2026 experience and replay source */}
          <div className="mb-5 flex flex-wrap items-center gap-2 rounded-md border border-[var(--accent-soft)]/30 bg-[var(--surface)] px-4 py-3 text-base">
            <Icon name="info" size={19} />
            <p><strong>Replay demo:</strong> Challenge flow for the 2026 Fan Quest, illustrated using 2025 match concepts. Times and unlocks below are simulated.</p>
          </div>

          {/* Mascot always to the right, even on narrower layouts */}
          <section className="grid min-h-[215px] grid-cols-[minmax(0,1fr)_minmax(95px,31%)] items-center overflow-hidden rounded-md border border-white/15 bg-[var(--surface)] sm:min-h-[245px]">
            <div className="relative z-10 min-w-0 py-6 pl-4 pr-1 sm:pl-7 lg:pl-9">
              <p className="tag text-[var(--accent-soft)]">Made for match breaks</p>
              <h3 className="display mt-3 text-[clamp(1.6rem,4.6vw,4rem)]">Pause the game.<br /><span className="text-[var(--accent)]">Start the quest.</span></h3>
              <p className="mt-3 max-w-lg text-base leading-relaxed text-paper/75">New challenges unlock at the right moment. Practise anytime without affecting your team's score.</p>
            </div>
            <img
              src={`/images/mascots/${selectedTeam}_mascot1.png`}
              onError={(event) => {
                const image = event.currentTarget;
                if (!image.src.endsWith("/images/mascots/welcome_mascot.png")) image.src = "/images/mascots/welcome_mascot.png";
              }}
              alt={`Hitsch in ${theme.name} colours`}
              className="max-h-[200px] w-full self-end object-contain object-bottom sm:max-h-[255px]"
            />
          </section>

          {/* Demo controls: explicit simulation, not a live feed */}
          <section aria-labelledby="demo-heading" className="mt-5 rounded-md border border-white/15 bg-[var(--surface)] p-4 sm:p-5">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2"><Icon name="sliders" size={20} /><h3 id="demo-heading" className="text-lg font-extrabold">Demo match controls</h3></div>
              <span className="rounded-full bg-white/10 px-3 py-1 text-sm font-bold text-paper/75">SIMULATION · NOT LIVE</span>
            </div>
            <div className="grid grid-cols-4 gap-1 sm:gap-2" role="group" aria-label="Select simulated match phase">
              {PHASES.map((item) => (
                <button
                  type="button"
                  key={item.id}
                  aria-pressed={phase === item.id}
                  onClick={() => { setPhase(item.id); }}
                  className={`min-h-11 min-w-0 rounded-md border px-1 py-2 text-xs leading-tight font-bold break-words transition-colors sm:px-3 sm:text-base ${phase === item.id ? "border-[var(--accent)] bg-[var(--accent)] text-ink" : "border-white/20 bg-white/5 text-paper/75 hover:bg-white/15"}`}
                >{item.label}</button>
              ))}
            </div>
            <p className="mt-3 text-sm text-paper/75">{currentPhase.explanation}</p>
            <label className="mt-4 flex cursor-pointer items-center gap-3 border-t border-white/15 pt-4 text-base">
              <input type="checkbox" checked={practiceMode} onChange={(event) => { setPracticeMode(event.target.checked); }} className="h-5 w-5 accent-volt" />
              <span><strong>Practice Mode</strong> <span className="text-paper/75">· previews anytime · no official points</span></span>
            </label>
          </section>

          {/* Challenge cards */}
          <section aria-labelledby="challenge-list-heading" className="mt-7">
            <div className="mb-4 flex items-end justify-between gap-2">
              <div>
                <h3 id="challenge-list-heading" className="text-xl font-extrabold">Choose a challenge</h3>
                <p className="mt-1 text-sm text-paper/75">Choose a challenge to open its page.</p>
              </div>
              <span className="text-sm font-semibold text-[var(--accent-soft)]">3 CORE GAMES</span>
            </div>
            <div className="grid grid-cols-3 gap-2 sm:gap-4">
              {CHALLENGES.map((challenge) => {
                const status = getStatus(challenge.id, challenge.unlock);
                const positive = status === "available" || status === "practice";
                return (
                  <button
                    key={challenge.id}
                    type="button"
                    onClick={() => navigate(challenge.id === "goal" ? "/challenges/goal-or-not" : `/challenges/${challenge.id}`)}
                    className={`group flex min-h-[245px] min-w-0 flex-col rounded-md border p-2 text-left [overflow-wrap:anywhere] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-paper sm:rounded-md sm:p-5 border-white/15 bg-[var(--surface)] hover:border-white/40`}
                  >
                    <div className="flex flex-col items-start justify-between gap-2 lg:flex-row">
                      <span className="flex h-12 w-12 items-center justify-center rounded-md bg-white/10 text-[var(--accent-soft)]"><Icon name={challenge.icon} size={28} /></span>
                      <span className={`flex max-w-full items-center gap-1 rounded-md border px-1 py-1 text-xs font-bold sm:rounded-full sm:px-2.5 ${positive ? "border-[var(--accent)]/45 bg-white/10 text-[var(--accent)]" : "border-white/20 text-paper/75"}`}>
                        <span className="shrink-0"><Icon name={status === "completed" ? "check" : positive ? "bolt" : "lock"} size={13} /></span><span>{statusLabel(status)}</span>
                      </span>
                    </div>
                    <p className="mt-3 text-xs font-bold uppercase tracking-wide text-[var(--accent-soft)] sm:mt-5 sm:tracking-[0.14em]">{challenge.kicker}</p>
                    <h4 className="mt-1 text-base font-extrabold sm:text-xl">{challenge.title}</h4>
                    <p className="mt-2 text-sm leading-snug text-paper/75 sm:text-base sm:leading-relaxed">{challenge.summary}</p>
                    <div className="mt-auto flex flex-col items-start justify-between gap-2 pt-4 text-sm font-semibold text-paper/75 lg:flex-row lg:items-center sm:pt-5">
                      <span className="flex min-w-0 items-center gap-1.5"><span className="shrink-0"><Icon name="clock" size={16} /></span><span>{challenge.when}</span></span>
                      <span className="flex items-center gap-1 text-[var(--accent)]">Details <Icon name="chevron" size={15} /></span>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          </>)}

          {/* Dedicated challenge detail route. */}
          {selectedChallenge && (
            <section aria-label={`${selectedChallenge.title} preview`} className="mt-4 rounded-md border border-[var(--accent)]/40 bg-[var(--raised)] p-5 sm:p-6">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="tag text-[var(--accent-soft)]">Challenge preview · Demo only</p>
                  <h3 className="mt-1 text-2xl font-extrabold">{selectedChallenge.title}</h3>
                </div>
                <button type="button" onClick={() => navigate("/challenges")} className="rounded-md border border-white/20 px-3 py-2 text-base font-semibold hover:bg-white/10">Back to Challenges</button>
              </div>
              <p className="mt-3 max-w-3xl text-base leading-relaxed text-paper">{selectedChallenge.detail}</p>
              <div className="mt-4 flex flex-wrap gap-2 text-sm font-bold">
                <span className="rounded-md bg-white/10 px-3 py-2">Scheduled: {selectedChallenge.when}</span>
                <span className="rounded-md bg-white/10 px-3 py-2">Format: {selectedChallenge.duration}</span>
                <span className="rounded-md bg-white/10 px-3 py-2">Your view: {profile.level === "expert" ? "Expert" : "Beginner"}</span>
              </div>
              <div className="mt-5 rounded-md bg-black/15 px-4 py-3 text-base text-paper/75">
                {selectedChallenge.id === "goal"
                  ? "Explore the Goal or Not? replay demo. Example points are saved on this device only."
                  : "The complete game with real 2025 event-based questions and points will be connected in the next development step."}
              </div>
              {(getStatus(selectedChallenge.id, selectedChallenge.unlock) === "available" || getStatus(selectedChallenge.id, selectedChallenge.unlock) === "practice") && (
                <button
                  type="button"
                  onClick={() => {
                    if (selectedChallenge.id === "goal") {
                      navigate("/challenges/goal-or-not");
                      return;
                    }
                    setCompleted((ids) => ids.includes(selectedChallenge.id) ? ids : [...ids, selectedChallenge.id]);
                    setNotice(`${selectedChallenge.title} marked complete for this local demo. No points were awarded.`);
                  }}
                  className="mt-4 inline-flex min-h-12 items-center justify-center gap-2 rounded-md bg-[var(--accent)] px-5 py-3 text-base font-extrabold text-ink hover:brightness-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-paper"
                >
                  <Icon name={selectedChallenge.id === "goal" ? "arrow" : "check"} size={18} />
                  {selectedChallenge.id === "goal" ? "Start Goal or Not?" : "Simulate completed round"}
                </button>
              )}
              {getStatus(selectedChallenge.id, selectedChallenge.unlock) === "upcoming" && (
                <p className="mt-4 text-base font-semibold text-paper">This challenge unlocks at the next {selectedChallenge.when.toLowerCase()}. Turn on Practice Mode to preview it now.</p>
              )}
              {getStatus(selectedChallenge.id, selectedChallenge.unlock) === "closed" && <p className="mt-4 text-base text-paper">This match window has ended. You can still explore the rules here.</p>}
              {getStatus(selectedChallenge.id, selectedChallenge.unlock) === "completed" && <p className="mt-4 text-base font-semibold text-[var(--accent)]">Completed in the local demo. No points were awarded.</p>}
            </section>
          )}

          {notice && <div role="status" className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-md border border-white/20 bg-[var(--surface)] p-4 text-base"><span>{notice}</span><button type="button" onClick={() => setNotice("")} className="rounded-md border border-white/30 px-3 py-2 text-sm font-bold hover:bg-white/10">Dismiss</button></div>}

          {!selectedChallenge && <section className="mt-7 rounded-md border border-white/10 bg-[var(--surface)] px-5 py-4">
            <p className="text-base font-extrabold">More game ideas — later</p>
            <div className="mt-3 flex flex-wrap gap-2 text-sm font-semibold text-paper/75">
              {['Tempo Check', 'Rule Blitz', 'Danger Ranking'].map((name) => <span key={name} className="rounded-full border border-white/20 bg-white/5 px-3 py-2">{name} · planned</span>)}
            </div>
          </section>}
        </div>
      </div>
    </main>
  );
}
