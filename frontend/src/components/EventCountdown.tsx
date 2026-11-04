import { useEffect, useState } from "react";

// The opening game is scheduled in Davos (CET), independent of the visitor's timezone.
export const OPENING_GAME = { start: new Date("2026-12-26T15:10:00+01:00"), label: "SCL Tigers – Adler Mannheim · 15:10" };
const UNITS = [
  { label: "Days", ms: 86_400_000, wrap: Infinity },
  { label: "Hours", ms: 3_600_000, wrap: 24 },
  { label: "Minutes", ms: 60_000, wrap: 60 },
  { label: "Seconds", ms: 1000, wrap: 60 },
];

export default function EventCountdown() {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);
  const left = Math.max(0, OPENING_GAME.start.getTime() - now);
  const parts = UNITS.map(({ label, ms, wrap }) => ({ label, value: String(Math.floor(left / ms) % wrap).padStart(2, "0") }));
  return <div className="event-countdown" title="Countdown to the opening game · 26 December 2026, 15:10 CET">
    <span className="event-countdown-intro" aria-hidden="true">{left === 0 ? "The puck has dropped" : "Puck drop in"}</span>
    <span className="sr-only">{left === 0 ? "The puck has dropped." : `${parts.map((part) => `${Number(part.value)} ${part.label}`).join(", ")} until the opening game.`}</span>
    <span className="event-countdown-values" aria-hidden="true">
      {parts.map((part) => <span key={part.label} className="event-countdown-unit">
        <span className="event-countdown-number">{[...part.value].map((digit, place) => <span key={place} className="event-countdown-digit"><span key={digit} className="motion-tick">{digit}</span></span>)}</span>
        <span className="event-countdown-label">{part.label[0]}</span>
      </span>)}
    </span>
  </div>;
}
