import { useEffect, useRef, useState } from "react";
import { useLocation } from "react-router";
import { PRELOADER_DONE_EVENT } from "./preloaderEvents";

// Shown on every full load of these pages (not on in-app navigation), like itsoffbrand.com.
const PRELOAD_PATHS = ["/", "/home"];
const TEAMS = ["hcd", "fhc", "man", "scl", "ilv", "usc"];

// Assets the first screen needs. Progress is real: each finished (or failed) asset counts.
function assetsFor(path: string) {
  const assets = [
    "/images/background/spengler_cup.png",
    "/images/background/mountain_white.png",
    ...TEAMS.map((id) => `/images/logos/${id}_logo.png`),
  ];
  if (path === "/") return [...assets, "/images/mascots/welcome_mascot.png"];
  let team = "hcd";
  try {
    const saved = localStorage.getItem("hitsch-fan-quest.team") ?? "";
    if (TEAMS.includes(saved)) team = saved;
  } catch {
    // Storage blocked: fall back to the default team's mascot.
  }
  return [...assets, `/images/mascots/${team}_mascot1.png`];
}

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
      className={`preloader grain fixed inset-0 z-[100] flex flex-col justify-between bg-ink px-4 py-6 text-paper sm:px-10 lg:px-14 ${leaving ? "is-leaving" : ""}`}
    >
      <div className="flex items-center justify-between">
        <span className="display text-base sm:text-lg">
          Hitsch<span className="text-volt">.</span>Fan Quest
        </span>
        <span className="tag hidden text-muted sm:inline">● Spengler Cup Davos 2026</span>
      </div>

      <div>
        <p className="display text-[clamp(5rem,22vw,18rem)] tabular-nums">
          {shown}
          <span className="text-volt">%</span>
        </p>
        <div className="mt-4 h-px bg-white/15">
          <div className="preloader-bar h-px bg-volt" style={{ transform: `scaleX(${shown / 100})` }} />
        </div>
        <p className="tag mt-3 text-muted">Getting the ice ready</p>
      </div>
    </div>
  );
}
