import { useCallback, useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent } from "react";
import { useLocation, useNavigate } from "react-router";
import { isPreloading, PRELOADER_DONE_EVENT } from "./preloaderEvents";
import { endTour, markTourSeen, TOUR_PARAM, tourPending } from "../lib/walkthrough";
import { prefersReducedMotion } from "../lib/motion";
import "./Walkthrough.css";

type Context = { signedIn: boolean; hasProfile: boolean };
type Step = {
  /** Matches data-tour on the element to light up; the first visible match wins (desktop or phone nav). */
  target: string;
  /** Elements in the fixed header sit out of view once the page scrolls, so those steps go back to the top. */
  scroll: "center" | "top" | "none";
  title: string;
  text: (context: Context) => string;
};

const STEPS: Step[] = [
  { target: "challenges", scroll: "center", title: "Play in every break",
    text: ({ signedIn }) => signedIn
      ? "A quick game opens in every short break and intermission. Right calls earn points for your team."
      : "A quick game opens in every short break and intermission. Log in when you want to play and earn points for your team." },
  { target: "match-center", scroll: "center", title: "Relive the game",
    text: () => "Rewatch real scenes from Davos and get to know the players on the ice." },
  { target: "leaderboard", scroll: "center", title: "Climb the fan table",
    text: () => "Every point counts for your team. See where it stands against the other five." },
  { target: "profile", scroll: "top", title: "Your fan pass",
    text: ({ signedIn, hasProfile }) => signedIn && hasProfile
      ? "Your badges, stamps, points and team, all in one place."
      : "Pick your team here, and sign up whenever you want to keep your points." },
  { target: "hitsch", scroll: "none", title: "Ask Hitsch",
    text: () => "Stuck on a rule or looking for the next game? Hitsch answers in the chat." },
];

// Room around the lit element, the gap to the card, and the screen gutter.
const PAD = 8, GAP = 14, GUTTER = 16;
// Wait after the preloader (or the page's own card entrance) before the tour opens.
const START_DELAY = 700;

type Box = { top: number; left: number; width: number; height: number };

function findTarget(name: string) {
  for (const element of document.querySelectorAll<HTMLElement>(`[data-tour="${name}"]`)) {
    const box = element.getBoundingClientRect();
    if (box.width > 0 && box.height > 0) return element;
  }
  return null;
}

function sameBox(a: Box | null, b: Box | null) {
  return a === b || (!!a && !!b && a.top === b.top && a.left === b.left && a.width === b.width && a.height === b.height);
}

/** Below the lit element if it fits, else above, else pinned to the screen edge away from it. */
function placeCard(spot: Box, card: { width: number; height: number }) {
  const vw = window.innerWidth, vh = window.innerHeight;
  const below = spot.top + spot.height + GAP;
  const above = spot.top - GAP - card.height;
  const top = below + card.height <= vh - GUTTER ? below
    : above >= GUTTER ? above
    : spot.top + spot.height / 2 < vh / 2 ? vh - GUTTER - card.height : GUTTER;
  const left = Math.min(Math.max(spot.left + spot.width / 2 - card.width / 2, GUTTER), vw - GUTTER - card.width);
  return { top: Math.max(top, GUTTER), left };
}

/**
 * First-visit tour on Home: dims the page and lights up one thing at a time (the cards, the fan
 * pass in the nav, the Hitsch button) with a short card next to it. Runs once for every fan, guest
 * or signed in, and again from /home?tour=1. A modal dialog, so focus stays inside, Escape skips it
 * and the page underneath can't be clicked or scrolled while it runs.
 */
export default function Walkthrough({ signedIn, hasProfile }: Context) {
  const { pathname, search } = useLocation();
  const navigate = useNavigate();
  const [steps, setSteps] = useState<Step[] | null>(null);
  const [index, setIndex] = useState(0);
  const [spot, setSpot] = useState<Box | null>(null);
  const [cardSize, setCardSize] = useState<{ width: number; height: number } | null>(null);
  // Set one frame after the first placement, so the light and the card appear in place and only
  // glide from then on.
  const [placed, setPlaced] = useState(false);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const cardRef = useRef<HTMLElement>(null);
  const nextRef = useRef<HTMLButtonElement>(null);
  const step = steps?.[index] ?? null;

  // Open once the preloader is gone, with only the steps whose element is on the page.
  useEffect(() => {
    if (!tourPending(pathname, search)) return;
    let timer = 0;
    const start = () => {
      timer = window.setTimeout(() => {
        const available = STEPS.filter((item) => findTarget(item.target));
        if (available.length) setSteps(available);
        else { markTourSeen(); endTour(); }
      }, START_DELAY);
    };
    if (isPreloading()) window.addEventListener(PRELOADER_DONE_EVENT, start, { once: true });
    else start();
    return () => { window.clearTimeout(timer); window.removeEventListener(PRELOADER_DONE_EVENT, start); };
    // Decided once per visit; the tour strips its own ?tour=1 when it closes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (steps && dialog && !dialog.open) dialog.showModal();
  }, [steps]);

  // Bring the step's element into view and keep the light on it, also while the page scrolls there
  // and the header changes size.
  useEffect(() => {
    if (!step) return;
    const reduce = prefersReducedMotion();
    let element = findTarget(step.target);
    if (step.scroll === "top") window.scrollTo({ top: 0, behavior: reduce ? "auto" : "smooth" });
    else if (step.scroll === "center") element?.scrollIntoView({ block: "center", behavior: reduce ? "auto" : "smooth" });
    let frame = 0;
    const track = () => {
      if (!element?.isConnected) element = findTarget(step.target);
      const box = element?.getBoundingClientRect();
      const next = box ? { top: box.top - PAD, left: box.left - PAD, width: box.width + PAD * 2, height: box.height + PAD * 2 } : null;
      setSpot((current) => (sameBox(current, next) ? current : next));
      frame = requestAnimationFrame(track);
    };
    track();
    return () => cancelAnimationFrame(frame);
  }, [step]);

  // The page under the tour stays put: wheel and touch scrolling are swallowed by the dialog.
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!steps || !dialog) return;
    const stop = (event: Event) => event.preventDefault();
    dialog.addEventListener("wheel", stop, { passive: false });
    dialog.addEventListener("touchmove", stop, { passive: false });
    return () => { dialog.removeEventListener("wheel", stop); dialog.removeEventListener("touchmove", stop); };
  }, [steps]);

  // The card's size decides where it goes; it changes with each step's text and the screen width.
  useLayoutEffect(() => {
    const card = cardRef.current;
    if (!steps || !card) return;
    const measure = () => {
      const size = { width: card.offsetWidth, height: card.offsetHeight };
      setCardSize((current) => (current && current.width === size.width && current.height === size.height ? current : size));
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(card);
    return () => observer.disconnect();
  }, [steps]);

  const position = spot && cardSize ? placeCard(spot, cardSize) : null;
  const ready = position !== null;
  useEffect(() => {
    if (!ready || placed) return;
    const frame = requestAnimationFrame(() => setPlaced(true));
    return () => cancelAnimationFrame(frame);
  }, [ready, placed]);

  // Focus sits on Next for each step; the card is hidden until placed and can't take focus before.
  useEffect(() => {
    if (placed) nextRef.current?.focus({ preventScroll: true });
  }, [placed, index]);

  const close = useCallback(() => {
    dialogRef.current?.close();
    setSteps(null);
    setIndex(0);
    setPlaced(false);
    markTourSeen();
    if (new URLSearchParams(search).has(TOUR_PARAM)) navigate(pathname, { replace: true });
    endTour();
  }, [navigate, pathname, search]);

  const go = (offset: number) => {
    if (!steps) return;
    const next = index + offset;
    if (next >= steps.length) close();
    else if (next >= 0) setIndex(next);
  };

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === "ArrowRight") { event.preventDefault(); go(1); }
    else if (event.key === "ArrowLeft") { event.preventDefault(); go(-1); }
  };

  if (!steps || !step) return null;
  const last = index === steps.length - 1;

  return <dialog ref={dialogRef} className="wt" aria-labelledby="wt-title" aria-describedby="wt-text"
    onCancel={(event) => { event.preventDefault(); close(); }} onKeyDown={onKeyDown}>
    <div className="wt-spot" aria-hidden="true" data-ready={placed || undefined}
      style={spot ? { top: spot.top, left: spot.left, width: spot.width, height: spot.height } : undefined} />

    <section ref={cardRef} className="wt-card" data-ready={placed || undefined}
      style={position ? { top: position.top, left: position.left } : undefined}>
      <div key={index} className="wt-card-body">
        <p className="wt-count"><span className="sr-only">Step </span>{index + 1}<span aria-hidden="true"> / </span><span className="sr-only"> of </span>{steps.length}</p>
        <h2 id="wt-title" className="wt-title">{step.title}</h2>
        <p id="wt-text" className="wt-text" aria-live="polite">{step.text({ signedIn, hasProfile })}</p>
      </div>
      <ol className="wt-dots" aria-hidden="true">
        {steps.map((item, dot) => <li key={item.target} data-now={dot === index || undefined} data-done={dot < index || undefined} />)}
      </ol>
      <div className="wt-actions">
        {!last && <button type="button" className="wt-skip" onClick={close}>Skip tour</button>}
        {index > 0 && <button type="button" className="wt-back" onClick={() => go(-1)}>Back</button>}
        <button ref={nextRef} type="button" className="wt-next" onClick={() => go(1)}>
          {last ? "Let's go" : <>Next <span aria-hidden="true">→</span></>}
        </button>
      </div>
    </section>
  </dialog>;
}
