import { useEffect, useRef, useState, type ReactNode } from "react";
import { Link, useLocation, useNavigate } from "react-router";
import type { ChallengeId } from "../../../lib/challengeCatalog";
import { useSignedIn } from "../../../lib/useSignedIn";
import { ArrowIcon, CloseIcon } from "./ChallengeKit";
import { CHALLENGE_PATH, challengeTitle } from "./gameSteps";
import "./GameResult.css";

/** What the result screen says. key: one per finished game; the screen opens when it changes. */
export type ResultContent = {
  key: string | number;
  game: ChallengeId;
  points: number;
  headline: string;
  /** Volt line under the headline ("+40 pts and today's stamp"). */
  pointsLine?: string;
  text?: ReactNode;
  /** The stamp ring is pressed (volt) when the game unlocked a stamp. */
  stamped: boolean;
  passTo: string;
  passLabel: string;
  note?: string;
};

// The challenge suggested after each one.
const NEXT: Record<ChallengeId, ChallengeId> = { rules: "goal", goal: "tempo", tempo: "rules", period: "chronicle", chronicle: "duel", duel: "period", predict: "goal" };

const ICONS: Record<ChallengeId, ReactNode> = {
  rules: <path d="M13 2 4 14h7l-1 8 9-12h-7l1-8Z" />,
  goal: <><circle cx="12" cy="12" r="9" /><circle cx="12" cy="12" r="5" /><circle cx="12" cy="12" r="1" /></>,
  tempo: <><path d="M3.5 18a9 9 0 1 1 17 0" /><path d="m12 14 4-5" /></>,
  period: <><path d="M9 6h11M9 12h11M9 18h11" /><path d="m3 6 1.5 1.5L7 5M3 12l1.5 1.5L7 11M3 18l1.5 1.5L7 17" /></>,
  duel: <><circle cx="8" cy="8" r="3" /><circle cx="16" cy="8" r="3" /><path d="M2 20a6 6 0 0 1 12 0M10 20a6 6 0 0 1 12 0" /></>,
  chronicle: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>,
  predict: <path d="m12 3 2.6 5.6 6.1.6-4.6 4.1 1.3 6L12 16.3 6.6 19.3l1.3-6L3.3 9.2l6.1-.6L12 3Z" />,
};

const today = () => new Date().toLocaleDateString("en-GB", { day: "numeric", month: "short" });

/** Guests keep their points by signing up. */
function SaveSheet({ points, onClose }: { points: number; onClose: () => void }) {
  const navigate = useNavigate();
  const location = useLocation();
  const next = encodeURIComponent(location.pathname);
  return <div className="gr-sheet-stage" onClick={(event) => { if (event.target === event.currentTarget) onClose(); }}>
    <section className="gr-sheet" role="dialog" aria-modal="true" aria-labelledby="gr-sheet-title">
      <span className="gr-sheet-grip" aria-hidden="true" />
      <h2 id="gr-sheet-title" className="gr-sheet-title">Keep your {points} pts</h2>
      <p className="gr-sheet-text">Sign up with your email. Then your points count for your team.</p>
      <button type="button" className="rd-btn gf-primary" onClick={() => navigate(`/register?next=${next}`)}>Sign up</button>
      <p className="gr-sheet-login">Already saved before? <button type="button" className="rd-link" onClick={() => navigate(`/register?mode=login&next=${next}`)}>Log in</button></p>
    </section>
  </div>;
}

/**
 * The result after a finished game (Paper 11, d11): a stamp ring, "4 of 5 right", the points, a
 * save line for guests (Paper 12 opens from it) and the next challenge. A full-screen dialog over
 * the game; close goes back to the game.
 */
export default function GameResult({ content, totalPoints }: { content: ResultContent | null; totalPoints?: number }) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const navigate = useNavigate();
  const signedIn = useSignedIn();
  const [saving, setSaving] = useState(false);
  const key = content?.key ?? null;

  useEffect(() => {
    const dialog = dialogRef.current;
    if (key === null || !dialog) return;
    if (!dialog.open) dialog.showModal();
  }, [key]);

  const close = () => { setSaving(false); dialogRef.current?.close(); };
  const next = content ? NEXT[content.game] : null;

  return <dialog ref={dialogRef} className="gr" onClose={() => setSaving(false)} aria-labelledby="gr-title" aria-describedby={content?.text ? "gr-text" : undefined}>
    {content && <div key={content.key} className="gr-frame">
      <header className="gf-top">
        <button type="button" className="gf-icon gf-close" onClick={close} aria-label="Close result"><CloseIcon /></button>
        <p className="gf-title">{challengeTitle(content.game)}</p>
        <span />
      </header>

      <div className="gr-body">
        <div className="gr-stamp" data-stamped={content.stamped || undefined} aria-hidden="true">
          <svg viewBox="0 0 24 24" width="32" height="32" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">{ICONS[content.game]}</svg>
          <span>{today()}</span>
        </div>
        <h2 id="gr-title" className="gr-headline">{content.headline}</h2>
        {content.pointsLine && <p className="gr-points">{content.pointsLine}</p>}
        {content.text && <p id="gr-text" className="gr-text">{content.text}</p>}
        <Link to={content.passTo} className="gr-pass" onClick={close}>{content.passLabel}</Link>
        {content.note && <p className="gr-note">{content.note}</p>}
      </div>

      <div className="gf-foot gr-foot">
        {!signedIn && <p className="gr-save">
          <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" aria-hidden="true"><path d="M5 3h11l3 3v15H5z" /><path d="M8 3v5h7V3M8 21v-7h8v7" /></svg>
          <span>You play as a guest. Save to keep your {totalPoints ?? content.points} pts.</span>
          <button type="button" onClick={() => setSaving(true)}>Save</button>
        </p>}
        {next && <button type="button" className="rd-btn gf-primary" onClick={() => { close(); navigate(CHALLENGE_PATH[next]); }}>Next: {challengeTitle(next)} <ArrowIcon /></button>}
      </div>
      {saving && <SaveSheet points={totalPoints ?? content.points} onClose={() => setSaving(false)} />}
    </div>}
  </dialog>;
}
