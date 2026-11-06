import { useEffect, useRef, useState, type CSSProperties } from "react";
import { useLocation } from "react-router";
import { PRELOADER_DONE_EVENT } from "./preloaderEvents";
import { CUP_MASCOT, readFanProfile, TEAM_IDS, TEAM_THEMES } from "../lib/fanProfile";

// Shown on every full load of these pages (not on in-app navigation), like itsoffbrand.com.
const PRELOAD_PATHS = ["/", "/home"];

// Assets the first screen needs. Progress is real: each finished (or failed) asset counts.
function assetsFor(path: string) {
  const assets = [
    "/images/background/spengler_cup_white.png",
    "/images/background/mountain_white.png",
  ];
  if (path === "/") return [...assets, ...TEAM_IDS.map((id) => `/images/logos/${id}_logo.png`), CUP_MASCOT];
  const { team } = readFanProfile();
  return team
    ? [...assets, `/images/logos/${team}_logo.png`, `/images/mascots/${team}_mascot1.png`]
    : [...assets, CUP_MASCOT];
}

// Background: the six crests repeated in a tilted grid, each on a glow in its team colour. Rows shift
// the order by two and sit half a step apart, so the same crest never lines up with itself.
const COLLAGE_ROWS = 8;
const COLLAGE_COLS = 10;
const collage = Array.from({ length: COLLAGE_ROWS }, (_, row) =>
  Array.from({ length: COLLAGE_COLS }, (_, col) => TEAM_IDS[(row * 2 + col) % TEAM_IDS.length]),
);

const MIN_MS = 900; // long enough for the count to be readable
const MAX_MS = 6000; // never block the app on a slow asset
const EXIT_MS = 700;

export default function Preloader() {
  const { pathname } = useLocation();
  // Decided once, on the initial load; later route changes never bring it back.
  const [initialPath] = useState(pathname);
  const [visible, setVisible] = useState(() => PRELOAD_PATHS.includes(initialPath));
  const [leaving, setLeaving] = useState(false);
  const [shown, setShown] = useState(0);
  const target = useRef(0);

  useEffect(() => {
    if (!visible) return;
    const root = document.documentElement;
    // Page animations wait behind the loader instead of playing unseen.
    root.classList.add("is-loading");

    const assets = assetsFor(initialPath);
    const total = assets.length + 1;
    let done = 0;
    const tick = () => {
      done += 1;
      target.current = (done / total) * 100;
    };
    assets.forEach((src) => {
      const image = new Image();
      image.onload = tick;
      image.onerror = tick;
      image.src = src;
    });
    document.fonts.ready.then(tick, tick);

    const start = performance.now();
    let frame = 0;
    let value = 0;
    const step = (now: number) => {
      // The count may only run as fast as MIN_MS allows, and jumps to 100 at MAX_MS.
      const timeCap = Math.min(100, ((now - start) / MIN_MS) * 100);
      const goal = now - start > MAX_MS ? 100 : Math.min(target.current, timeCap);
      value += (goal - value) * 0.18;
      if (goal - value < 0.5) value = goal;
      setShown(Math.round(value));
      if (value >= 100) {
        root.classList.remove("is-loading");
        window.dispatchEvent(new Event(PRELOADER_DONE_EVENT));
        setLeaving(true);
        window.setTimeout(() => setVisible(false), EXIT_MS);
        return;
      }
      frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);

    return () => {
      cancelAnimationFrame(frame);
      root.classList.remove("is-loading");
    };
  }, [visible, initialPath]);

  if (!visible) return null;

  return (
    <div
      role="progressbar"
      aria-label="Loading Hitsch Fan Quest"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={shown}
      className={`preloader grain fixed inset-0 z-[100] flex flex-col justify-between bg-ink px-4 py-6 text-paper sm:px-10 lg:px-14 ${leaving ? "is-leaving is-zero" : ""}`}
    >
      {/* Kept faint and still; it never holds up the count. */}
      <div aria-hidden="true" className="preloader-collage pointer-events-none absolute inset-0 overflow-hidden">
        <div className="preloader-collage-grid">
          {collage.map((row, rowIndex) => (
            <div key={rowIndex} className="preloader-collage-row">
              {row.map((team, colIndex) => (
                <span key={colIndex} className="preloader-crest" style={{ "--team": TEAM_THEMES[team].accent } as CSSProperties}>
                  <img src={`/images/logos/${team}_logo.png`} alt="" decoding="async" />
                </span>
              ))}
            </div>
          ))}
        </div>
      </div>

      <div className="relative flex justify-end">
        <span className="tag text-muted">● Spengler Cup Davos 2026</span>
      </div>

      {/* The header's wordmark in the middle of the screen, as outlines; a solid copy on top is uncovered
          left to right with the count. */}
      <p className="relative mx-auto w-fit max-w-full text-[clamp(1.6rem,7.2vw,8rem)] leading-[0.8]">
        <span aria-hidden="true" className="preloader-outline flex items-end gap-[0.25em]">
          <img src="/images/background/mountain_white.png" alt="" className="h-[0.78em] w-auto shrink-0 object-contain object-bottom opacity-25" />
          <span className="display whitespace-nowrap">
            Hitsch<span className="text-volt">.</span>Fan Quest
          </span>
        </span>
        <span
          aria-hidden="true"
          className="absolute inset-0 flex items-end gap-[0.25em]"
          style={{ clipPath: `inset(0 ${100 - shown}% 0 0)` }}
        >
          <img src="/images/background/mountain_white.png" alt="" className="h-[0.78em] w-auto shrink-0 object-contain object-bottom" />
          <span className="display whitespace-nowrap">
            Hitsch<span className="text-volt">.</span>Fan Quest
          </span>
        </span>
      </p>

      <div className="tag relative flex justify-between text-muted">
        <span>{leaving ? "Let's play" : "Getting the ice ready"}</span>
        <span className="tabular-nums">{shown}%</span>
      </div>
    </div>
  );
}
