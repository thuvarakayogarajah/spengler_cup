import { useEffect, useRef, useState, type CSSProperties, type ReactNode, type RefObject } from "react";
import { RevealLines } from "./Motion";
import { prefersReducedMotion, useInView } from "../lib/motion";
import "./BreakModeShowcase.css";

// Landing section in place of the numbers: giant staggered lines on the page's rink backdrop, tilted phones with
// small replicas of the Fan Quest screens, and point tickers floating between them. The phones are
// illustrations (no live data); the fan names on them are made up.

const MONO = "font-mono text-[11px] tracking-[0.08em] uppercase";

type Ticker = { points: string; title: string; game: string; when: string; className: string };

const TICKERS_TOP: Ticker[] = [
  { points: "+10", title: "Right call", game: "Goal or Not · HCD", when: "1st break", className: "bm-t1" },
  { points: "+7", title: "Within 10 km/h", game: "Tempo Check · USC", when: "Timeout", className: "bm-t2" },
  { points: "+16", title: "Perfect chronicle", game: "Game Chronicle · SCL", when: "2nd intermission", className: "bm-t3" },
];
const TICKERS_BOTTOM: Ticker[] = [
  { points: "+20", title: "Duel won", game: "Fan Duel · FHC", when: "1st intermission", className: "bm-t4" },
  { points: "+6", title: "3 cards in place", game: "Game Chronicle · ILV", when: "2nd intermission", className: "bm-t5" },
];

function TickerItem({ ticker, index }: { ticker: Ticker; index: number }) {
  return <li className={`bm-ticker ${ticker.className}`} style={{ "--i": index } as CSSProperties}>
    <span className="bm-ticker-plus" aria-hidden="true">+</span>
    <span className="bm-ticker-points">{ticker.points.slice(1)}</span>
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

/** Counts the break down from 1:30 and starts over, so the Goal or Not phone looks live. */
function BreakCountdown() {
  const [seconds, setSeconds] = useState(84);
  useEffect(() => {
    if (prefersReducedMotion()) return;
    const timer = setInterval(() => setSeconds((value) => (value <= 0 ? 90 : value - 1)), 1000);
    return () => clearInterval(timer);
  }, []);
  return <span className="bm-countdown">Break ends in {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, "0")}</span>;
}

// The figure places and tilts the phone and drifts on scroll; the body inside floats and lifts on hover.
function Phone({ label, className, children }: { label: string; className: string; children: ReactNode }) {
  return <figure className={`bm-phone ${className}`} role="img" aria-label={label}>
    <span className="bm-phone-body">
      <span className="bm-phone-screen" aria-hidden="true">
        <span className="bm-status"><span>20:15</span><span className="bm-island" /><span>5G ▮▮</span></span>
        {children}
      </span>
    </span>
  </figure>;
}

function GoalOrNotScreen() {
  return <>
    <span className="bm-app-title">Goal or Not?</span>
    <span className="bm-app-sub">Period 2 · HCD shooting</span>
    <svg viewBox="0 0 600 255" className="bm-rink">
      <rect x="13" y="13" width="574" height="229" rx="52" fill="#F6FCFE" stroke="#739FB7" strokeWidth="8" />
      <path d="M300 15v225M153 20v215M447 20v215" stroke="#9ABBC8" strokeWidth="8" />
      <circle cx="300" cy="128" r="40" fill="none" stroke="#D55561" strokeWidth="6" />
      <path d="M558 98h9v60h-9" fill="none" stroke="#D55561" strokeWidth="10" />
      <circle cx="545" cy="128" r="16" fill="#E6B93D" stroke="#704B08" strokeWidth="6" />
      <circle cx="460" cy="96" r="14" fill="#DA515C" stroke="white" strokeWidth="6" />
    </svg>
    <span className="bm-tiles">
      <span className="bm-tile" data-goal>Goal<small>it goes in</small></span>
      <span className="bm-tile">No goal<small>saved or missed</small></span>
    </span>
    <BreakCountdown />
  </>;
}

function FanPassScreen() {
  return <>
    <span className="bm-app-title">My fan pass</span>
    <span className="bm-pass">
      <span className="bm-pass-art">26</span>
      <span className="bm-pass-head">
        <span className="bm-pass-number">26</span>
        <img src="/images/logos/hcd_logo.png" alt="" className="bm-pass-logo" />
      </span>
      <span className="bm-pass-short">HCD</span>
      <span className="bm-pass-name">Puckfan</span>
      <span className="bm-pass-stats">
        <span><small>Pts</small>126</span>
        <span><small>Rank</small>4</span>
        <span><small>Calls</small>14</span>
      </span>
    </span>
    <span className="bm-feed">
      <span><b>+10</b> Right call</span>
      <span><b>+7</b> Tempo Check</span>
      <span><b>+16</b> Perfect chronicle</span>
    </span>
  </>;
}

function LeaderboardScreen() {
  const rows: [string, string, number][] = [
    ["Eisfee", "hcd", 312], ["Bluelinebob", "usc", 287], ["Kurvenkind", "scl", 254], ["Puckfan", "hcd", 226], ["Zamboni", "fhc", 198],
  ];
  return <>
    <span className="bm-app-title">Leaderboard</span>
    <span className="bm-app-sub">Fan table · all games</span>
    <span className="bm-board">
      {rows.map(([name, team, points], index) => <span key={name} className="bm-row" data-me={name === "Puckfan" || undefined}>
        <span className="bm-row-rank">{index + 1}</span>
        <img src={`/images/logos/${team}_logo.png`} alt="" />
        <span className="bm-row-name">{name}</span>
        <span className="bm-row-points">{points}</span>
      </span>)}
    </span>
  </>;
}

function ChronicleScreen() {
  const cards: [string, string, string, string][] = [
    ["7", "USC", "GOAL", "#FF566D"], ["12", "HCD", "GOAL", "#FFD633"], ["4", "HCD", "PEN", "#FFD633"], ["9", "USC", "PEN", "#FF566D"],
  ];
  return <>
    <span className="bm-app-title">Game Chronicle</span>
    <span className="bm-app-sub">Rebuild the game</span>
    <span className="bm-chronicle">
      {cards.map(([number, team, event, color], index) => <span key={number} className="bm-ccard" style={{ "--c": color } as CSSProperties}>
        <span className="bm-ccard-slot">{index + 1}</span>
        <span className="bm-ccard-number">{number}</span>
        <span className="bm-ccard-team">{team}</span>
        <span className="bm-ccard-box">{event}</span>
        <span className="bm-ccard-box">??:??</span>
      </span>)}
    </span>
    <span className="bm-lock">Lock in my order</span>
  </>;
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
      <p className={`bm-aside bm-aside-top text-paper/60 ${MONO}`}>Short break, timeout or intermission: a game opens on your phone and closes with the break.</p>
      <h2 id="break-mode-heading" className="bm-giant">
        <RevealLines lines={[<span key="a" className="bm-line-left">Break</span>, <span key="b" className="bm-line-right">mode</span>]} />
      </h2>
      <Phone label="Goal or Not on a phone: a shot on the rink, with the buttons Goal and No goal" className="bm-phone-a"><GoalOrNotScreen /></Phone>
      <Phone label="The fan pass on a phone: number, team, points and the last right calls" className="bm-phone-b"><FanPassScreen /></Phone>
      <ul className="bm-tickers" aria-label="Points fans earn in the breaks">
        {TICKERS_TOP.map((ticker, index) => <TickerItem key={ticker.title} ticker={ticker} index={index} />)}
      </ul>
    </div>

    <div ref={bottom} className="bm-block bm-block-bottom" data-in={bottomIn || undefined}>
      <p className={`bm-aside bm-aside-bottom text-paper/60 ${MONO}`}>Your points go into your team's average, so the team with the most fans doesn't win by default.</p>
      <p className="bm-giant" aria-label="Every call counts for your team">
        <RevealLines lines={[
          <span key="a">Every call</span>,
          <span key="b">counts for</span>,
          <span key="c" className="bm-line-indent">your <span className="bm-accent">team</span></span>,
        ]} />
      </p>
      <ul className="bm-tickers" aria-label="More points from the breaks">
        {TICKERS_BOTTOM.map((ticker, index) => <TickerItem key={ticker.title} ticker={ticker} index={index} />)}
      </ul>
      <Phone label="The fan leaderboard on a phone" className="bm-phone-c"><LeaderboardScreen /></Phone>
      <Phone label="Game Chronicle on a phone: goals and penalties to sort, times hidden" className="bm-phone-d"><ChronicleScreen /></Phone>
    </div>
  </section>;
}
