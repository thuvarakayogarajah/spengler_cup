import { useEffect, useRef } from "react";
import { Link } from "react-router";
import { TEAM_THEMES, type TeamId } from "../lib/fanProfile";
import { registrationStamp } from "../lib/fanStamps";
import "./WelcomeModal.css";

// Team fan badges with their own artwork (the same ones the fan pass counts for that team).
// Teams without artwork show their logo in a badge ring until a badge is designed.
const TEAM_BADGE: Partial<Record<TeamId, string>> = {
  hcd: "/images/badges/hcd-supporter.png",
  usc: "/images/badges/usc-college-crew.png",
};

/**
 * Shown once after a new fan picks team and nickname: thanks them, welcomes them and shows the
 * team's fan badge as unlocked. Rink-style lines draw in, the badge is pressed on like a stamp in the
 * pass (and the pass presses it in again on the first visit), the text rises line by line; with reduced motion everything simply fades in.
 */
export default function WelcomeModal({ nickname, team, onContinue }: { nickname: string; team: TeamId; onContinue: () => void }) {
  const button = useRef<HTMLButtonElement>(null);
  const teamName = TEAM_THEMES[team].name;
  const short = team.toUpperCase();
  const badge = TEAM_BADGE[team];

  // The window is the only thing to do now: focus its button, Escape continues too.
  useEffect(() => {
    button.current?.focus();
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") onContinue(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onContinue]);

  return <div className="wm-backdrop">
    <section className="wm" role="dialog" aria-modal="true" aria-labelledby="wm-title" aria-describedby="wm-text">
      {/* Thin rink markings that draw themselves in. They stay at the edges (a frame around the
          badge, a line above the button), so they never run through the text. */}
      <svg className="wm-lines" viewBox="0 0 340 520" preserveAspectRatio="none" aria-hidden="true">
        <path pathLength="1" d="M0 26H340" />
        <path pathLength="1" d="M214 0V168H340" />
        <path pathLength="1" d="M214 112a56 56 0 0 0 -56 56" />
        <path pathLength="1" d="M0 420H340" />
        <path pathLength="1" d="M96 420V520" />
      </svg>

      <figure className="wm-badge">
        {badge
          ? <img src={badge} alt="" />
          : <span className="wm-badge-ring"><img src={`/images/logos/${team}_logo.png`} alt="" /></span>}
        <figcaption><b>{short}</b> fan badge<br />unlocked</figcaption>
      </figure>

      <h2 id="wm-title" className="wm-title">
        <span>Thank you</span>
        <span>&amp; welcome,</span>
        <span className="wm-name">{nickname}!</span>
      </h2>
      <p id="wm-text" className="wm-text">
        You play for <b>{teamName}</b>. Every right call in the breaks earns points for your team. Your badge is waiting in your fan pass.
      </p>

      <button ref={button} type="button" className="wm-button" onClick={onContinue}>Let&apos;s go</button>
      {/* Opens the pass on the badge's page, where it is stamped in. */}
      <Link to={`/profile?tab=pass&stamp=${registrationStamp(team)}`} className="wm-pass">See it in my pass <span aria-hidden="true">→</span></Link>
    </section>
  </div>;
}
