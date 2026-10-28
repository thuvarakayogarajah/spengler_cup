import { useState, type CSSProperties, type ReactNode } from "react";
import { useNavigate } from "react-router";

// Frontend demo: colours are design placeholders and can be adjusted later.
// The IDs match the team values saved during onboarding.
type TeamId = "hcd" | "scl" | "man" | "usc" | "fhc" | "ilv";
type IconName =
  | "home"
  | "trophy"
  | "chart"
  | "users"
  | "user"
  | "brain"
  | "info"
  | "bell"
  | "star"
  | "clock"
  | "arrow"
  | "shield"
  | "check";

type TeamTheme = {
  name: string;
  page: string;
  sidebar: string;
  surface: string;
  surfaceRaised: string;
  accent: string;
  accentSoft: string;
};

const TEAM_THEMES: Record<TeamId, TeamTheme> = {
  hcd: {
    name: "HC Davos",
    page: "#07162D",
    sidebar: "#081B33",
    surface: "#102B4B",
    surfaceRaised: "#18395B",
    accent: "#E6B93D",
    accentSoft: "#4CCDDD",
  },
  scl: {
    name: "SCL Tigers",
    page: "#20161B",
    sidebar: "#2B1820",
    surface: "#40222C",
    surfaceRaised: "#552C35",
    accent: "#F5C849",
    accentSoft: "#FF7886",
  },
  man: {
    name: "Adler Mannheim",
    page: "#071D38",
    sidebar: "#0A305A",
    surface: "#124A78",
    surfaceRaised: "#1D6090",
    accent: "#59D3E8",
    accentSoft: "#F07D86",
  },
  usc: {
    name: "U.S. Collegiate Selects",
    page: "#171528",
    sidebar: "#241D3A",
    surface: "#352943",
    surfaceRaised: "#473556",
    accent: "#F16A71",
    accentSoft: "#A8C9FF",
  },
  fhc: {
    name: "Frölunda HC",
    page: "#10271F",
    sidebar: "#123227",
    surface: "#204637",
    surfaceRaised: "#2A5846",
    accent: "#F17679",
    accentSoft: "#9ADEB4",
  },
  ilv: {
    name: "Ilves Tampere",
    page: "#14251F",
    sidebar: "#193427",
    surface: "#294835",
    surfaceRaised: "#345841",
    accent: "#F0C94C",
    accentSoft: "#9FE2A5",
  },
};

const MENU: { label: string; icon: IconName }[] = [
  { label: "Home", icon: "home" },
  { label: "Challenges", icon: "trophy" },
  { label: "Leaderboard", icon: "chart" },
  { label: "My Team", icon: "users" },
  { label: "Knowledge Level", icon: "brain" },
  { label: "About Fan Quest", icon: "info" },
];

// Built-in SVG icons: no additional icon package required.
function Icon({ name, size = 22 }: { name: IconName; size?: number }) {
  const shared = {
    width: size,
    height: size,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.9,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    "aria-hidden": true as const,
  };

  const artwork: Record<IconName, ReactNode> = {
    home: <><path d="m3 11 9-8 9 8" /><path d="M5 10v11h14V10M9 21v-7h6v7" /></>,
    trophy: <><path d="M8 4h8v7a4 4 0 0 1-8 0V4Z" /><path d="M8 6H4v3a4 4 0 0 0 4 4M16 6h4v3a4 4 0 0 1-4 4M12 15v5M8 22h8" /></>,
    chart: <><path d="M4 20v-7h3v7M10 20V9h3v11M16 20V4h3v16" /></>,
    users: <><circle cx="9" cy="8" r="3" /><path d="M3 21v-2a6 6 0 0 1 12 0v2M17 5a3 3 0 0 1 0 6M18 14a5 5 0 0 1 3 5v2" /></>,
    user: <><circle cx="12" cy="8" r="4" /><path d="M5 21v-2a7 7 0 0 1 14 0v2" /></>,
    brain: <><path d="M12 18V5a3 3 0 0 0-5.7-1.3A4 4 0 0 0 4 10a4 4 0 0 0 1 7.6A3.5 3.5 0 0 0 12 18ZM12 18V5a3 3 0 0 1 5.7-1.3A4 4 0 0 1 20 10a4 4 0 0 1-1 7.6A3.5 3.5 0 0 1 12 18Z" /></>,
    info: <><circle cx="12" cy="12" r="9" /><path d="M12 11v5M12 7h.01" /></>,
    bell: <><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4" /></>,
    star: <path d="m12 2 3.1 6.4 7.1 1-5.1 5 .9 7-6-3.2-6.1 3.2 1.1-7-5.2-5 7.1-1L12 2Z" />,
    clock: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>,
    arrow: <><path d="M4 12h16m-6-6 6 6-6 6" /></>,
    shield: <><path d="M12 2 4 5v6c0 5 3.5 8.5 8 11 4.5-2.5 8-6 8-11V5l-8-3Z" /><path d="m8 12 3 3 5-6" /></>,
    check: <path d="m5 12 4 4L19 6" />,
  };

  return <svg {...shared}>{artwork[name]}</svg>;
}

// Decorative face-off circle with a puck, cropped at the card's bottom-right corner.
function RinkArt() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 320 220"
      fill="none"
      className="pointer-events-none absolute -right-20 -bottom-24 h-[220px] w-auto opacity-50 sm:right-0 sm:-bottom-16 sm:h-[260px] sm:opacity-80"
    >
      <defs>
        <linearGradient id="rink-stroke" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="var(--accent-soft)" />
          <stop offset="0.55" stopColor="var(--accent)" />
          <stop offset="1" stopColor="var(--color-flare)" />
        </linearGradient>
      </defs>
      <circle cx="190" cy="160" r="120" stroke="url(#rink-stroke)" strokeWidth="2" />
      <circle cx="190" cy="160" r="84" stroke="url(#rink-stroke)" strokeWidth="1" strokeOpacity="0.45" />
      {/* Hash marks on the face-off circle */}
      <path d="M150 46v-22M230 46v-22M150 274v22M230 274v22" stroke="url(#rink-stroke)" strokeWidth="2" />
      <path d="M150 140h-26v-16M230 140h26v-16M150 180h-26v16M230 180h26v16" stroke="var(--color-paper)" strokeOpacity="0.35" strokeWidth="1.5" />
      <circle cx="190" cy="160" r="7" fill="var(--accent)" />
      {/* Puck */}
      <ellipse cx="120" cy="96" rx="22" ry="9" fill="var(--color-ink)" />
      <path d="M98 96v8c0 5 10 9 22 9s22-4 22-9v-8" fill="var(--color-ink)" />
      <ellipse cx="120" cy="96" rx="22" ry="9" stroke="var(--color-paper)" strokeOpacity="0.4" />
      <path d="M60 70l34 18M48 88l38 10M64 52l30 28" stroke="var(--color-paper)" strokeOpacity="0.25" strokeLinecap="round" />
    </svg>
  );
}

export default function HomePage() {
  const navigate = useNavigate();
  const [profile] = useState(() => ({
    team: localStorage.getItem("hitsch-fan-quest.team") ?? "hcd",
    nickname: localStorage.getItem("hitsch-fan-quest.nickname")?.trim() || "Guest fan",
    level: localStorage.getItem("hitsch-fan-quest.level") || "beginner",
    registered: localStorage.getItem("hitsch-fan-quest.registered") === "true",
  }));
  const [notice, setNotice] = useState<string | null>(null);
  const [notificationsOpen, setNotificationsOpen] = useState(false);

  const selectedTeam = Object.prototype.hasOwnProperty.call(TEAM_THEMES, profile.team)
    ? (profile.team as TeamId)
    : "hcd";
  const theme = TEAM_THEMES[selectedTeam];

  // CSS custom properties allow the entire page to change as a single theme.
  const themeStyles = {
    "--page": theme.page,
    "--sidebar": theme.sidebar,
    "--surface": theme.surface,
    "--raised": theme.surfaceRaised,
    "--accent": theme.accent,
    "--accent-soft": theme.accentSoft,
  } as CSSProperties;

  const openRegistration = () => navigate("/onboarding/nickname");

  function handleMenuClick(label: string) {
    if (label === "About Fan Quest") {
      navigate("/about");
      return;
    }
    if (label === "Knowledge Level") {
      navigate("/knowledge-level");
      return;
    }
    if (label === "My Team") {
      navigate("/my-team");
      return;
    }
    if (label === "Leaderboard") {
      navigate("/leaderboard");
      return;
    }
    if (label === "Challenges") {
      navigate("/challenges");
      return;
    }
    if (label === "Home") {
      setNotice(null);
      return;
    }
    setNotice(`${label} will be available in the next demo page.`);
  }

  const navItems = MENU.map(({ label, icon }) => {
    const active = label === "Home";
    return (
      <button
        key={label}
        type="button"
        onClick={() => handleMenuClick(label)}
        aria-current={active ? "page" : undefined}
        className={`flex min-h-12 min-w-0 items-center justify-center border-l-2 p-2 font-mono text-xs uppercase tracking-[0.08em] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-paper lg:justify-start lg:gap-3 lg:px-4 lg:py-3 lg:text-left ${ active ? "border-[var(--accent)] bg-[var(--surface)] text-paper" : "border-transparent text-muted hover:bg-[var(--surface)] hover:text-paper" }`}
      >
        <Icon name={icon} size={20} />
        <span className="sr-only lg:not-sr-only">{label}</span>
      </button>
    );
  });

  return (
    <main
      style={themeStyles}
      className="min-h-svh grain bg-[var(--page)] text-paper lg:grid lg:grid-cols-[245px_minmax(0,1fr)]"
    >
      {/* Desktop sidebar */}
      <aside className="sticky top-0 hidden h-svh flex-col overflow-y-auto border-r border-white/10 bg-[var(--sidebar)] px-4 py-7 lg:flex">
        <div className="mb-9 px-3">
          <img
            src="/images/background/mountain_white.png"
            alt=""
            className="h-12 w-28 object-contain object-left"
          />
          <p className="display mt-2 text-xl text-paper">
            Hitsch<span className="text-volt">.</span><br />Fan Quest
          </p>
        </div>
        <nav aria-label="Main navigation" className="flex flex-col gap-1">
          {navItems}
        </nav>
        <div className="mt-auto border border-white/10 bg-[var(--surface)] p-3">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white/10 text-[var(--accent-soft)]">
              <Icon name="users" size={22} />
            </div>
            <div className="min-w-0">
              <p className="truncate text-sm font-bold">{profile.nickname}</p>
              <p className="tag mt-1 text-muted">Guest mode · {profile.level === "expert" ? "Expert" : "Beginner"}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={openRegistration}
            className="arrow-link mt-3 w-full justify-center rounded-full bg-volt px-3 py-2 text-xs text-ink hover:bg-paper"
          >
            Register to play <span className="arrow" aria-hidden="true">→</span>
          </button>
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
              <p className="tag text-[var(--accent-soft)]">● Spengler Cup Davos 2026</p>
              <h1 className="display mt-2 text-3xl">Home</h1>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-1 sm:gap-3">
            <button
              type="button"
              onClick={() => setNotificationsOpen((previous) => !previous)}
              aria-label="Notifications"
              aria-expanded={notificationsOpen}
              className="flex h-11 w-11 items-center justify-center rounded-full text-paper hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-paper"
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

        {/* Persistent mobile navigation, including space for the home indicator. */}
        <nav
          aria-label="Main navigation"
          className="fixed inset-x-0 bottom-0 z-50 grid grid-cols-6 gap-1 border-t border-white/10 bg-[var(--sidebar)] px-2 pt-2 pb-[calc(0.5rem_+_env(safe-area-inset-bottom))] shadow-[0_-8px_24px_rgba(0,0,0,0.2)] lg:hidden"
        >
          {navItems}
        </nav>

        {notificationsOpen && (
          <p role="status" className="mb-4 border border-white/10 bg-[var(--surface)] px-4 py-3 font-mono text-xs">
            No notifications in this demo yet.
          </p>
        )}

        <div className="stagger mx-auto max-w-[1180px]">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="display text-[clamp(1.6rem,4vw,2.6rem)]">
                Welcome, <span className="text-[var(--accent)]">{profile.nickname}</span>
              </p>
              <p className="mt-2 text-base text-paper/70">
                Explore the Fan Quest. Your team: <strong className="text-paper">{theme.name}</strong>
              </p>
            </div>
            <span className="tag rounded-full border border-white/20 px-3 py-1.5 text-paper/80">
              Guest mode · Demo preview
            </span>
          </div>

          {/* Hero: mascot stays on the right, even at narrow widths */}
          <section className="grain grid min-h-[260px] grid-cols-[minmax(0,1fr)_minmax(128px,42%)] items-center overflow-hidden border border-white/10 bg-[var(--surface)] sm:min-h-[320px]">
            <div className="relative z-10 min-w-0 px-4 py-5 sm:px-7 lg:px-9">
              <p className="tag text-[var(--accent-soft)]">● Next challenge</p>
              <h2 className="display mt-3 text-[clamp(2rem,5.5vw,5rem)]">
                Goal<br />or not<span className="text-[var(--accent)]">?</span>
              </h2>
              <p className="mt-4 max-w-md text-base leading-relaxed text-paper/75">
                A game situation awaits. Can you predict what happens next?
              </p>
              <button
                type="button"
                onClick={openRegistration}
                className="arrow-link mt-5 min-h-12 justify-center rounded-full bg-volt px-5 py-3 text-sm text-ink transition-colors hover:bg-paper focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-paper sm:px-7"
              >
                Register &amp; play <span className="arrow"><Icon name="arrow" size={18} /></span>
              </button>
            </div>
            <div className="flex h-full min-w-0 items-end justify-center pt-2 sm:pr-2">
              <img
                src={`/images/mascots/${selectedTeam}_mascot1.png`}
                onError={(event) => {
                  const image = event.currentTarget;
                  if (!image.src.endsWith("/images/mascots/welcome_mascot.png")) {
                    image.src = "/images/mascots/welcome_mascot.png";
                  }
                }}
                alt={`Hitsch wearing ${theme.name} colours`}
                className="max-h-[250px] w-full translate-y-4 object-contain object-bottom sm:max-h-[285px] sm:translate-y-6"
              />
            </div>
          </section>

          {/* Unlock card for guests (replaces the old guest notice) */}
          {!profile.registered && (
            <section
              aria-labelledby="unlock-heading"
              className="relative mt-4 overflow-hidden rounded-md border border-white/10 bg-[var(--surface)] px-5 py-6 sm:px-7"
            >
              <span
                aria-hidden="true"
                className="absolute inset-x-0 top-0 h-0.5 bg-linear-to-r from-[var(--accent-soft)] via-[var(--accent)] to-flare"
              />
              <RinkArt />
              <div className="relative z-10 max-w-md">
                <h2 id="unlock-heading" className="display text-xl sm:text-2xl">
                  Unlock the full experience
                </h2>
                <p className="mt-2 text-base leading-relaxed text-paper/75">
                  Challenge other fans – and collect points for your team.
                </p>
                <button
                  type="button"
                  onClick={openRegistration}
                  className="mt-5 min-h-11 rounded-full bg-[var(--accent-soft)] px-6 text-sm font-extrabold text-ink hover:bg-paper focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-paper"
                >
                  Log in
                </button>
                <p className="mt-3 text-sm text-paper/70">
                  New here?{" "}
                  <button
                    type="button"
                    onClick={openRegistration}
                    className="font-bold text-[var(--accent-soft)] underline-offset-4 hover:underline"
                  >
                    Sign up
                  </button>
                </p>
              </div>
            </section>
          )}

          {/* Summary cards */}
          <div className="mt-4 grid grid-cols-3 gap-2 sm:gap-4">
            <article className="flex min-h-[190px] min-w-0 flex-col border border-paper-2 bg-paper p-2 text-ink sm:p-5">
              <div className="tag flex items-center gap-1 text-ink/60 sm:gap-2">
                <span className="shrink-0 text-ink"><Icon name="star" size={16} /></span>
                Your points
              </div>
              <p className="display mt-4 text-4xl sm:text-6xl">0</p>
              <p className="mt-auto pt-2 text-sm leading-snug text-ink/60">Register to start earning points.</p>
            </article>

            <article className="flex min-h-[190px] min-w-0 flex-col border border-paper-2 bg-paper p-2 text-ink sm:p-5">
              <div className="tag flex items-center gap-1 text-ink/60 sm:gap-2">
                <span className="shrink-0 text-ink"><Icon name="users" size={16} /></span>
                Your team
              </div>
              <div className="mt-2 flex min-w-0 flex-col items-center gap-1 text-center md:flex-row md:gap-3 md:text-left">
                <img
                  src={`/images/logos/${selectedTeam}_logo.png`}
                  alt={`${theme.name} logo`}
                  className="h-10 w-10 shrink-0 object-contain sm:h-16 sm:w-16"
                />
                <div className="min-w-0">
                  <p className="display text-sm break-words sm:text-base">{theme.name}</p>
                  <p className="mt-1 text-xs text-ink/60 sm:text-sm">Team rank: —</p>
                </div>
              </div>
              <p className="mt-auto pt-2 text-sm leading-snug text-ink/60">Register to contribute to your team.</p>
            </article>

            <article className="flex min-h-[190px] min-w-0 flex-col border border-paper-2 bg-paper p-2 text-ink sm:p-5">
              <div className="tag flex items-center gap-1 text-ink/60 sm:gap-2">
                <span className="shrink-0 text-ink"><Icon name="clock" size={16} /></span>
                Next break
              </div>
              <p className="display mt-4 text-sm sm:text-lg">Not scheduled</p>
              <p className="mt-1 mb-2 text-sm leading-snug text-ink/60">A break challenge will appear here during a match.</p>
              <button
                type="button"
                onClick={() => navigate("/schedule")}
                className="arrow-link mt-auto min-h-11 w-full justify-center gap-1 rounded-full bg-ink px-1 py-2 text-xs text-paper hover:bg-ink-3 sm:gap-2 sm:px-4"
              >
                <span>View schedule</span>
                <span className="arrow shrink-0"><Icon name="arrow" size={14} /></span>
              </button>
            </article>
          </div>

          {notice && (
            <div role="status" className="mt-5 flex items-center justify-between gap-4 border border-white/10 bg-[var(--raised)] px-4 py-3 text-base">
              <p>{notice}</p>
              <button
                type="button"
                onClick={() => setNotice(null)}
                className="tag rounded-full border border-white/30 px-3 py-1 hover:bg-white/10"
              >
                Close
              </button>
            </div>
          )}
        </div>
      </div>
    </main>
  );
}
