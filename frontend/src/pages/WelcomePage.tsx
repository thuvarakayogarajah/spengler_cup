import { useEffect, useRef, useState, type CSSProperties } from "react";
import TopBar from "../components/TopBar";
import { PRELOADER_DONE_EVENT, isPreloading } from "../components/preloaderEvents";
import { Link } from "react-router";
import { Cross, CountUp, FillText, RevealLines, Reveal, ScrambleText, ScrollWords, SquareAction } from "../components/Motion";
import { useParallax, useScrollDrift, useSmoothScroll } from "../lib/motion";
import RinkBackdrop from "../components/RinkBackdrop";

// Feature cards between hairline rules, after the editorial sport reference. Each card's picture
// is a light-streak composition (see CardVisual), no photos.
const features = [
  {
    title: "Know your",
    accent: "hockey",
    description: "Call real match scenes and test your hockey knowledge.",
    tag: "Quiz",
    href: "/challenges",
    visual: "quiz",
  },
  {
    title: "Back your",
    accent: "team",
    description: "Show your colours. Support your favourite team.",
    tag: "Team",
    href: "/my-team",
    visual: "team",
  },
  {
    title: "Read the",
    accent: "game",
    description: "Discover the stories and stats behind the score.",
    tag: "Stats",
    href: "/match-center",
    visual: "stats",
  },
  {
    title: "Play. Earn.",
    accent: "Repeat.",
    description: "Take on challenges and collect points as you play.",
    tag: "Points",
    href: "/leaderboard",
    visual: "points",
  },
] as const;

// Fills the picture box of a feature card: Kinetic-style light streaks, one composition per card.
// Each streak: top %, thickness, colour, softness, opacity and optionally left/width; the set is
// tilted by the card's angle. Soft streaks are drawn as radial-gradient ellipses instead of
// filter: blur, which is far too costly to rasterise this often while scrolling.
type Streak = [top: string, height: string, colour: string, blur: number, opacity: number, left?: string, width?: string];
const STREAKS: Record<(typeof features)[number]["visual"], { angle: number; streaks: Streak[] }> = {
  // A puck's flight: thin white and ice lines, a volt trail.
  quiz: {
    angle: -4,
    streaks: [
      ["22%", "0.5rem", "var(--color-ice)", 12, 0.7],
      ["38%", "3.5rem", "var(--color-volt)", 28, 0.55],
      ["44%", "0.25rem", "#ffffff", 1, 0.95],
      ["50%", "0.15rem", "#ffffff", 0, 0.6],
      ["64%", "2.5rem", "var(--color-blue)", 30, 0.7],
      ["78%", "0.3rem", "var(--color-ice)", 2, 0.6],
    ],
  },
  // Team colours in motion: blue and red bands crossing steeply.
  team: {
    angle: -14,
    streaks: [
      ["14%", "3rem", "#e3263a", 30, 0.6],
      ["32%", "0.35rem", "#ffffff", 2, 0.8],
      ["42%", "4.5rem", "var(--color-blue)", 34, 0.85],
      ["56%", "0.3rem", "var(--color-ice)", 1, 0.9],
      ["70%", "2.5rem", "#e3263a", 26, 0.45],
      ["84%", "0.25rem", "#ffffff", 1, 0.5],
    ],
  },
  // Warm and cool bands stacked like a scoreboard.
  stats: {
    angle: -8,
    streaks: [
      ["12%", "2.5rem", "#ff4d1a", 40, 0.8],
      ["26%", "2rem", "#ff8a1a", 24, 1],
      ["33%", "4rem", "var(--color-volt)", 40, 1],
      ["37%", "0.5rem", "#ffffff", 3, 1, "5%", "95%"],
      ["45%", "0.25rem", "#fff4c2", 1, 1, "20%", "70%"],
      ["52%", "5rem", "var(--color-blue)", 40, 1],
      ["60%", "0.375rem", "var(--color-ice)", 2, 1, "0%", "110%"],
      ["72%", "2rem", "#ff4d1a", 40, 0.6],
    ],
  },
  // Gold for points: volt and orange rising the other way.
  points: {
    angle: 7,
    streaks: [
      ["18%", "2.5rem", "#ff8a1a", 28, 0.6],
      ["34%", "4rem", "var(--color-volt)", 30, 0.8],
      ["40%", "0.3rem", "#fff4c2", 1, 0.95],
      ["52%", "0.2rem", "#ffffff", 0, 0.7],
      ["62%", "3rem", "#ff4d1a", 32, 0.5],
      ["76%", "0.35rem", "var(--color-volt)", 2, 0.7],
    ],
  },
};

function streakStyle([top, height, colour, blur, opacity, left = "-25%", width = "150%"]: Streak): CSSProperties {
  // Thin lines stay crisp; a few pixels of softness are not worth a filter.
  if (blur <= 3) return { top, height, left, width, opacity, background: `linear-gradient(90deg, transparent, ${colour}, transparent)` };
  // Grow the box by the softness on both sides and let an ellipse fade out towards its edges.
  const spread = blur * 1.5;
  return {
    top: `calc(${top} - ${spread}px)`,
    height: `calc(${height} + ${spread * 2}px)`,
    left,
    width,
    opacity,
    background: `radial-gradient(closest-side, ${colour}, color-mix(in srgb, ${colour} 45%, transparent) 55%, transparent)`,
  };
}

function CardVisual({ visual }: { visual: (typeof features)[number]["visual"] }) {
  const { angle, streaks } = STREAKS[visual];
  return (
    <span className="absolute inset-0 overflow-hidden">
      <span className="absolute inset-0 transition-transform duration-700 ease-out group-hover:translate-x-[6%]" style={{ rotate: `${angle}deg` }}>
        {streaks.map((streak, index) => (
          <span key={index} className="absolute" style={streakStyle(streak)} />
        ))}
      </span>
    </span>
  );
}

const teams = [
  { id: "hcd", name: "HC Davos" },
  { id: "fhc", name: "Frölunda HC" },
  { id: "man", name: "Adler Mannheim" },
  { id: "scl", name: "SCL Tigers" },
  { id: "ilv", name: "Ilves Tampere" },
  { id: "usc", name: "U.S. Collegiate Selects" },
] as const;

function TeamTicker() {
  // Rendered twice so the CSS animation can loop seamlessly at -50%.
  const items = [...teams, ...teams];
  return (
    <div className="marquee border-y border-ink bg-volt py-3 text-ink" aria-hidden="true">
      <div className="marquee-track">
        {items.map((team, index) => (
          <span key={`${team.id}-${index}`} className="display flex items-center gap-6 px-6 text-xl sm:text-2xl">
            <img src={`/images/logos/${team.id}_logo.png`} alt="" className="h-8 w-8 object-contain" />
            {team.name}
            <span className="text-base">✦</span>
          </span>
        ))}
      </div>
    </div>
  );
}

const TRAILER_ID = "8OjKyzFvs9A";
const AFTERMOVIE_ID = "z8MIrL7oulU"; // Spengler Cup 2025 – Official Aftermovie (Spengler Cup Davos channel)
const TRAILER_TITLE = "Welcome to the 98th Spengler Cup Davos – Trailer 2026";

// Minimal typing for the parts of the YouTube IFrame API used below.
type YTPlayer = { playVideo(): void; pauseVideo(): void; mute(): void; destroy(): void };
type YTNamespace = {
  Player: new (
    element: HTMLElement,
    options: {
      host: string;
      videoId: string;
      playerVars: Record<string, string | number>;
      events: {
        onReady: (event: { target: YTPlayer }) => void;
        onStateChange: (event: { data: number }) => void;
      };
    },
  ) => YTPlayer;
};
declare global {
  interface Window {
    YT?: YTNamespace;
    onYouTubeIframeAPIReady?: () => void;
  }
}

let youtubeApi: Promise<YTNamespace> | null = null;
function loadYouTubeApi() {
  youtubeApi ??= new Promise((resolve) => {
    if (window.YT?.Player) return resolve(window.YT);
    window.onYouTubeIframeAPIReady = () => resolve(window.YT!);
    const script = document.createElement("script");
    script.src = "https://www.youtube.com/iframe_api";
    document.head.append(script);
  });
  return youtubeApi;
}

const YT_PLAYING = 1;

// Muted, looping 2025 aftermovie behind the hero. The still frame stays until the video really plays,
// so blocked autoplay (e.g. iOS low-power mode) or reduced motion simply leaves the poster.
function HeroVideo() {
  const host = useRef<HTMLDivElement>(null);
  const player = useRef<YTPlayer | null>(null);
  const [playing, setPlaying] = useState(false);
  const [paused, setPaused] = useState(false);
  const [reduceMotion] = useState(() => window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  const drift = useRef<HTMLDivElement>(null);
  useParallax(drift, 0.3);

  useEffect(() => {
    if (reduceMotion || !host.current) return;
    let cancelled = false;
    // Buffer behind the preloader, but only start once it leaves, so the film runs from 0:00 in view.
    let released = !isPreloading();
    let ready = false;
    const release = () => {
      released = true;
      if (ready) player.current?.playVideo();
    };
    window.addEventListener(PRELOADER_DONE_EVENT, release);
    const mount = document.createElement("div");
    host.current.append(mount);
    loadYouTubeApi().then((YT) => {
      if (cancelled) return;
      player.current = new YT.Player(mount, {
        host: "https://www.youtube-nocookie.com",
        videoId: AFTERMOVIE_ID,
        playerVars: {
          autoplay: 0,
          mute: 1,
          loop: 1,
          playlist: AFTERMOVIE_ID,
          controls: 0,
          disablekb: 1,
          fs: 0,
          iv_load_policy: 3,
          playsinline: 1,
          rel: 0,
        },
        events: {
          onReady: ({ target }) => {
            target.mute();
            ready = true;
            if (released) target.playVideo();
          },
          onStateChange: ({ data }) => {
            if (data === YT_PLAYING) setPlaying(true);
          },
        },
      });
    });
    return () => {
      cancelled = true;
      window.removeEventListener(PRELOADER_DONE_EVENT, release);
      player.current?.destroy();
      player.current = null;
      mount.remove();
    };
  }, [reduceMotion]);

  // Stop decoding the film while the hero is scrolled away; resume unless the visitor paused it.
  useEffect(() => {
    const node = drift.current;
    if (!playing || paused || !node) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) player.current?.playVideo();
      else player.current?.pauseVideo();
    });
    observer.observe(node);
    return () => observer.disconnect();
  }, [playing, paused]);

  function togglePause() {
    if (paused) player.current?.playVideo();
    else player.current?.pauseVideo();
    setPaused(!paused);
  }

  return (
    <>
      <div aria-hidden="true" className="hero-video pointer-events-none absolute inset-0 z-0 overflow-hidden">
        <div ref={drift} className="absolute inset-0 will-change-transform">
        <img
          src={`https://i.ytimg.com/vi/${AFTERMOVIE_ID}/maxresdefault.jpg`}
          alt=""
          className="absolute inset-0 h-full w-full object-cover"
        />
        <div ref={host} className={`hero-video-frame ${playing ? "is-playing" : ""}`} />
        </div>
        {/* Darken for legibility and melt into the ticker below. */}
        <div className="absolute inset-0 bg-ink/80" />
        <div className="absolute inset-0 bg-linear-to-t from-ink via-ink/30 to-ink/60" />
      </div>
      {playing && (
        <button
          type="button"
          onClick={togglePause}
          aria-label={paused ? "Play background video" : "Pause background video"}
          className="absolute top-4 right-4 z-30 flex items-center gap-2 border border-white/25 bg-ink/60 px-3 py-2 font-mono text-[11px] tracking-[0.08em] text-paper/80 uppercase hover:text-volt sm:right-10 lg:right-14"
        >
          <span aria-hidden="true">{paused ? "▶" : "❚❚"}</span>
          {paused ? "Play" : "Pause"}
        </button>
      )}
    </>
  );
}

// Game 1 of the 2026 schedule (see SchedulePage).
const OPENING_GAME = { start: new Date(2026, 11, 26, 15, 10), label: "SCL Tigers – Adler Mannheim · 15:10" };

// Unit length and how many fit in the next larger unit (days are not capped).
const COUNTDOWN_UNITS = [
  { label: "Days", ms: 86_400_000, wrap: Infinity },
  { label: "Hours", ms: 3_600_000, wrap: 24 },
  { label: "Min", ms: 60_000, wrap: 60 },
  { label: "Sec", ms: 1000, wrap: 60 },
];

// Live countdown to the opening game for the top bar; each digit slides in when it changes.
function Countdown() {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  const left = Math.max(0, OPENING_GAME.start.getTime() - now);
  const parts = COUNTDOWN_UNITS.map(({ label, ms, wrap }) => ({
    label,
    value: String(Math.floor(left / ms) % wrap).padStart(2, "0"),
  }));
  const started = parts.every((part) => part.value === "00");

  return (
    <div className="flex items-center gap-3">
      <span className={`hidden text-paper/50 md:inline ${MONO}`}>{started ? "The puck has dropped" : "Puck drop in"}</span>
      <span className="sr-only">
        {parts.map((part) => `${Number(part.value)} ${part.label}`).join(", ")} until the opening game.
      </span>
      <span aria-hidden="true" className="flex items-baseline gap-2 font-[Inter_Tight,var(--font-sans)] text-base leading-none font-medium tabular-nums sm:gap-3 sm:text-xl">
        {parts.map((part) => (
          <span key={part.label} className={`flex items-baseline gap-0.5 ${part.label === "Sec" ? "max-sm:hidden" : ""}`}>
            {[...part.value].map((digit, place) => (
              <span key={place} className="relative inline-block overflow-hidden">
                <span key={digit} className="motion-tick inline-block">{digit}</span>
              </span>
            ))}
            <span className="font-mono text-[10px] text-volt uppercase">{part.label[0]}</span>
          </span>
        ))}
      </span>
    </div>
  );
}

const GIANT = "font-[Inter_Tight,var(--font-sans)] font-medium uppercase tracking-[-0.05em] leading-[0.84]";
const MONO = "font-mono text-[11px] tracking-[0.08em] uppercase";

// Click-to-play: the YouTube player (and its cookies) only loads once the visitor asks for it.
function Trailer() {
  const [playing, setPlaying] = useState(false);

  return (
    <section aria-labelledby="trailer-heading" className="px-4 py-24 sm:px-10 sm:py-32 lg:px-14">
      <div className={`flex justify-between gap-4 text-paper/50 ${MONO}`}>
        <span>Official trailer</span>
        <span>26–31 Dec 2026 · Davos</span>
      </div>
      <h2 id="trailer-heading" className={`mt-8 text-[clamp(3rem,9vw,8.5rem)] ${GIANT}`}>
        <RevealLines lines={["Welcome to", <>the 98th<span className="text-volt">.</span></>]} />
      </h2>

      <Reveal className="mt-12">
        <div className="relative aspect-video overflow-hidden bg-ink-2">
          {playing ? (
            <iframe
              src={`https://www.youtube-nocookie.com/embed/${TRAILER_ID}?autoplay=1&rel=0`}
              title={TRAILER_TITLE}
              allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
              allowFullScreen
              referrerPolicy="strict-origin-when-cross-origin"
              className="absolute inset-0 h-full w-full"
            />
          ) : (
            <button
              type="button"
              onClick={() => setPlaying(true)}
              aria-label={`Play video: ${TRAILER_TITLE}`}
              className="group absolute inset-0 h-full w-full focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-volt"
            >
              <span className="motion-zoom absolute inset-0 block">
                <img
                  src={`https://i.ytimg.com/vi/${TRAILER_ID}/maxresdefault.jpg`}
                  onError={(event) => {
                    event.currentTarget.src = `https://i.ytimg.com/vi/${TRAILER_ID}/hqdefault.jpg`;
                  }}
                  alt=""
                  loading="lazy"
                  className="h-full w-full object-cover"
                />
              </span>
              <span aria-hidden="true" className="absolute inset-0 bg-ink/30" />
              <span className="absolute bottom-4 left-4 flex items-stretch gap-[3px] sm:bottom-8 sm:left-8">
                <span className={`flex h-12 items-center bg-volt px-4 text-ink sm:h-14 ${MONO}`}>Play trailer</span>
                <span aria-hidden="true" className="flex h-12 w-12 items-center justify-center bg-volt text-ink sm:h-14 sm:w-14">
                  <svg viewBox="0 0 24 24" className="h-5 w-5 transition-transform duration-300 group-hover:scale-125" fill="currentColor">
                    <path d="M7 4.5v15l13-7.5-13-7.5Z" />
                  </svg>
                </span>
              </span>
            </button>
          )}
        </div>
      </Reveal>
    </section>
  );
}

function FeatureCard({ feature, index }: { feature: (typeof features)[number]; index: number }) {
  const [hover, setHover] = useState(false);
  return (
    <Link
      to={feature.href}
      onPointerEnter={() => setHover(true)}
      onPointerLeave={() => setHover(false)}
      onFocus={() => setHover(true)}
      onBlur={() => setHover(false)}
      className="group flex h-full min-w-0 flex-col p-5 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-volt sm:p-6"
    >
      <span className={`grid grid-cols-[4.5rem_1fr_auto] ${MONO}`}>
        <span className="text-paper/40">{feature.tag}</span>
        <span className="text-paper"><ScrambleText text={`${feature.title} ${feature.accent}`} active={hover} /></span>
        <span className="text-paper/40">{String(index + 1).padStart(3, "0")}</span>
      </span>
      <span className="motion-zoom relative mt-5 block aspect-[4/3] overflow-hidden bg-ink-2">
        <span className="absolute inset-0 block"><CardVisual visual={feature.visual} /></span>
      </span>
      <span className="mt-6 mb-6 block text-[1.2rem] leading-[1.2] font-medium tracking-[-0.025em] font-[Inter_Tight,var(--font-sans)]">
        {feature.description}
      </span>
      <span className="mt-auto flex w-fit items-stretch gap-[3px]">
        <span className={`flex h-11 items-center bg-volt px-4 text-ink transition-colors group-hover:bg-paper ${MONO}`}>
          <ScrambleText text={`Open ${feature.tag}`} active={hover} />
        </span>
        <span aria-hidden="true" className="motion-arrow relative flex h-11 w-11 items-center justify-center overflow-hidden bg-volt text-ink transition-colors group-hover:bg-paper">
          <span>→</span>
          <span>→</span>
        </span>
      </span>
    </Link>
  );
}

export default function WelcomePage() {
  useSmoothScroll();
  const title = useRef<HTMLHeadingElement>(null);
  useScrollDrift(title);
  const [heroReady, setHeroReady] = useState(() => !isPreloading());
  useEffect(() => {
    const ready = () => setHeroReady(true);
    window.addEventListener(PRELOADER_DONE_EVENT, ready);
    return () => window.removeEventListener(PRELOADER_DONE_EVENT, ready);
  }, []);

  const [daysToPuckDrop] = useState(() => Math.max(0, Math.ceil((OPENING_GAME.start.getTime() - Date.now()) / 86_400_000)));
  const numbers = [
    { words: "Teams in Davos", value: teams.length, note: "Six clubs, one cup" },
    { words: "Days of hockey", value: 6, note: "26–31 December 2026" },
    { words: "Scenes to call", value: 21, note: "Real moments from 2025" },
    { words: "Days to puck drop", value: daysToPuckDrop, note: OPENING_GAME.label },
  ];
  const footerLinks = [
    { label: "Home", to: "/home" },
    { label: "Challenges", to: "/challenges" },
    { label: "Leaderboard", to: "/leaderboard" },
    { label: "Match Center", to: "/match-center" },
    { label: "Schedule", to: "/schedule" },
    { label: "About", to: "/about" },
  ];

  return (
    <main className="min-h-svh bg-ink text-paper">
      <div className="grain flex min-h-svh flex-col overflow-hidden">
        <RinkBackdrop />
        <TopBar aside={<Countdown />} showBack={false} />

        {/* Hero: the trailer runs behind giant masked lines; the one action sits bottom right. */}
        <section className="relative flex min-h-[calc(100svh-4.5rem)] flex-col px-4 pt-6 pb-8 sm:px-10 sm:pb-12 lg:px-14">
          <HeroVideo />
          <div className={`relative z-10 flex justify-between gap-4 text-paper/70 ${MONO}`}>
            <span className="pr-28 sm:pr-0">Spengler Cup Davos · 26–31 Dec 2026</span>
          </div>

          <div className="relative z-10 mt-auto flex flex-col gap-10 pt-16 sm:flex-row sm:flex-wrap sm:items-end sm:justify-between">
            <h1 ref={title} className="display w-full text-[clamp(2.6rem,11vw,10.5rem)]">
              <RevealLines
                ready={heroReady}
                className="motion-drift"
                lines={[
                  "Play the game",
                  <span key="beyond" className="motion-ink relative inline-block">
                    <span className="text-transparent [-webkit-text-stroke:1.5px_var(--color-paper)]">beyond</span>
                    <span aria-hidden="true" className="motion-ink-fill absolute inset-0 text-volt">beyond</span>
                  </span>,
                  <span key="score">the score<span className="text-volt">.</span></span>,
                ]}
              />
            </h1>
            <Reveal delay={heroReady ? 500 : 0} className="max-w-sm shrink-0 sm:ml-auto">
              <p className="text-[15px] leading-snug text-paper/85">
                The Spengler Cup fan game. Predict real match scenes, back your team and climb the leaderboard.
              </p>
              <div className="mt-6">
                <SquareAction label="Start your quest" to="/home" />
              </div>
            </Reveal>
          </div>
        </section>

        <TeamTicker />

        {/* Statement: the words light up as it scrolls through. */}
        <section aria-label="About the game" className="px-4 pt-24 sm:px-10 sm:pt-32 lg:px-14">
          <p className={`text-paper/50 ${MONO}`}>The fan game</p>
          <ScrollWords
            className="mt-8 max-w-[22em] text-[clamp(1.8rem,3.6vw,3.3rem)] leading-[1.05] font-medium tracking-[-0.035em] font-[Inter_Tight,var(--font-sans)]"
            text="Hitsch Fan Quest turns the Spengler Cup into a game. Call real scenes from Davos, back one of six teams and climb the fan table. Look around first and sign up whenever you want to keep your points."
          />
        </section>

        <Trailer />

        {/* Feature cards between hairline rules, with turning crosses where the rules meet. */}
        <section aria-labelledby="features-heading" className="px-4 sm:px-10 lg:px-14">
          <div className="flex flex-wrap items-end justify-between gap-6">
            <h2 id="features-heading" className={`text-[clamp(2.6rem,6vw,5.5rem)] ${GIANT}`}>
              <RevealLines lines={["More than", "a game"]} />
            </h2>
            <p className="max-w-xs text-[15px] leading-snug text-paper/70">
              Quizzes on real match scenes, your team, the stories behind the score and a leaderboard.
            </p>
          </div>
          <div className="relative mt-14 grid border-y border-paper/15 sm:grid-cols-2 lg:grid-cols-4">
            {["left-0", "left-full", "left-1/2 max-sm:hidden", "left-1/4 max-lg:hidden", "left-3/4 max-lg:hidden"].map((x, i) => (
              <span key={x} className="contents">
                <Cross className={`top-0 ${x}`} reverse={i % 2 === 1} />
                <Cross className={`top-full ${x}`} reverse={i % 2 === 0} />
              </span>
            ))}
            {features.map((feature, index) => (
              <Reveal
                key={feature.tag}
                delay={index * 90}
                className={`min-w-0 border-paper/15 ${index > 0 ? "max-sm:border-t" : ""} ${index % 2 === 1 ? "sm:border-l" : ""} ${index === 2 ? "sm:max-lg:border-t lg:border-l" : ""} ${index === 3 ? "sm:max-lg:border-t" : ""}`}
              >
                <FeatureCard feature={feature} index={index} />
              </Reveal>
            ))}
          </div>
        </section>

        {/* The cup in numbers: lines reveal, figures count up. */}
        <section aria-labelledby="numbers-heading" className="px-4 pt-32 sm:px-10 sm:pt-40 lg:px-14">
          <h2 id="numbers-heading" className={`text-center text-paper/50 ${MONO}`}>The cup in numbers</h2>
          <ul className="mt-12">
            {numbers.map((row) => (
              <li key={row.words} className="grid items-end gap-x-6 gap-y-3 border-b border-paper/15 py-7 sm:grid-cols-[1fr_auto]">
                <span className={`text-[clamp(2.2rem,5.6vw,5rem)] ${GIANT}`}>
                  <RevealLines lines={[<>{row.words}{"\u00a0"}<span className="text-volt">→</span></>]} />
                </span>
                <span className="flex items-end gap-4 sm:flex-col sm:items-end sm:gap-1">
                  <CountUp value={row.value} className={`text-[clamp(2.6rem,6vw,5.5rem)] ${GIANT}`} />
                  <span className={`pb-1 text-paper/50 sm:pb-0 ${MONO}`}>{row.note}</span>
                </span>
              </li>
            ))}
          </ul>
        </section>

        {/* Closing: the line fills in, then the action. */}
        <section aria-labelledby="ready-heading" className="px-4 pt-32 sm:px-10 sm:pt-40 lg:px-14">
          <h2 id="ready-heading" className={`text-[clamp(3rem,10vw,9.5rem)] ${GIANT}`}>
            <FillText>Ready? Get</FillText>
            <FillText fill="text-volt">on the ice.</FillText>
          </h2>
          <div className="mt-10 flex flex-wrap items-end justify-between gap-6">
            <p className="max-w-sm text-[15px] leading-snug text-paper/70">
              No account needed to look around. Sign up later to keep your points and play for your team.
            </p>
            <SquareAction label="Start your quest" to="/home" />
          </div>
        </section>

        {/* Footer: framed wordmark with crosses in its corners, links that underline on hover. */}
        <footer className="px-4 pt-32 pb-8 sm:px-10 lg:px-14">
          <nav aria-label="Footer" className={`flex flex-wrap gap-x-6 gap-y-3 ${MONO}`}>
            {footerLinks.map((link) => (
              <Link key={link.to} to={link.to} className="motion-underline text-paper/80 hover:text-paper">{link.label}</Link>
            ))}
          </nav>
          <div className="relative mt-10 border border-paper/20 px-4 py-6 sm:px-8 sm:py-10">
            <Cross className="top-0 left-0" />
            <Cross className="top-0 left-full" reverse />
            <Cross className="top-full left-0" reverse />
            <Cross className="top-full left-full" />
            {/* The header's wordmark, sized to run the full width of the frame. */}
            <p aria-label="Hitsch Fan Quest" className="flex items-end gap-[0.25em] text-[clamp(1.15rem,5.25vw,5.7rem)] leading-[0.8]">
              <img src="/images/background/mountain_white.png" alt="" className="h-[0.78em] w-auto shrink-0 object-contain object-bottom" />
              <span aria-hidden="true" className="display min-w-0 flex-1 whitespace-nowrap">
                <FillText>Hitsch<span className="text-volt">.</span>Fan Quest</FillText>
              </span>
            </p>
          </div>
          <div className={`mt-6 flex flex-wrap justify-between gap-3 text-paper/40 ${MONO}`}>
            <span>© 2026 Hitsch Fan Quest</span>
            <span>A fan game for the Spengler Cup Davos</span>
          </div>
        </footer>
      </div>
    </main>
  );
}
