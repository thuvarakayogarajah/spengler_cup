import { useEffect, useRef, type ReactNode } from "react";
import { Link } from "react-router";
import StampArt from "./StampArt";
import type { Stamp, Tone } from "../lib/passStamps";
import "./WelcomeModal.css";
import "./ThanksWindow.css";

/**
 * What the window says. key: one per occasion, the window opens when it changes. stamp: shown top
 * right, pressed on when collected (just unlocked) or greyed out as the next one to chase.
 */
export type ThanksContent = {
  key: string | number;
  lines: [string, string];
  headline: string;
  text: ReactNode;
  stamp?: { stamp: Stamp; tone: Tone; collected: boolean };
  /** Own artwork top right in place of a stamp (the check-in's streak ring); pressed on like a fresh stamp. */
  badge?: ReactNode;
  caption: ReactNode;
  /** Shown between the text and the button (the check-in's streak dots). */
  extra?: ReactNode;
  /** burst: thrown up from behind the card (a won game). rain: falls gently from the top (a check-in). */
  confetti: false | "burst" | "rain";
  passTo: string;
  passLabel: string;
  continueLabel: string;
  /** The next game, offered as the main action; "continue" then becomes the quieter choice. */
  next?: { label: string; to: string };
  /** Shown to guests: their points do not count until they sign up. */
  guest?: ReactNode;
  note?: string;
};

const CUP_MASCOT = "/images/mascots/cup_mascot5.png";

// Confetti for a win: one burst from behind the card that falls under gravity. Drawn on a canvas,
// so a hundred pieces cost one layer. Returns a function that stops it.
function confetti(canvas: HTMLCanvasElement, mode: "burst" | "rain") {
  const context = canvas.getContext("2d");
  if (!context) return () => undefined;
  const ratio = window.devicePixelRatio || 1;
  const width = canvas.clientWidth, height = canvas.clientHeight;
  canvas.width = width * ratio; canvas.height = height * ratio;
  context.scale(ratio, ratio);
  const accent = getComputedStyle(canvas).getPropertyValue("--color-volt").trim() || "#facb0e";
  const colors = [accent, accent, "#ecebe6", "#ffffff", "#ffdb4d"];
  const rain = mode === "rain";
  const pieces = Array.from({ length: rain ? 90 : 150 }, (_, index) => {
    const angle = -Math.PI / 2 + (Math.random() - 0.5) * Math.PI * 1.15;
    const speed = 7 + Math.random() * 12;
    return {
      x: rain ? Math.random() * width : width / 2 + (Math.random() - 0.5) * 120,
      y: rain ? -20 - Math.random() * height * 0.6 : height * 0.42,
      vx: rain ? (Math.random() - 0.5) * 1.6 : Math.cos(angle) * speed,
      vy: rain ? 2.5 + Math.random() * 3 : Math.sin(angle) * speed,
      w: 6 + Math.random() * 6, h: 9 + Math.random() * 8, spin: Math.random() * Math.PI, turn: (Math.random() - 0.5) * 0.4,
      color: colors[index % colors.length], round: index % (rain ? 2 : 6) === 0,
    };
  });
  const gravity = rain ? 0.03 : 0.32;
  const LIFE = rain ? 4200 : 3200;
  let frame = 0;
  const start = performance.now();
  let last = start;
  const draw = (now: number) => {
    const step = Math.min((now - last) / 16.7, 3);
    last = now;
    const age = now - start;
    context.clearRect(0, 0, width, height);
    context.globalAlpha = Math.min(1, (LIFE - age) / 900);
    for (const piece of pieces) {
      piece.vx *= 0.985 ** step; piece.vy = piece.vy * 0.985 ** step + gravity * step;
      piece.x += piece.vx * step; piece.y += piece.vy * step; piece.spin += piece.turn * step;
      context.save();
      context.translate(piece.x, piece.y);
      context.rotate(piece.spin);
      context.scale(1, Math.cos(piece.spin * 1.7));
      context.fillStyle = piece.color;
      if (piece.round) { context.beginPath(); context.arc(0, 0, piece.w / 2, 0, Math.PI * 2); context.fill(); }
      else context.fillRect(-piece.w / 2, -piece.h / 2, piece.w, piece.h);
      context.restore();
    }
    if (age < LIFE) frame = requestAnimationFrame(draw);
    else context.clearRect(0, 0, width, height);
  };
  frame = requestAnimationFrame(draw);
  return () => { cancelAnimationFrame(frame); context.clearRect(0, 0, width, height); };
}

// The stamp lands 770ms after the window opens (WelcomeModal.css: wm-pop); the confetti fires on that frame.
const IMPACT_MS = 770;

/**
 * Celebration window after a game or a daily check-in, in the look of the welcome window after
 * registration (.wm in WelcomeModal.css): rink lines, a stamp top right, a three-line title, and
 * confetti for a win. The dialog fills the screen and stays untransformed, so the confetti canvas
 * can cover everything.
 */
export default function ThanksWindow({ content, teamId = "cup" }: { content: ThanksContent | null; teamId?: string }) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const key = content?.key ?? null;
  const celebrate = content?.confetti || false;

  useEffect(() => {
    const dialog = dialogRef.current;
    const canvas = canvasRef.current;
    if (key === null || !dialog) return;
    if (!dialog.open) dialog.showModal();
    if (!celebrate || !canvas || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let stop = () => undefined as void;
    const timer = window.setTimeout(() => { stop = confetti(canvas, celebrate); }, IMPACT_MS);
    return () => { window.clearTimeout(timer); stop(); };
  }, [key, celebrate]);

  return <dialog ref={dialogRef} className="tw" aria-labelledby="tw-title" aria-describedby="tw-text" onClick={(event) => { if (event.target === event.currentTarget) event.currentTarget.close(); }}>
    {content && <section key={content.key} className="wm tw-card">
      <svg className="wm-lines" viewBox="0 0 340 520" preserveAspectRatio="none" aria-hidden="true">
        <path pathLength="1" d="M0 26H340" />
        <path pathLength="1" d="M214 0V168H340" />
        <path pathLength="1" d="M214 112a56 56 0 0 0 -56 56" />
        <path pathLength="1" d="M0 420H340" />
        <path pathLength="1" d="M96 420V520" />
      </svg>

      {/* Top right: own artwork or the stamp, pressed on when it was just unlocked; without either, Hitsch. */}
      <figure className="wm-badge" data-quiet={!(content.badge || content.stamp?.collected) || undefined}>
        {content.badge ?? (content.stamp ? <StampArt stamp={content.stamp.stamp} tone={content.stamp.tone} collected={content.stamp.collected} />
          : <img src={`/images/mascots/${teamId}_mascot5.png`} alt="" onError={(event) => { const img = event.currentTarget; if (!img.src.endsWith(CUP_MASCOT)) img.src = CUP_MASCOT; }} />)}
        <figcaption>{content.caption}</figcaption>
      </figure>

      <h2 id="tw-title" className="wm-title">
        <span>{content.lines[0]}</span>
        <span>{content.lines[1]}</span>
        <span className="wm-name">{content.headline}</span>
      </h2>
      <p id="tw-text" className="wm-text">{content.text}</p>
      {content.extra}

      {content.guest && <p className="tw-guest">{content.guest}</p>}
      {content.next
        ? <>
          <Link to={content.next.to} className="wm-button tw-next" onClick={() => dialogRef.current?.close()}>Next: {content.next.label} <span aria-hidden="true">→</span></Link>
          <div className="tw-more">
            <button type="button" className="tw-stay" onClick={() => dialogRef.current?.close()}>{content.continueLabel}</button>
            <Link to={content.passTo} className="wm-pass" onClick={() => dialogRef.current?.close()}>{content.passLabel} <span aria-hidden="true">→</span></Link>
          </div>
        </>
        : <>
          <button type="button" className="wm-button" onClick={() => dialogRef.current?.close()}>{content.continueLabel}</button>
          <Link to={content.passTo} className="wm-pass" onClick={() => dialogRef.current?.close()}>{content.passLabel} <span aria-hidden="true">→</span></Link>
        </>}
      {content.note && <p className="tw-note">{content.note}</p>}
    </section>}
    <canvas ref={canvasRef} className="tw-confetti" aria-hidden="true" />
  </dialog>;
}
