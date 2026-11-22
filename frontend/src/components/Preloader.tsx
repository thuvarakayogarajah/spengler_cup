import { useEffect, useRef, useState } from "react";
import { useLocation } from "react-router";
import { PRELOADER_DONE_EVENT } from "./preloaderEvents";
import { CUP_MASCOT, readFanProfile, TEAM_IDS } from "../lib/fanProfile";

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

const MIN_MS = 1200; // a short splash, never a wait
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

  // Splash (mobile spec 01): Hitsch in a face-off circle, the wordmark and a short volt bar.
  return (
    <div
      role="progressbar"
      aria-label="Loading Hitsch Fan Quest"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={shown}
      className={`preloader rd-splash ${leaving ? "is-leaving is-zero" : ""}`}
    >
      <div className="rd-splash-circle" aria-hidden="true">
        <img src="/images/mascots/chatbot.png" alt="" width={96} height={96} />
      </div>
      <span className="rd-splash-word">Hitsch<span className="rd-dot">.</span>Fan Quest</span>
      <span className="rd-splash-bar" aria-hidden="true"><span style={{ width: `${shown}%` }} /></span>
    </div>
  );
}
