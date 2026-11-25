import { useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { prefersReducedMotion } from "./motion";

// The fixed page header slides away while the page scrolls down and returns as a compact bar
// on the way up; back at the top it grows to full size.
// Desktop morphs between the two states with a view transition; phones animate them with
// Motion (FanQuestHeader), so here the state only changes inside a transition on desktop.

/** Same breakpoint as the bottom tab bar in questShell.css. */
export const MOBILE_HEADER_QUERY = "(max-width: 1023px)";
/** Two thresholds, so the header does not flicker while the page rests near one of them. */
const COMPACT_AFTER = 72;
const EXPAND_BEFORE = 24;
/** Scroll distance in one direction before the bar hides or returns (ignores trackpad jitter). */
const DIRECTION_TOLERANCE = 10;

/** Phone sizes of the fixed page header (questShell.css), full and compact, for Motion. */
export const PHONE_HEADER = { brandRow: [70, 52], mountain: [24, 0], secondRow: [58, 50] } as const;
export const HEADER_EASE = [0.2, 0.8, 0.2, 1] as const;

export function useMediaQuery(query: string) {
  const [matches, setMatches] = useState(() => window.matchMedia(query).matches);
  useEffect(() => {
    const media = window.matchMedia(query);
    const update = () => setMatches(media.matches);
    update();
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, [query]);
  return matches;
}

/** Whether the header shows its compact bar, and whether it has slid out of view. */
export function useCompactHeader() {
  const [compact, setCompact] = useState(() => window.scrollY > COMPACT_AFTER);
  const [hidden, setHidden] = useState(false);
  const current = useRef(compact);
  useEffect(() => {
    let frame = 0;
    let turnY = window.scrollY;
    let lastY = turnY;
    let down = true;
    let hiddenNow = false;
    const apply = (next: boolean, animate = true) => {
      current.current = next;
      const morph = animate && "startViewTransition" in document && !window.matchMedia(MOBILE_HEADER_QUERY).matches && !prefersReducedMotion();
      if (!morph) { setCompact(next); return; }
      // Only the header takes part: the rest of the page keeps scrolling live underneath.
      const root = document.documentElement;
      root.classList.add("header-morph");
      document.startViewTransition(() => flushSync(() => setCompact(next))).finished
        .finally(() => { if (current.current === next) root.classList.remove("header-morph"); });
    };
    const check = () => {
      frame = 0;
      const y = Math.max(0, window.scrollY);
      // Remember where the scroll direction last turned, then compare the distance since.
      if (y !== lastY && (y > lastY) !== down) { down = y > lastY; turnY = lastY; }
      lastY = y;
      // Scrolling down past the full bar slides the whole header away; scrolling up brings it back.
      if (y <= COMPACT_AFTER) hiddenNow = false;
      else if (Math.abs(y - turnY) > DIRECTION_TOLERANCE) hiddenNow = down;
      setHidden(hiddenNow);
      // Out of view it turns compact without a morph, so it returns as the compact bar.
      if (!current.current && y > COMPACT_AFTER) apply(true, !hiddenNow);
      else if (current.current && y < EXPAND_BEFORE) apply(false);
    };
    const onScroll = () => { if (!frame) frame = requestAnimationFrame(check); };
    check();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      cancelAnimationFrame(frame);
      document.documentElement.classList.remove("header-morph");
    };
  }, []);
  return { compact, hidden };
}
