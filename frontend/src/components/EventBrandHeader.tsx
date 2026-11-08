import type { ReactNode } from "react";
import { Link } from "react-router";
import EventCountdown from "./EventCountdown";
import "./EventBrandHeader.css";

export default function EventBrandHeader({ aside }: { aside?: ReactNode }) {
  return <div className="event-brand-header">
    <Link to="/" className="event-brand-lockup" aria-label="Hitsch Fan Quest · Landing page">
      <img src="/images/background/mountain_white.png" alt="" className="event-brand-mountain" />
      <span className="display event-brand-wordmark">Hitsch.Fan Quest<span>.</span></span>
    </Link>
    {aside ?? <EventCountdown />}
    <img src="/images/background/spengler_cup_white.png" alt="Spengler Cup Davos" className="event-brand-cup" />
  </div>;
}
