import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { Link } from "react-router";
import { prefersReducedMotion, useInView } from "../lib/motion";
import "./Motion.css";

// Motion kit for the welcome page, after the editorial sport reference: smooth scroll, masked
// line reveals, scrambled labels, counters, scroll-lit words, filling type and spinning crosses.
// Every piece renders its final state when the visitor prefers reduced motion. Hooks: lib/motion.ts.

/** Block that rises into place once it scrolls into view. */
export function Reveal({ children, className = "", delay = 0 }: { children: ReactNode; className?: string; delay?: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref);
  return (
    <div ref={ref} data-in={inView || undefined} style={{ "--delay": `${delay}ms` } as CSSProperties} className={`motion-reveal ${className}`}>
      {children}
    </div>
  );
}

/** Lines that slide up out of their own masks, one after another. */
export function RevealLines({ lines, className = "", ready = true }: { lines: ReactNode[]; className?: string; ready?: boolean }) {
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref);
  return (
    <span ref={ref} data-in={(inView && ready) || undefined} className={`motion-lines block ${className}`}>
      {lines.map((line, index) => (
        <span key={index} className="motion-line">
          <span style={{ "--i": index } as CSSProperties}>{line}</span>
        </span>
      ))}
    </span>
  );
}

const GLYPHS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789#+/";

/** Uppercase label that scrambles and decodes left to right on hover or focus of its parent. */
export function ScrambleText({ text, active }: { text: string; active: boolean }) {
  const [shown, setShown] = useState(text);
  const animate = active && !prefersReducedMotion();
  useEffect(() => {
    if (!animate) return;
    const start = performance.now();
    const duration = 420;
    let frame = requestAnimationFrame(function tick(now) {
      const settled = Math.floor(((now - start) / duration) * text.length);
      setShown(
        [...text]
          .map((char, index) => (char === " " || index < settled ? char : GLYPHS[Math.floor(Math.random() * GLYPHS.length)]))
          .join(""),
      );
      if (settled < text.length) frame = requestAnimationFrame(tick);
      else setShown(text);
    });
    return () => cancelAnimationFrame(frame);
  }, [animate, text]);
  return (
    <>
      <span className="sr-only">{text}</span>
      <span aria-hidden="true" className="tabular-nums">{animate ? shown : text}</span>
    </>
  );
}

/** Square action from the reference: a label box that decodes on hover and an arrow box whose arrow swaps. */
export function SquareAction({ label, to, onClick, ghost = false }: { label: string; to?: string; onClick?: () => void; ghost?: boolean }) {
  const [hover, setHover] = useState(false);
  const box = ghost
    ? "border border-paper/40 text-paper group-hover:border-volt group-hover:text-volt"
    : "bg-volt text-ink group-hover:bg-paper";
  const inner = (
    <>
      <span className={`flex h-12 items-center px-4 font-mono text-[11px] tracking-[0.08em] uppercase transition-colors ${box}`}>
        <ScrambleText text={label} active={hover} />
      </span>
      <span aria-hidden="true" className={`motion-arrow relative flex h-12 w-12 items-center justify-center overflow-hidden transition-colors ${box}`}>
        <span>→</span>
        <span>→</span>
      </span>
    </>
  );
  const props = {
    className: "group flex w-fit items-stretch gap-[3px] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-volt",
    onPointerEnter: () => setHover(true),
    onPointerLeave: () => setHover(false),
    onFocus: () => setHover(true),
    onBlur: () => setHover(false),
  };
  return to
    ? <Link to={to} {...props}>{inner}</Link>
    : <button type="button" onClick={onClick} {...props}>{inner}</button>;
}

/** Number that counts up from zero once it is in view. */
export function CountUp({ value, className = "" }: { value: number; className?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref);
  const [current, setCurrent] = useState(0);
  const still = prefersReducedMotion();
  useEffect(() => {
    if (!inView || still) return;
    const start = performance.now();
    const duration = 1400;
    let frame = requestAnimationFrame(function tick(now) {
      const t = Math.min(1, (now - start) / duration);
      setCurrent(Math.round(value * (1 - Math.pow(2, -10 * t))));
      if (t < 1) frame = requestAnimationFrame(tick);
      else setCurrent(value);
    });
    return () => cancelAnimationFrame(frame);
  }, [inView, still, value]);
  return (
    <span ref={ref} className={`tabular-nums ${className}`}>
      <span className="sr-only">{value}</span>
      <span aria-hidden="true">{still ? value : current}</span>
    </span>
  );
}

/** Statement whose words light up one by one as it scrolls through the screen. */
export function ScrollWords({ text, className = "" }: { text: string; className?: string }) {
  const ref = useRef<HTMLParagraphElement>(null);
  const words = text.split(" ");
  const [lit, setLit] = useState(() => (prefersReducedMotion() ? words.length : 0));
  useEffect(() => {
    if (prefersReducedMotion()) return;
    let frame = 0;
    const update = () => {
      frame = 0;
      const node = ref.current;
      if (!node) return;
      const rect = node.getBoundingClientRect();
      const viewport = window.innerHeight;
      const progress = (viewport * 0.85 - rect.top) / (rect.height + viewport * 0.4);
      setLit(Math.round(Math.min(1, Math.max(0, progress)) * words.length));
    };
    const onScroll = () => {
      frame ||= requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      cancelAnimationFrame(frame);
    };
  }, [words.length]);
  return (
    <p ref={ref} className={className}>
      {words.map((word, index) => (
        <span key={index} className={`transition-colors duration-300 ${index < lit ? "text-paper" : "text-paper/20"}`}>
          {word}{index < words.length - 1 ? " " : ""}
        </span>
      ))}
    </p>
  );
}

/** Oversized type that fills from left to right over a faint copy of itself once in view. */
export function FillText({ children, className = "", fill = "text-paper" }: { children: ReactNode; className?: string; fill?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, "0px 0px -20% 0px");
  return (
    <span ref={ref} data-in={inView || undefined} className={`motion-fill relative block ${className}`}>
      <span className="block text-paper/12">{children}</span>
      <span aria-hidden="true" className={`motion-fill-top absolute inset-0 block ${fill}`}>{children}</span>
    </span>
  );
}

/** "+" where two rules meet; turns slowly, alternating direction. */
export function Cross({ className, reverse = false }: { className: string; reverse?: boolean }) {
  return (
    <span aria-hidden="true" className={`pointer-events-none absolute z-10 h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 ${className}`}>
      <span className={`motion-cross absolute inset-0 ${reverse ? "is-reverse" : ""}`}>
        <span className="absolute top-1/2 left-0 h-[1.5px] w-full -translate-y-1/2 bg-volt" />
        <span className="absolute top-0 left-1/2 h-full w-[1.5px] -translate-x-1/2 bg-volt" />
      </span>
    </span>
  );
}
