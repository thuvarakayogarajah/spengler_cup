import { useEffect, useRef, useState, type CSSProperties } from "react";
import "./TempoCheck.css";
import { formatKmh } from "./tempoFormat";

type Scale = { min: number; max: number; step: number };
type Marker = { value: number; label: string };

const REVEAL_MS = 900;

function prefersReducedMotion(): boolean {
  return window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
}

function percent(value: number, { min, max }: Scale): number {
  return Math.max(0, Math.min(100, ((value - min) / (max - min)) * 100));
}

function easeOutExpo(t: number): number {
  return t >= 1 ? 1 : 1 - Math.pow(2, -10 * t);
}

// Each layer is as wide as the puck's path, so translateX(%) places the puck exactly on the value.
function lane(pct: number): CSSProperties {
  return { transform: `translateX(${pct}%)` };
}

function groove(pct: number): CSSProperties {
  return { transform: `scaleX(${pct / 100})` };
}

/** Counts from the guess to the real speed in step with the sliding puck; remounted per reveal. */
function CountTo({ from, to, step }: { from: number; to: number; step: number }) {
  const [still] = useState(prefersReducedMotion);
  const [current, setCurrent] = useState(still ? to : from);
  useEffect(() => {
    if (still) return;
    const start = performance.now();
    let frame = requestAnimationFrame(function tick(now) {
      const t = Math.min(1, (now - start) / REVEAL_MS);
      setCurrent(from + (to - from) * easeOutExpo(t));
      if (t < 1) frame = requestAnimationFrame(tick);
    });
    return () => cancelAnimationFrame(frame);
  }, [still, from, to]);
  return <>{formatKmh(current, step)}</>;
}

/** Speed slider: the fan slides a puck across the ice; after the reveal the real puck glides to its value. */
export default function PuckTrack({ scale, guess, onChange, disabled, locked, actual, markers = [] }: {
  scale: Scale;
  guess: number;
  onChange?: (value: number) => void;
  disabled?: boolean;
  locked?: boolean;
  actual?: number;
  markers?: Marker[];
}) {
  const revealed = actual != null;
  const realPuck = useRef<HTMLDivElement>(null);
  const realTrail = useRef<HTMLSpanElement>(null);
  const grooveBar = useRef<HTMLDivElement>(null);
  const guessPct = percent(guess, scale);
  const actualPct = revealed ? percent(actual, scale) : guessPct;
  // 0 at the slowest value, 1 at the fastest: the faster the guess, the longer the streaks and spray.
  const speed = guessPct / 100;

  // Reveal: the real puck is shot from the start of the ice and brakes on the real speed.
  useEffect(() => {
    if (!revealed || prefersReducedMotion()) return;
    const timing = { duration: REVEAL_MS, easing: "cubic-bezier(.16, 1, .3, 1)" };
    realPuck.current?.animate([lane(0), lane(actualPct)] as Keyframe[], timing);
    grooveBar.current?.animate([groove(0), groove(actualPct)] as Keyframe[], timing);
    realTrail.current?.animate([{ opacity: 1, transform: "scaleX(1.6)" }, { opacity: 0, transform: "scaleX(.2)" }], timing);
  }, [revealed, actualPct]);

  const ticks = [];
  for (let value = scale.min; value <= scale.max; value += 10) ticks.push(value);

  return (
    <div className="tc-play" data-revealed={revealed || undefined} data-locked={locked || undefined}>
      <p className="tc-readout" aria-live={revealed ? "polite" : undefined}>
        <span className="tc-readout-value">{revealed ? <CountTo from={scale.min} to={actual} step={scale.step} /> : formatKmh(guess, scale.step)}</span>
        <span className="tc-readout-unit">km/h</span>
      </p>
      <p className="tc-readout-label">{revealed ? "Real speed" : locked ? "The puck unlocks when the clip ends" : "Your guess"}</p>

      <div className="tc-rink">
        <div className="tc-flags" aria-hidden="true">
          {markers.map((marker) => <span key={marker.label} className="tc-flag" style={{ left: `${percent(marker.value, scale)}%` }}>
            <span className="tc-flag-label" style={{ transform: `translateX(-${percent(marker.value, scale)}%)` }}>{marker.label}</span>
          </span>)}
        </div>

        <div className="tc-ice">
          <div className="tc-layer">
            {ticks.map((value) => <span key={value} className={(value - scale.min) % 20 === 0 ? "tc-tick tc-tick-major" : "tc-tick"} style={{ left: `${percent(value, scale)}%` }} />)}
            <div ref={grooveBar} className="tc-groove" style={{ ...groove(actualPct), opacity: revealed ? 0.8 : 0.3 + 0.7 * speed }} />
          </div>
          {revealed && guess !== actual && <div className="tc-layer">
            <span className="tc-gap" style={{ left: `${Math.min(guessPct, actualPct)}%`, width: `${Math.abs(actualPct - guessPct)}%` }} />
          </div>}
          <div className="tc-layer" style={lane(guessPct)}>
            <span className={revealed ? "tc-puck tc-puck-ghost" : "tc-puck"}>
              <span className="tc-trail" style={{ transform: `scaleX(${0.15 + 0.85 * speed})`, opacity: 0.1 + 0.9 * speed }} />
              <span className="tc-glow" style={{ opacity: 0.9 * speed }} />
              <span className="tc-spray" style={{ transform: `scale(${0.5 + 0.7 * speed}, ${0.7 + 0.5 * speed})`, opacity: 0.4 + 0.6 * speed }} />
            </span>
          </div>
          {revealed && <div ref={realPuck} className="tc-layer" style={lane(actualPct)}>
            <span className="tc-puck tc-puck-real">
              <span ref={realTrail} className="tc-trail" />
              <span className="tc-impact" />
            </span>
          </div>}
          {!revealed && <input
            type="range"
            min={scale.min}
            max={scale.max}
            step={scale.step}
            value={guess}
            disabled={disabled || locked}
            onChange={(event) => onChange?.(Number(event.target.value))}
            aria-label="Your guess in km/h"
            aria-valuetext={`${formatKmh(guess, scale.step)} km/h`}
            className="tc-input"
          />}
        </div>

        <div className="tc-scale" aria-hidden="true">
          {ticks.filter((value) => (value - scale.min) % 20 === 0).map((value) => <span key={value} style={{ left: `${percent(value, scale)}%` }}>{value}</span>)}
        </div>
      </div>
    </div>
  );
}
