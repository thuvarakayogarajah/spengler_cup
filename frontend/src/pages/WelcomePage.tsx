import { useEffect, useRef, useState } from "react";
import TopBar from "../components/TopBar";
import { PRELOADER_DONE_EVENT, isPreloading } from "../components/preloaderEvents";
import { Link } from "react-router";
import { RevealLines, Reveal, ScrambleText, ScrollWords, SquareAction } from "../components/Motion";
import { useParallax, useScrollDrift, useSmoothScroll } from "../lib/motion";
import { LOGIN_PATH } from "../lib/fanProfileNavigation";
import RinkBackdrop from "../components/RinkBackdrop";
import BreakModeShowcase from "../components/BreakModeShowcase";

// Feature cards, staggered in a row, each on a photo from the Spengler Cup's Instagram.
const features = [
  {
    title: "Know your",
    accent: "hockey",
    description: "Call real match scenes and test your hockey knowledge.",
    tag: "Quiz",
    href: "/challenges",
    image: "/images/landing/cards/quiz.jpg",
  },
  {
    title: "Back your",
    accent: "team",
    description: "Show your colours. Support your favourite team.",
    tag: "Team",
    href: "/my-team",
    image: "/images/landing/cards/team.jpg",
  },
  {
    title: "Read the",
    accent: "game",
    description: "Discover the stories and stats behind the score.",
    tag: "Stats",
    href: "/match-center",
    image: "/images/landing/cards/stats.jpg",
    // The player sits on the left of a wide photo.
    focus: "15% center",
  },
  {
    title: "Play. Earn.",
    accent: "Repeat.",
    description: "Take on challenges and collect points as you play.",
    tag: "Points",
    href: "/challenges?tab=leaderboard",
    image: "/images/landing/cards/points.jpg",
  },
] as const;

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
          className="absolute top-4 right-4 z-30 flex items-center gap-2 rounded-full border border-white/25 bg-ink/60 px-4 backdrop-blur-xl py-2 font-sans font-semibold text-[11px] tracking-[0.08em] text-paper/80 hover:text-volt sm:right-10 lg:right-14"
        >
          <span aria-hidden="true">{paused ? "▶" : "❚❚"}</span>
          {paused ? "Play" : "Pause"}
        </button>
      )}
    </>
  );
}

const GIANT = "font-[Inter_Tight,var(--font-sans)] font-medium uppercase tracking-[-0.05em] leading-[0.84]";
const MONO = "font-sans font-semibold text-[11px] tracking-[0.08em]";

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
        <div className="relative aspect-video overflow-hidden rounded-[1.6rem] bg-ink-2">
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
                <span className={`flex h-12 items-center rounded-full bg-volt px-5 text-ink sm:h-14 ${MONO}`}>Play trailer</span>
                <span aria-hidden="true" className="flex h-12 w-12 items-center justify-center rounded-full bg-volt text-ink sm:h-14 sm:w-14">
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

function FeatureCard({ feature }: { feature: (typeof features)[number] }) {
  const [hover, setHover] = useState(false);
  return (
    <Link
      to={feature.href}
      onPointerEnter={() => setHover(true)}
      onPointerLeave={() => setHover(false)}
      onFocus={() => setHover(true)}
      onBlur={() => setHover(false)}
      className="group relative flex aspect-[4/4.3] min-w-0 flex-col justify-between overflow-hidden rounded-[1.4rem] bg-ink-2 p-5 text-paper transition-transform duration-500 ease-out hover:-translate-y-1.5 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-volt sm:p-6"
    >
      <img
        src={feature.image}
        alt=""
        loading="lazy"
        decoding="async"
        style={{ objectPosition: "focus" in feature ? feature.focus : undefined }}
        className="absolute inset-0 h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.04]"
      />
      {/* Darkens the top and bottom so the tag and the text stay readable on any photo. */}
      <span className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/15 to-black/35" />
      <span className="relative flex items-start justify-between gap-3">
        <span className="rounded-full border border-paper/60 bg-black/20 px-3 py-1 text-[11px] backdrop-blur-sm">{feature.tag}</span>
        <span aria-hidden="true" className="flex h-9 w-9 items-center justify-center rounded-full bg-volt text-ink opacity-0 transition-opacity group-hover:opacity-100">→</span>
      </span>
      <span className="relative">
        <span aria-hidden="true" className="text-volt">✦</span>
        <span className="mt-2 block text-[1.35rem] leading-[1.15] font-medium tracking-[-0.025em] font-[Inter_Tight,var(--font-sans)]">
          <ScrambleText text={feature.title} active={hover} />
          <br />
          <ScrambleText text={feature.accent} active={hover} />
        </span>
        <span className="mt-3 block max-w-[24ch] text-[13px] leading-snug text-paper/70">{feature.description}</span>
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

  return (
    <main className="min-h-svh bg-ink text-paper">
      <div className="grain flex min-h-svh flex-col overflow-hidden">
        <RinkBackdrop />
        <TopBar showBack={false} />

        {/* Hero: the trailer runs behind giant masked lines; the one action sits bottom right. */}
        <section className="relative flex min-h-[calc(100svh-4.5rem)] flex-col px-4 pt-6 pb-8 sm:px-10 sm:pb-12 lg:px-14">
          <HeroVideo />
          <div className={`relative z-10 flex justify-between gap-4 text-paper/70 ${MONO}`}>
            <span className="pr-28 sm:pr-0">Spengler Cup Davos · 26–31 Dec 2026 <span aria-hidden="true">/</span> <Link to="/schedule" className="underline-offset-4 hover:text-volt hover:underline">Match Schedule</Link></span>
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
                  </span>,
                  <span key="score">the score<span className="text-volt">.</span></span>,
                ]}
              />
            </h1>
            <Reveal delay={heroReady ? 500 : 0} className="max-w-sm shrink-0 sm:ml-auto">
              <p className="text-[15px] leading-snug text-paper/85">
                The Spengler Cup fan game. Predict real match scenes, back your team and climb the leaderboard.
              </p>
              <div className="mt-6 flex flex-wrap gap-3">
                <SquareAction label="Start your quest" to="/home" />
                <SquareAction label="Log in" to={LOGIN_PATH} ghost />
              </div>
            </Reveal>
          </div>
        </section>

        {/* Statement: the words light up as it scrolls through. */}
        <section aria-label="About the game" className="px-4 pt-24 sm:px-10 sm:pt-32 lg:px-14">
          <p className={`text-paper/50 ${MONO}`}>The fan game</p>
          <ScrollWords
            className="mt-8 max-w-[22em] text-[clamp(1.8rem,3.6vw,3.3rem)] leading-[1.05] font-medium tracking-[-0.035em] font-[Inter_Tight,var(--font-sans)]"
            text="Hitsch Fan Quest turns the Spengler Cup into a game. Call real scenes from Davos, back one of six teams and climb the fan table. Look around first and sign up whenever you want to keep your points."
          />
        </section>

        <Trailer />

        {/* Break mode: tilted phones with the games, point tickers between giant lines. */}
        <BreakModeShowcase />

        {/* Closing: centred under the mountain mark, the last line in grey, then the action. */}
        <section aria-labelledby="ready-heading" className="px-4 pt-32 text-center sm:px-10 sm:pt-40 lg:px-14">
          <img src="/images/background/mountain_white.png" alt="" className="mx-auto h-7 w-auto sm:h-9" />
          <h2 id="ready-heading" className={`mt-10 text-[clamp(3rem,9vw,8.5rem)] ${GIANT}`}>
            <RevealLines
              lines={[
                "Ready? Get on",
                <span key="ice">the <span className="text-volt">ice</span> with</span>,
                <span key="team" className="text-paper/30">your team.</span>,
              ]}
            />
          </h2>
          <p className="mx-auto mt-10 max-w-md text-[15px] leading-snug text-paper/70">
            No account needed to look around. Sign up later to keep your points and play for your team, or log in if you already have one.
          </p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <SquareAction label="Start your quest" to="/home" />
            <SquareAction label="Log in" to={LOGIN_PATH} ghost />
          </div>
        </section>

        {/* Feature cards: a staggered row, every second card set lower. */}
        <section aria-label="What you can do" className="px-4 pt-20 pb-24 sm:px-10 sm:pt-28 sm:pb-32 lg:px-14">
          <div className="grid items-start gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {features.map((feature, index) => (
              <Reveal key={feature.tag} delay={index * 90} className={`min-w-0 ${index % 2 === 1 ? "sm:mt-24" : ""}`}>
                <FeatureCard feature={feature} />
              </Reveal>
            ))}
          </div>
        </section>
      </div>
    </main>
  );
}
