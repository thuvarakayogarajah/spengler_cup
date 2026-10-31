import { useEffect, useRef, useState, type CSSProperties } from "react";
import TopBar from "../components/TopBar";
import { PRELOADER_DONE_EVENT, isPreloading } from "../components/preloaderEvents";
import { useNavigate } from "react-router";
import { CUP_MASCOT } from "../lib/fanProfile";

const features = [
  {
    title: "Know your hockey",
    description: "Test your knowledge with hockey quizzes.",
    tag: "● Quiz",
  },
  {
    title: "Back your team",
    description: "Show your colours. Support your favourite team.",
    tag: "△ Team",
  },
  {
    title: "Read the game",
    description: "Discover the stories and stats behind the score.",
    tag: "⁂ Stats",
  },
  {
    title: "Play. Earn. Repeat.",
    description: "Take on challenges and collect points as you play.",
    tag: "◆ Points",
  },
] as const;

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

// Muted, looping trailer behind the hero. The still frame stays until the video really plays,
// so blocked autoplay (e.g. iOS low-power mode) or reduced motion simply leaves the poster.
function HeroVideo() {
  const host = useRef<HTMLDivElement>(null);
  const player = useRef<YTPlayer | null>(null);
  const [playing, setPlaying] = useState(false);
  const [paused, setPaused] = useState(false);
  const [reduceMotion] = useState(() => window.matchMedia("(prefers-reduced-motion: reduce)").matches);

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
        videoId: TRAILER_ID,
        playerVars: {
          autoplay: 0,
          mute: 1,
          loop: 1,
          playlist: TRAILER_ID,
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

  function togglePause() {
    if (paused) player.current?.playVideo();
    else player.current?.pauseVideo();
    setPaused(!paused);
  }

  return (
    <>
      <div aria-hidden="true" className="hero-video pointer-events-none absolute inset-0 z-0 overflow-hidden">
        <img
          src={`https://i.ytimg.com/vi/${TRAILER_ID}/maxresdefault.jpg`}
          alt=""
          className="absolute inset-0 h-full w-full object-cover"
        />
        <div ref={host} className={`hero-video-frame ${playing ? "is-playing" : ""}`} />
        {/* Darken for legibility and melt into the ticker below. */}
        <div className="absolute inset-0 bg-ink/70" />
        <div className="absolute inset-0 bg-linear-to-t from-ink via-ink/30 to-ink/60" />
      </div>
      {playing && (
        <button
          type="button"
          onClick={togglePause}
          aria-label={paused ? "Play background video" : "Pause background video"}
          className="tag absolute top-16 right-4 z-30 flex sm:top-20 items-center gap-2 rounded-full border border-white/25 bg-ink/60 px-3 py-2 text-paper/80 hover:text-paper sm:right-10 lg:right-14"
        >
          <span aria-hidden="true">{paused ? "▶" : "❚❚"}</span>
          {paused ? "Play" : "Pause"}
        </button>
      )}
    </>
  );
}

// Click-to-play: the YouTube player (and its cookies) only loads once the visitor asks for it.
function Trailer() {
  const [playing, setPlaying] = useState(false);

  return (
    <section aria-labelledby="trailer-heading" className="border-b border-white/10 px-4 py-14 sm:px-10 lg:px-14">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="tag text-volt">● Official trailer 2026</p>
          <h2 id="trailer-heading" className="display mt-3 text-[clamp(2rem,6vw,5rem)]">
            Welcome to the 98th<span className="text-volt">.</span>
          </h2>
        </div>
        <p className="max-w-sm text-sm leading-relaxed text-paper/70">
          26–31 December 2026 in Davos. Get in the mood before the puck drops.
        </p>
      </div>

      <div className="relative aspect-video overflow-hidden rounded-md border border-white/10 bg-ink-2">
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
            <img
              src={`https://i.ytimg.com/vi/${TRAILER_ID}/maxresdefault.jpg`}
              onError={(event) => {
                event.currentTarget.src = `https://i.ytimg.com/vi/${TRAILER_ID}/hqdefault.jpg`;
              }}
              alt=""
              loading="lazy"
              className="trailer-thumb h-full w-full object-cover"
            />
            <span aria-hidden="true" className="absolute inset-0 bg-linear-to-t from-ink/80 via-ink/20 to-transparent" />
            <span className="absolute bottom-4 left-4 flex items-center gap-4 sm:bottom-8 sm:left-8">
              <span
                aria-hidden="true"
                className="trailer-play flex h-14 w-14 items-center justify-center rounded-full bg-volt text-ink sm:h-20 sm:w-20"
              >
                <svg viewBox="0 0 24 24" className="ml-1 h-6 w-6 sm:h-8 sm:w-8" fill="currentColor">
                  <path d="M7 4.5v15l13-7.5-13-7.5Z" />
                </svg>
              </span>
              <span className="text-left">
                <span className="display block text-lg sm:text-2xl">Play trailer</span>
                <span className="tag mt-1 block text-paper/70">Spengler Cup Davos · YouTube</span>
              </span>
            </span>
          </button>
        )}
      </div>
    </section>
  );
}

export default function WelcomePage() {
  const navigate = useNavigate();
  const start = () => navigate("/home");

  return (
    <main className="min-h-svh bg-ink text-paper">
      <div className="grain flex min-h-svh flex-col overflow-hidden">
        <TopBar />

        {/* Hero: giant headline with Hitsch breaking out of the grid */}
        <section className="relative flex flex-1 flex-col px-4 pt-8 pb-10 sm:px-10 sm:pt-12 lg:px-14">
          <HeroVideo />
          <div className="relative z-10 flex items-center justify-between">
            <p className="tag text-volt">Your team. Your game. Your quest.</p>
            <p className="tag hidden text-muted sm:block">Scroll ↓</p>
          </div>

          <h1 className="display relative z-10 mt-6 text-[clamp(2.6rem,11vw,10.5rem)]">
            <span className="line-mask">
              <span style={{ "--i": 0 } as CSSProperties}>Play the game</span>
            </span>
            <span className="line-mask">
              <span
                style={{ "--i": 1 } as CSSProperties}
                className="text-transparent [-webkit-text-stroke:1.5px_var(--color-paper)]"
              >
                beyond
              </span>
            </span>
            <span className="line-mask">
              <span style={{ "--i": 2 } as CSSProperties}>
                the score<span className="text-volt">.</span>
              </span>
            </span>
          </h1>

          <img
            src={CUP_MASCOT}
            alt="Hitsch, the Spengler Cup hockey mascot"
            width="1254"
            height="1254"
            style={{ "--delay": "300ms" } as CSSProperties}
            className="rise-slow pointer-events-none relative z-20 mx-auto mt-6 h-[clamp(220px,45svh,420px)] w-auto object-contain mix-blend-lighten drop-shadow-[0_30px_40px_rgba(0,0,0,0.55)] sm:absolute sm:right-6 sm:bottom-0 sm:mt-0 sm:h-[min(78%,640px)] lg:right-14"
          />

          <div
            style={{ "--delay": "450ms" } as CSSProperties}
            className="rise relative z-10 mt-8 flex flex-col gap-4 sm:mt-auto sm:max-w-md sm:pt-10"
          >
            <p className="text-base leading-relaxed text-paper/75">
              The Spengler Cup fan game. Predict real match scenes, back your team
              and climb the leaderboard. Look around first – sign up whenever you want to save points.
            </p>
            <button
              type="button"
              onClick={start}
              className="arrow-link min-h-14 w-full justify-between rounded-full bg-volt px-7 text-base text-ink transition-colors hover:bg-paper focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-volt sm:w-auto sm:justify-center"
            >
              Start your quest <span className="arrow" aria-hidden="true">→</span>
            </button>
          </div>
        </section>

        <TeamTicker />

        <Trailer />

        {/* Editorial feature grid */}
        <section className="grid border-b border-white/10 sm:grid-cols-2 lg:grid-cols-4">
          {features.map((feature, index) => (
            <article
              key={feature.title}
              className="group flex min-h-40 flex-col sm:min-h-56 border-white/10 px-4 py-7 transition-colors hover:bg-paper hover:text-ink max-sm:border-b sm:border-r sm:px-8"
            >
              <div className="flex items-center justify-between">
                <span className="tag text-muted group-hover:text-ink/60">{feature.tag}</span>
                <span className="font-mono text-xs text-muted group-hover:text-ink/60">
                  {String(index + 1).padStart(2, "0")}
                </span>
              </div>
              <h2 className="display mt-auto pt-6 text-2xl sm:pt-10">{feature.title}</h2>
              <p className="mt-3 text-sm leading-relaxed text-paper/70 group-hover:text-ink/70">
                {feature.description}
              </p>
            </article>
          ))}
        </section>

        {/* Closing call to action */}
        <section className="flex flex-col gap-6 px-4 py-14 sm:flex-row sm:items-end sm:justify-between sm:px-10 lg:px-14">
          <h2 className="display text-[clamp(2rem,6vw,5rem)]">
            Ready<span className="text-volt">?</span>
          </h2>
          <button type="button" onClick={start} className="arrow-link text-lg text-volt hover:text-paper">
            Get on the ice <span className="arrow" aria-hidden="true">→</span>
          </button>
        </section>
      </div>
    </main>
  );
}
