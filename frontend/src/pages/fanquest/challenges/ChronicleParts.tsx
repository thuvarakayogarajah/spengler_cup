import { useLayoutEffect, useRef, useState, type PointerEvent as ReactPointerEvent, type ReactNode, type RefObject } from "react";
import { CardPeek } from "./ChroniclePlayers";
import { PlayerRowCard, type CardStat } from "./PlayerCardKit";
import { teamLook } from "./playerCardLook";
import { prefersReducedMotion } from "../../../lib/motion";

// Pieces of the L3 Game Chronicle: event cards, the sortable timeline,
// the step-by-step reveal and the game timeline with the score over time.

export type Card = {
  card_id: string;
  event: "goal" | "penalty";
  team: string;
  jersey_number: number | null;
  player: string | null;
  // Experts only: score right after the event, home:away.
  score?: string;
};
export type Moment = {
  card_id: string;
  period: number;
  game_clock_s: number;
  clock: string;
  minute: number;
  penalty_reason?: string;
  // Team strength as the events give it, e.g. "5v4".
  strength?: string;
  // Goals only: expected goals and where the shot came from (metres, centre ice = 0,0).
  xg?: number | null;
  shot?: { x: number; y: number } | null;
};

const PERIOD_S = 1200;
// Overtime at the Spengler Cup is shorter than a period.
const OVERTIME_S = 300;

function periodLength(period: number): number {
  return period > 3 ? OVERTIME_S : PERIOD_S;
}

/** Seconds since the opening faceoff. */
function gameSeconds(moment: Pick<Moment, "period" | "game_clock_s">): number {
  let total = moment.game_clock_s;
  for (let period = 1; period < moment.period; period += 1) total += periodLength(period);
  return total;
}

function periodLabel(period: number): string {
  return period > 3 ? "Overtime" : `Period ${period}`;
}

function shortPeriod(period: number): string {
  return period > 3 ? "OT" : `P${period}`;
}

function eventLabel(card: Card): string {
  return card.event === "goal" ? "Goal" : "Penalty";
}

function playerLabel(card: Card): string {
  return [card.jersey_number != null ? `#${card.jersey_number}` : "", card.player].filter(Boolean).join(" ") || card.team;
}

function move<T>(items: T[], from: number, to: number): T[] {
  const next = items.slice();
  const [item] = next.splice(from, 1);
  next.splice(to, 0, item);
  return next;
}

/** Short buzz on phones that support it; ignored everywhere else. */
function buzz(): void {
  try { navigator.vibrate?.(12); } catch { /* not allowed in this frame */ }
}

/** Cards glide to their new place instead of jumping (FLIP), except the one under the finger. */
function useFlip(container: RefObject<HTMLElement | null>, order: string[], skip: string | null) {
  const boxes = useRef(new Map<string, number>());
  useLayoutEffect(() => {
    const root = container.current;
    if (!root) return;
    const reduce = prefersReducedMotion();
    for (const element of root.querySelectorAll<HTMLElement>("[data-flip]")) {
      const id = element.dataset.flip!;
      const top = element.getBoundingClientRect().top;
      const before = boxes.current.get(id);
      boxes.current.set(id, top);
      if (reduce || before == null || before === top || id === skip) continue;
      element.animate([{ transform: `translateY(${before - top}px)` }, { transform: "none" }], { duration: 240, easing: "cubic-bezier(0.23, 1, 0.32, 1)" });
    }
  }, [container, order, skip]);
}

/** A goal or penalty as a player card. The time box stays "??:??" until the reveal. */
export function EventCard({ card, moment, children }: { card: Card; moment?: Moment; children?: ReactNode }) {
  const stats: CardStat[] = [
    { label: "Event", value: card.event === "goal" ? "GOAL" : "PEN", title: eventLabel(card) },
    ...(card.score ? [{ label: "Score", value: card.score, title: "Score right after this event, home : away" }] : []),
    moment
      ? { label: `${shortPeriod(moment.period)} · ${moment.minute}'`, value: moment.clock, title: `${periodLabel(moment.period)}, ${minuteLabel(moment.minute)}`, highlight: true }
      : { label: "Time", value: "??:??", title: "Hidden until you lock in" },
  ];
  return <PlayerRowCard team={card.team} jersey={card.jersey_number} name={card.player} stats={stats} event={card.event} media={<CardPeek card={card} />}>
    {children}
  </PlayerRowCard>;
}

function minuteLabel(minute: number): string {
  const suffix = minute % 10 === 1 && minute !== 11 ? "st" : minute % 10 === 2 && minute !== 12 ? "nd" : minute % 10 === 3 && minute !== 13 ? "rd" : "th";
  return `${minute}${suffix} min`;
}

/** Strength, and for goals the xG: what the concept lists as extra data for the reveal. */
function details(moment: Moment): string {
  return [
    moment.penalty_reason ?? null,
    moment.strength ? `Strength ${moment.strength}` : null,
    moment.xg != null ? `xG ${moment.xg.toFixed(2)}` : null,
  ].filter(Boolean).join(" · ");
}

/** Small rink with the shot location, the same coordinates as the Goal or Not rink. */
function MiniRink({ shot }: { shot: { x: number; y: number } }) {
  const cx = Math.max(20, Math.min(580, ((shot.x + 30) / 60) * 600));
  const cy = Math.max(20, Math.min(235, ((15 - shot.y) / 30) * 255));
  return <svg viewBox="0 0 600 255" className="gc-minirink" role="img" aria-label="Where the shot came from">
    <rect x="13" y="13" width="574" height="229" rx="52" fill="#F6FCFE" stroke="#739FB7" strokeWidth="8" />
    <path d="M300 15v225M153 20v215M447 20v215" stroke="#9ABBC8" strokeWidth="8" />
    <path d="M33 98h9v60h-9M558 98h9v60h-9" fill="none" stroke="#D55561" strokeWidth="10" />
    <circle cx={cx} cy={cy} r="26" fill="#DA515C" stroke="white" strokeWidth="8" />
  </svg>;
}

function ordinal(position: number): string {
  return ["1st", "2nd", "3rd"][position - 1] ?? `${position}th`;
}

/** Expert view: cards on a game-clock rail. Drag the handle, or tap the arrows. */
export function SortableTimeline({ cards, order, onChange, disabled, locked, upToPeriod }: {
  cards: Card[];
  order: string[];
  onChange: (order: string[]) => void;
  disabled: boolean;
  locked: boolean;
  upToPeriod: number;
}) {
  const listRef = useRef<HTMLOListElement>(null);
  const [dragging, setDragging] = useState<string | null>(null);
  const moved = useRef(false);
  const byId = new Map(cards.map((card) => [card.card_id, card]));
  useFlip(listRef, order, dragging);

  function startDrag(event: ReactPointerEvent<HTMLButtonElement>, cardId: string) {
    if (disabled) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    moved.current = false;
    setDragging(cardId);
  }

  function drag(event: ReactPointerEvent<HTMLButtonElement>) {
    if (!dragging || !listRef.current) return;
    const rows = Array.from(listRef.current.querySelectorAll<HTMLElement>("[data-flip]"));
    // The card goes before the first row whose middle lies below the pointer.
    const target = rows.findIndex((row) => {
      const box = row.getBoundingClientRect();
      return event.clientY < box.top + box.height / 2;
    });
    const from = order.indexOf(dragging);
    let to = target === -1 ? order.length - 1 : target;
    if (to > from) to -= 1;
    if (to !== from) {
      moved.current = true;
      onChange(move(order, from, to));
    }
  }

  function endDrag() {
    if (moved.current) buzz();
    setDragging(null);
  }

  return <div className="gc-timeline" data-locked={locked || undefined}>
    <div className="gc-rail" aria-hidden="true">
      <span className="gc-rail-end">Faceoff · {shortPeriod(1)}</span>
      <span className="gc-rail-line" />
      <span className="gc-rail-end">End of {shortPeriod(upToPeriod)}</span>
    </div>
    <ol ref={listRef} className="gc-slots" aria-label="Your order, first to last">
      {order.map((cardId, index) => {
        const card = byId.get(cardId)!;
        const name = `${eventLabel(card)} ${card.team} ${playerLabel(card)}`;
        return <li key={cardId} data-flip={cardId} className="gc-slot" data-dragging={dragging === cardId || undefined}>
          <span className="gc-slot-label" aria-hidden="true"><span className="gc-slot-puck" />{ordinal(index + 1)}</span>
          <EventCard card={card}>
            <span className="gc-controls">
              <span className="gc-moves">
                <button type="button" disabled={disabled || index === 0} onClick={() => onChange(move(order, index, index - 1))} aria-label={`Move ${name} earlier`}>
                  <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m6 15 6-6 6 6" /></svg>
                  <span className="gc-move-text">Earlier</span>
                </button>
                <button type="button" disabled={disabled || index === order.length - 1} onClick={() => onChange(move(order, index, index + 1))} aria-label={`Move ${name} later`}>
                  <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6" /></svg>
                  <span className="gc-move-text">Later</span>
                </button>
              </span>
              {/* Pointer only; keyboard and screen reader users take the arrows. */}
              <button
                type="button"
                tabIndex={-1}
                aria-hidden="true"
                className="gc-handle"
                disabled={disabled}
                onPointerDown={(event) => startDrag(event, cardId)}
                onPointerMove={drag}
                onPointerUp={endDrag}
                onPointerCancel={endDrag}
              >
                <svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor" aria-hidden="true"><circle cx="9" cy="6" r="1.6" /><circle cx="15" cy="6" r="1.6" /><circle cx="9" cy="12" r="1.6" /><circle cx="15" cy="12" r="1.6" /><circle cx="9" cy="18" r="1.6" /><circle cx="15" cy="18" r="1.6" /></svg>
              </button>
            </span>
          </EventCard>
        </li>;
      })}
    </ol>
    {locked && <span className="gc-lock" aria-hidden="true">
      <svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><rect x="5" y="10" width="14" height="11" rx="2" /><path d="M8 10V7a4 4 0 0 1 8 0v3" /></svg>
    </span>}
  </div>;
}

function gapText(previous: Moment, next: Moment): string {
  const seconds = gameSeconds(next) - gameSeconds(previous);
  const span = seconds < 60 ? `${seconds} sec later` : `${Math.round(seconds / 60)} min later`;
  return next.period !== previous.period ? `${periodLabel(next.period)} · ${span}` : span;
}

function placeText(offset: number): string {
  if (offset === 0) return "Right place";
  const places = Math.abs(offset) === 1 ? "1 place" : `${Math.abs(offset)} places`;
  return offset < 0 ? `You had it ${places} too early` : `You had it ${places} too late`;
}

/** The right order, card by card, with the time gaps between them. */
export function RevealTimeline({ cards, moments, fanOrder, step }: {
  cards: Card[];
  moments: Moment[];
  fanOrder: string[];
  // How many cards are revealed so far.
  step: number;
}) {
  const byId = new Map(cards.map((card) => [card.card_id, card]));
  return <ol className="gc-reveal-list" aria-label="Right order, first to last">
    {moments.map((moment, index) => {
      const card = byId.get(moment.card_id)!;
      const offset = fanOrder.indexOf(moment.card_id) - index;
      const shown = index < step;
      return <li key={moment.card_id} className="gc-reveal-item" data-shown={shown || undefined} aria-hidden={!shown || undefined}>
        {index > 0 && <span className="gc-gap">{gapText(moments[index - 1], moment)}</span>}
        <span className="gc-slot" data-right={offset === 0 || undefined}>
          <span className="gc-slot-label" aria-hidden="true"><span className="gc-slot-puck" />{ordinal(index + 1)}</span>
          <EventCard card={card} moment={moment} />
          <span className="gc-verdict-row">
            <span className="gc-verdict" data-right={offset === 0 || undefined}>
              <span aria-hidden="true">{offset === 0 ? "✓" : offset < 0 ? "↓" : "↑"}</span> {placeText(offset)}
            </span>
            {details(moment) && <span className="gc-details">{details(moment)}</span>}
            {moment.shot && <MiniRink shot={moment.shot} />}
          </span>
        </span>
      </li>;
    })}
  </ol>;
}

/** The game from faceoff to the last finished period: one numbered marker per card and,
 *  for experts, each team's score at the cards. */
export function GameTimeline({ cards, moments, upToPeriod, homeTeam, awayTeam, step }: {
  cards: Card[];
  moments: Moment[];
  upToPeriod: number;
  homeTeam: string;
  awayTeam: string;
  step: number;
}) {
  const byId = new Map(cards.map((card) => [card.card_id, card]));
  const total = gameSeconds({ period: upToPeriod + 1, game_clock_s: 0 });
  const width = 1000;
  const withScore = cards.every((card) => card.score);
  // Two marker rows above the chart, for cards close in time.
  const chartTop = 96;
  const chartHeight = withScore ? 130 : 0;
  const height = chartTop + chartHeight + 44;
  const x = (seconds: number) => 20 + (seconds / total) * (width - 40);

  const periods = Array.from({ length: upToPeriod }, (_, index) => index + 1);
  const scores = moments.map((moment) => {
    const [home, away] = (byId.get(moment.card_id)?.score ?? "0:0").split(":").map(Number);
    return { at: gameSeconds(moment), home, away };
  });
  const maxScore = Math.max(1, ...scores.flatMap((point) => [point.home, point.away]));
  const y = (goals: number) => chartTop + chartHeight - (goals / maxScore) * (chartHeight - 10);
  // Step line from 0 at the faceoff through each card's score; between cards it is unknown,
  // so the line is dashed and only meant as the shape of the game.
  const steps = (side: "home" | "away") => {
    let path = `M ${x(0)} ${y(0)}`;
    let level = 0;
    for (const point of scores) {
      path += ` H ${x(point.at)} V ${y(point[side])}`;
      level = point[side];
    }
    return `${path} H ${x(total)} V ${y(level)}`;
  };
  const homeColor = teamLook(homeTeam).color;
  const awayColor = teamLook(awayTeam).color;

  // Markers close in time alternate between two rows so their numbers stay readable.
  const markers = moments.reduce<{ moment: Moment; index: number; at: number; row: number }[]>((placed, moment, index) => {
    const at = x(gameSeconds(moment));
    const previous = placed.at(-1);
    const row = previous && at - previous.at < 46 ? (previous.row + 1) % 2 : 0;
    return [...placed, { moment, index, at, row }];
  }, []);

  return <figure className="gc-game">
    <figcaption className="text-sm font-bold text-paper/80">{withScore ? "How the game went: the cards and the score" : "Where the cards sit in the game"}</figcaption>
    <div className="gc-game-scroll">
    <svg viewBox={`0 0 ${width} ${height}`} className="mt-2 block w-full" role="img" aria-label={moments.map((moment, index) => `${index + 1}: ${eventLabel(byId.get(moment.card_id)!)} ${periodLabel(moment.period)} ${moment.clock}`).join(", ")}>
      {periods.map((period) => {
        const start = x(gameSeconds({ period, game_clock_s: 0 }));
        const end = x(gameSeconds({ period: period + 1, game_clock_s: 0 }));
        return <g key={period}>
          <rect x={start} y={chartTop - 12} width={end - start - 4} height={chartHeight + 18} rx="6" fill="#ffffff" opacity={period % 2 ? 0.05 : 0.08} />
          <text x={start + 8} y={height - 12} fill="currentColor" opacity=".7" fontSize="26" fontFamily="var(--font-mono)">{shortPeriod(period)}</text>
        </g>;
      })}
      {withScore && <>
        <path d={steps("home")} fill="none" stroke={homeColor} strokeWidth="4" opacity={step >= moments.length ? 1 : 0.25} className="gc-game-line gc-home" />
        <path d={steps("away")} fill="none" stroke={awayColor} strokeWidth="4" strokeDasharray="9 6" opacity={step >= moments.length ? 1 : 0.25} className="gc-game-line gc-away" />
        <text x={x(total) - 4} y={y(scores.at(-1)?.home ?? 0) - 8} textAnchor="end" fill={homeColor} className="gc-home" fontSize="24" fontWeight="700">{homeTeam}</text>
        <text x={x(total) - 4} y={y(scores.at(-1)?.away ?? 0) + 30} textAnchor="end" fill={awayColor} className="gc-away" fontSize="24" fontWeight="700">{awayTeam}</text>
      </>}
      {markers.map(({ moment, index, at, row }) => {
        const card = byId.get(moment.card_id)!;
        const shown = index < step;
        const cy = row ? 24 : 64;
        return <g key={moment.card_id} opacity={shown ? 1 : 0.15} className="gc-game-marker">
          <line x1={at} x2={at} y1={cy + 20} y2={chartTop + chartHeight + 6} stroke="currentColor" strokeOpacity=".35" strokeWidth="1.5" />
          <circle cx={at} cy={cy} r="20" fill={card.event === "goal" ? "#ff3b3b" : "#e8e8e8"} stroke="#0008" strokeWidth="2" />
          <text x={at} y={cy + 8} textAnchor="middle" fontSize="22" fontWeight="800" fill={card.event === "goal" ? "#fff" : "#111"} fontFamily="var(--font-mono)">{index + 1}</text>
        </g>;
      })}
    </svg>
    </div>
    <p className="mt-1 text-xs text-paper/60">{withScore ? "Lines show the score at each card; goals between the cards are not on this chart. " : ""}Red: goal · white: penalty.</p>
  </figure>;
}

/** Counts from 0 up to the points when it appears. */
export function CountUp({ value }: { value: number }) {
  const [shown, setShown] = useState(() => (prefersReducedMotion() || value === 0 ? value : 0));
  useLayoutEffect(() => {
    if (prefersReducedMotion() || value === 0) return;
    let frame = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const progress = Math.min(1, (now - start) / 700);
      setShown(Math.round(value * (1 - (1 - progress) ** 3)));
      if (progress < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [value]);
  return <>{shown}</>;
}
