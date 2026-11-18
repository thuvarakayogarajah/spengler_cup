import { Link } from "react-router";
import "./BackToStart.css";

/** Navigation only: never changes the existing profile or game session. */
export default function BackToStart() {
  return <Link to="/" className="back-to-start" aria-label="Back to Start" title="Back to Start">
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      <path d="m12 19-7-7 7-7M5 12h14" />
    </svg>
    <span className="back-to-start-label">Start</span>
  </Link>;
}
