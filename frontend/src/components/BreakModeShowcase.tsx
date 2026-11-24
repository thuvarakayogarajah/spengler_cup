import { useEffect, useRef, useState, type CSSProperties, type RefObject } from "react";
import { RevealLines } from "./Motion";
import { prefersReducedMotion, useInView } from "../lib/motion";
import "./BreakModeShowcase.css";

// Landing section in place of the numbers, in two steps: play games in the breaks (Goal or Not,
// Tempo Check), then collect stamps and see your score on the leaderboard (fan pass, team ranking).
// Giant staggered lines, tilted phones with real screenshots of the app, and tickers between them.
// The screenshots live in public/images/landing/app (390 x 844 iPhone viewport, preview mode, demo data).
// When a screen changes noticeably, take them again so the landing page shows what fans actually get.

const MONO = "font-sans font-semibold text-[11px] tracking-[0.08em]";

type Ticker = { points: string; title: string; game: string; when: string; className: string };

// Each ticker describes the phone next to it, with the game, team and points shown on that screen.
// On wide screens t1 sits by Goal or Not, t3 by Tempo Check, t5 by the fan pass, t4 by the team
// ranking. Points follow the real scoring. A ticker without "+" is a rank, not points earned.
const TICKERS_TOP: Ticker[] = [
  { points: "+10", title: "Right call", game: "Goal or Not · HCD", when: "1st break", className: "bm-t1" },
  { points: "+7", title: "Within 10 km/h", game: "Tempo Check · HCD", when: "1st break", className: "bm-t3" },
];
const TICKERS_BOTTOM: Ticker[] = [
  { points: "3", title: "Badges unlocked", game: "Rookie · Matchday · First Pick", when: "Fan pass · page 2", className: "bm-t5" },
  { points: "1st", title: "FHC leads the teams", game: "Team ranking · Ø 128.1", when: "Average per fan", className: "bm-t4" },
];

function TickerItem({ ticker, index }: { ticker: Ticker; index: number }) {
  const earned = ticker.points.startsWith("+");
  return <li className={`bm-ticker ${ticker.className}`} style={{ "--i": index } as CSSProperties}>
    {/* The "+" badge marks points earned; ranks keep the space so the columns line up. */}
    <span className="bm-ticker-plus" aria-hidden="true" style={earned ? undefined : { visibility: "hidden" }}>+</span>
    <span className="bm-ticker-points">{earned ? ticker.points.slice(1) : ticker.points}</span>
    <span className="bm-ticker-text">
      <span>{ticker.title}</span>
      <span>{ticker.game}</span>
      <span className="text-paper/55">{ticker.when}</span>
    </span>
  </li>;
}

/** Sets --p on each block while it crosses the screen: -1 entering at the bottom, 0 centred, 1 leaving
 *  at the top. The phones read it for their parallax drift; with reduced motion it stays 0. */
function useScrollProgress(blocks: RefObject<HTMLElement | null>[]) {
  useEffect(() => {
    if (prefersReducedMotion()) return;
    let frame = 0;
    const update = () => {
      frame = 0;
      const middle = window.innerHeight / 2;
      for (const block of blocks) {
        const node = block.current;
        if (!node) continue;
        const box = node.getBoundingClientRect();
        // Off screen there is nothing to move.
        if (box.bottom < 0 || box.top > window.innerHeight) continue;
        const progress = (middle - (box.top + box.height / 2)) / (window.innerHeight / 2 + box.height / 2);
        node.style.setProperty("--p", Math.max(-1, Math.min(1, progress)).toFixed(3));
      }
    };
    const schedule = () => { frame ||= requestAnimationFrame(update); };
    update();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    return () => {
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      cancelAnimationFrame(frame);
    };
  }, [blocks]);
}

// The figure places and tilts the phone and drifts on scroll; the body inside floats and lifts on hover.
function Phone({ label, className, screen }: { label: string; className: string; screen: string }) {
  return <figure className={`bm-phone ${className}`} role="img" aria-label={label}>
    <span className="bm-phone-body">
      <span className="bm-phone-screen" aria-hidden="true">
        <span className="bm-status"><span>20:15</span><span className="bm-island" /><span>5G ▮▮</span></span>
        <img className="bm-screenshot" src={`/images/landing/app/${screen}.jpg`} alt="" loading="lazy" decoding="async" draggable={false} />
      </span>
    </span>
  </figure>;
}

export default function BreakModeShowcase() {
  const top = useRef<HTMLDivElement>(null);
  const bottom = useRef<HTMLDivElement>(null);
  const topIn = useInView(top);
  const bottomIn = useInView(bottom);
  const [blocks] = useState(() => [top, bottom]);
  useScrollProgress(blocks);
  return <section aria-labelledby="break-mode-heading" className="bm">
    <div ref={top} className="bm-block bm-block-top" data-in={topIn || undefined}>
      <p className={`bm-aside bm-aside-top text-paper/60 ${MONO}`}>Short break, timeout or intermission: a game opens on your phone. Make your call before the break ends.</p>
      <h2 id="break-mode-heading" className="bm-giant">
        <RevealLines lines={[<span key="a" className="bm-line-left">Play</span>, <span key="b" className="bm-line-right">games.</span>]} />
      </h2>
      <Phone label="Goal or Not on a phone: a shot on the rink, with the buttons Goal and No goal" className="bm-phone-a" screen="goal-or-not" />
      <Phone label="Tempo Check on a phone: guess how fast the shot was, here 120 km/h" className="bm-phone-b" screen="tempo-check" />
      <ul className="bm-tickers" aria-label="Points fans earn in the breaks">
        {TICKERS_TOP.map((ticker, index) => <TickerItem key={ticker.title} ticker={ticker} index={index} />)}
      </ul>
    </div>

    <div ref={bottom} className="bm-block bm-block-bottom" data-in={bottomIn || undefined}>
      <p className={`bm-aside bm-aside-bottom text-paper/60 ${MONO}`}>Collect stamps and badges in your fan pass as you play. Your points go into your team's average on the leaderboard.</p>
      <p className="bm-giant" aria-label="Stamps, scores, glory: collect badges and climb the leaderboard">
        <RevealLines lines={[
          <span key="a">Stamps.</span>,
          <span key="b">Scores.</span>,
          <span key="c" className="bm-line-indent"><span className="bm-accent">Glory.</span></span>,
        ]} />
      </p>
      <ul className="bm-tickers" aria-label="Your stamps and your place on the leaderboard">
        {TICKERS_BOTTOM.map((ticker, index) => <TickerItem key={ticker.title} ticker={ticker} index={index} />)}
      </ul>
      <Phone label="The fan pass on a phone: its badges page, with Rookie Graduate, Matchday and First Pick unlocked" className="bm-phone-c" screen="fan-pass" />
      <Phone label="The team ranking on a phone: teams ranked by average points per fan" className="bm-phone-d" screen="team-ranking" />
    </div>
  </section>;
}
