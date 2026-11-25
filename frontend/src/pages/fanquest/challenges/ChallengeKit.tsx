import { useEffect, useState } from "react";
import { CHALLENGES, type ChallengeId } from "../../../lib/challengeCatalog";
import "../../../components/InfoQuest.css";
import "./ChallengeKit.css";
import "./PlayerCardKit.css";

// Pieces shared by the connected challenges (K1 Goal or Not, K2 Tempo Check, L2, L3).

const CUP_MASCOT = "/images/mascots/cup_mascot3.png";

export function Mascot({ teamId, pose, alt, className }: { teamId: string; pose: number; alt: string; className: string }) {
  return <img
    src={`/images/mascots/${teamId}_mascot${pose}.png`}
    onError={(event) => { const img = event.currentTarget; if (!img.src.endsWith(CUP_MASCOT)) img.src = CUP_MASCOT; }}
    alt={alt}
    className={className}
  />;
}

/** Reopens Hitsch's intro; it shows by itself on the first visit. */
export function HowToPlayButton({ game, onClick }: { game: string; onClick: () => void }) {
  return <span className="info-quest ck-info">
    <button type="button" onClick={onClick} className="info-quest-trigger" aria-label={`How to play ${game}`} title="How to play">
      <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="M12 11v6m0-10v.1" /></svg>
    </button>
  </span>;
}

/** Identical title typography on the rules and playing views of every challenge. */
export function ChallengeTitle({ game }: { game: ChallengeId }) {
  return <h1 className="ck-game-title display quest-page-title">{CHALLENGES.find((item) => item.id === game)!.title}</h1>;
}

export type IntroStep = { title: string; text: string };

const GREETING = "Hoi! I'm Hitsch.";

function Greeting() {
  const [length, setLength] = useState(() => window.matchMedia("(prefers-reduced-motion: reduce)").matches ? GREETING.length : 0);
  useEffect(() => {
    const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (preference.matches) return;
    let position = 0;
    const timer = window.setInterval(() => {
      position += 1;
      setLength(Math.min(position, GREETING.length));
      if (position >= GREETING.length) window.clearInterval(timer);
    }, 65);
    const finish = () => {
      if (preference.matches) { window.clearInterval(timer); setLength(GREETING.length); }
    };
    preference.addEventListener("change", finish);
    return () => { window.clearInterval(timer); preference.removeEventListener("change", finish); };
  }, []);
  return <p className="gi-hello" aria-label={GREETING} data-typing={length < GREETING.length || undefined}>
    <span className="gi-hello-measure" aria-hidden="true">{GREETING}</span>
    <span className="gi-hello-typed" aria-hidden="true">{GREETING.slice(0, length)}</span>
  </p>;
}

/**
 * Hitsch introduces a challenge before the first round. The same layout for every game: Hitsch with
 * his greeting and the lead, the steps as numbered rows, an optional note and one "Let's play".
 */
export function ChallengeIntro({ teamId, pose, poseAlt, lead, steps, note, onStart }: {
  teamId: string;
  pose: number;
  poseAlt: string;
  lead: string;
  steps: IntroStep[];
  note?: string;
  onStart: () => void;
}) {
  return (
    <div className="gi">
      <div className="gi-head">
        <Mascot teamId={teamId} pose={pose} alt={poseAlt} className="gi-mascot" />
        <div className="gi-head-text">
          <Greeting />
          <p className="gi-lead">{lead}</p>
        </div>
      </div>
      <ol className="gi-steps">
        {steps.map((step, index) => <li key={step.title}>
          <span className="gi-number" aria-hidden="true">{index + 1}</span>
          <span><strong>{step.title}</strong>{step.text}</span>
        </li>)}
      </ol>
      {note && <p className="gi-note">{note}</p>}
      <div className="gi-foot">
        <button type="button" onClick={onStart} className="gi-start">Let's play <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6" /></svg></button>
      </div>
    </div>
  );
}
