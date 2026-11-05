import { LOGIN_PATH } from "../../lib/fanProfileNavigation";
import { useSignedIn } from "../../lib/useSignedIn";
import { FillText } from "../../components/Motion";
import FanQuestLayout from "../../components/FanQuestLayout";
import { useState, type ReactNode } from "react";
import { Link, useNavigate } from "react-router";
import { CUP_MASCOT, getFanTheme, readFanProfile } from "../../lib/fanProfile";
import { fanProfileDestination } from "../../lib/fanProfileNavigation";
import "./HomePage.css";

// Shared themes follow the team IDs saved during onboarding.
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
  const [profile] = useState(readFanProfile);
  const [notice, setNotice] = useState<string | null>(null);

  const selectedTeam = profile.team;
  const theme = getFanTheme(selectedTeam);

  const openRegistration = () => navigate("/onboarding/nickname");
  const openLogin = () => navigate(LOGIN_PATH);
  // Fans who finished onboarding go straight to the account form.
  const openSignUp = () => navigate(profile.hasProfile ? "/register?next=/home" : "/onboarding/nickname");
  const signedIn = useSignedIn();

  return (
    <FanQuestLayout profile={profile} pageId="home">
        <div className="fanquest-body home-dashboard stagger mx-auto max-w-[1180px]">
          <div className="home-welcome flex flex-wrap items-center justify-between gap-2">
            <div>
              <h1 className="home-welcome-title display">
                Welcome, <span className="text-[var(--accent)]">{profile.nickname}</span>
              </h1>
              <p className="home-welcome-copy">
                {selectedTeam
                  ? <>Explore the Fan Quest. Your team: <strong className="text-paper">{theme.name}</strong></>
                  : "Explore the Fan Quest. Set up your profile to show your team colours."}
              </p>
            </div>
            <span className="home-profile-badge tag">
              {signedIn ? "Signed in" : profile.hasProfile ? "Not signed in · Profile on this device" : "Guest mode · Not signed in"}
            </span>
          </div>

          {/* Hero: mascot sits beside the copy on desktop and below it on phones. */}
          <section className="home-challenge-hero fan-glass" aria-labelledby="home-challenge-heading">
            <div className="home-hero-rink" aria-hidden="true">
              <svg viewBox="0 0 700 340" fill="none" preserveAspectRatio="xMaxYMid slice">
                <g transform="translate(155 40) rotate(-12 280 140) skewX(-25) scale(1 .72)">
                  <rect x="0" y="0" width="590" height="300" rx="80" />
                  {[50, 100, 150, 200, 250].map((y) => <path key={y} d={`M0 ${y}h590`} className="home-rink-grid" />)}
                  {[60, 120, 180, 240, 300, 360, 420, 480, 540].map((x) => <path key={x} d={`M${x} 0v300`} className="home-rink-grid" />)}
                  <path d="M295 0v300M195 0v300M395 0v300" />
                  <circle cx="295" cy="150" r="47" />
                  {[110, 480].flatMap((x) => [78, 222].map((y) => <g key={`${x}-${y}`}><circle cx={x} cy={y} r="43" /><circle cx={x} cy={y} r="5" /><path d={`M${x - 12} ${y}h-8m32 0h8`} /></g>))}
                  <path d="M25 128h-13v44h13M565 128h13v44h-13" />
                </g>
              </svg>
            </div>
            <div className="home-hero-copy">
              <h2 id="home-challenge-heading" className="display home-quest-heading">
                <span className="home-quest-line">Your team.</span>
                <span className="home-quest-line"><FillText outline>Your</FillText>{" "}<span className="home-quest-accent">quest.</span></span>
              </h2>
              <p className="home-challenge-description">
                Discover the game through data. Take on challenges. Back your team.
              </p>
              <p className="home-challenge-label home-next-challenge tag"><span aria-hidden="true" /> Next challenge · Goal or Not?</p>
              <div className="home-hero-actions">
                <button
                  type="button"
                  onClick={() => profile.hasProfile ? navigate("/challenges") : openRegistration()}
                  className="home-challenge-cta arrow-link"
                >
                  {profile.hasProfile ? "Explore challenges" : "Set up & play"} <span className="arrow"><Icon name="arrow" size={18} /></span>
                </button>
                <button
                  type="button"
                  onClick={() => navigate("/match-center")}
                  className="home-replay-cta rounded-full"
                >
                  <svg width="15" height="15" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M5 2.5 13 8l-8 5.5z" /></svg>
                  <span>
                    <span className="home-replay-title">Watch match replay</span>
                    <span className="home-replay-caption">2025 · Historical Replay</span>
                  </span>
                </button>
              </div>
            </div>
            <div className="home-hero-art">
              <img
                src={selectedTeam ? `/images/mascots/${selectedTeam}_mascot1.png` : CUP_MASCOT}
                onError={(event) => {
                  const image = event.currentTarget;
                  if (!image.src.endsWith(CUP_MASCOT)) {
                    image.src = CUP_MASCOT;
                  }
                }}
                alt={selectedTeam ? `Hitsch wearing ${theme.name} colours` : "Hitsch, the neutral Spengler Cup mascot"}
                className={`home-mascot ${selectedTeam ? "" : "mix-blend-lighten"}`}
              />
            </div>
          </section>

          <div className="home-fan-ticker" tabIndex={0} role="region" aria-label="Fan Quest slogans; scrolling pauses while focused">
            <p className="sr-only">Learn from data. Back your team. Real game. Real insights. Every fan counts.</p>
            <div className="home-fan-ticker-window" aria-hidden="true">
              <div className="home-fan-ticker-track">
                {[0, 1].map((copy) => <div key={copy} className="home-fan-ticker-group">
                  {[0, 1].flatMap((repeat) => ["Learn from data", "Back your team", "Real game. Real insights.", "Every fan counts"].map((text) => <span key={`${repeat}-${text}`}>{text}<span className="home-fan-ticker-star">✦</span></span>))}
                </div>)}
              </div>
            </div>
          </div>

          {/* Summary cards */}
          <div className="home-summary-grid">
            <Link to={fanProfileDestination(profile)} aria-label={profile.hasProfile ? "Your points: open My Fan Pass" : "Your points: set up your profile"} className="home-dashboard-card home-dashboard-link home-points-card fan-glass">
              <div className="home-stat-label tag">
                <Icon name="star" size={23} />
                Your points
              </div>
              <p className="home-points-value display" aria-label="Personal points unavailable">—</p>
              <p className="home-personal-rank">{profile.hasProfile ? "Rank in your team: not available yet." : "Set up your profile to get started."}</p>
              <p className="home-stat-note home-dashboard-destination">
                <span>{profile.hasProfile ? "View points & profile" : "Set up your profile"}</span>
                <Icon name="arrow" size={16} />
              </p>
            </Link>

            <Link to="/challenges?tab=leaderboard" aria-label="Your team: open leaderboard" className="home-dashboard-card home-dashboard-link home-team-card fan-glass">
              <div className="home-stat-label tag">
                <Icon name="users" size={23} />
                Your team
              </div>
              <div className="home-team-summary">
                <img
                  src={selectedTeam ? `/images/logos/${selectedTeam}_logo.png` : "/images/background/spengler_cup_white.png"}
                  alt={selectedTeam ? `${theme.name} logo` : "Spengler Cup logo"}
                  className="home-team-logo"
                />
                <div className="min-w-0">
                  <p className="home-team-name">{selectedTeam ? theme.name : "No team selected"}</p>
                  <p className="home-team-rank">Team standings</p>
                </div>
              </div>
              <p className="home-stat-note home-dashboard-destination">
                <span>Open leaderboard</span>
                <Icon name="arrow" size={16} />
              </p>
            </Link>

            <article className="home-dashboard-card home-break-card fan-glass">
              <div className="home-stat-label tag">
                <Icon name="clock" size={23} />
                Next break
              </div>
              <p className="home-break-status display">Not scheduled</p>
              <p className="home-stat-note">A break challenge will appear here during a match.</p>
              <button
                type="button"
                onClick={() => navigate("/schedule")}
                className="home-stat-note home-dashboard-destination home-schedule-link"
              >
                <span>View schedule</span>
                <Icon name="arrow" size={16} />
              </button>
            </article>
          </div>

          {/* Unlock card for everyone without an account */}
          {!signedIn && (
            <section
              aria-labelledby="unlock-heading"
              className="fan-glass relative mt-4 overflow-hidden rounded-md border border-white/10 bg-[var(--surface)] px-5 py-6 sm:px-7"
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
                  onClick={openLogin}
                  className="mt-5 min-h-11 rounded-full bg-[var(--accent-soft)] px-6 text-sm font-extrabold text-ink hover:bg-paper focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-paper"
                >
                  Log in
                </button>
                <p className="mt-3 text-sm text-paper/70">
                  New here?{" "}
                  <button
                    type="button"
                    onClick={openSignUp}
                    className="font-bold text-[var(--accent-soft)] underline-offset-4 hover:underline"
                  >
                    Sign up
                  </button>
                </p>
              </div>
            </section>
          )}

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
    </FanQuestLayout>
  );
}
