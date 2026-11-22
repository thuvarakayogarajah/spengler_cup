import type { ReactNode } from "react";
import { useNavigate } from "react-router";
import type { ChallengeId } from "../../../lib/challengeCatalog";
import { challengeTitle, type Step } from "./gameSteps";
import "../../../components/InfoQuest.css";
import "./ChallengeKit.css";

// The game frame shared by every challenge: a full-screen flow without the main navigation.
// Top row (close, game name, points), a progress bar with one segment per question, one centred
// column, and a foot that holds Hitsch's feedback and the one primary button.

const CUP_MASCOT = "/images/mascots/cup_mascot3.png";

function Mascot({ teamId, pose, alt, className }: { teamId: string; pose: number; alt: string; className: string }) {
  return <img
    src={`/images/mascots/${teamId}_mascot${pose}.png`}
    onError={(event) => { const img = event.currentTarget; if (!img.src.endsWith(CUP_MASCOT)) img.src = CUP_MASCOT; }}
    alt={alt}
    className={className}
  />;
}

/** Reopens Hitsch's intro; it shows by itself on the first visit. */
export function HowToPlayButton({ game, onClick }: { game: string; onClick: () => void }) {
  return <button type="button" onClick={onClick} className="gf-icon" aria-label={`How to play ${game}`} title="How to play">
    <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="M12 11v6m0-10v.1" /></svg>
  </button>;
}

export const CloseIcon = () => <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg>;
export const ArrowIcon = () => <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12h14m-6-6 6 6-6 6" /></svg>;

const STEP_TEXT: Record<Step, string> = { right: "right", wrong: "wrong", current: "now", todo: "to come", done: "answered" };

function Progress({ steps }: { steps: Step[] }) {
  const now = Math.max(1, steps.findIndex((step) => step === "current") + 1 || steps.filter((step) => step !== "todo").length);
  return <div className="gf-steps" role="progressbar" aria-label="Progress" aria-valuemin={1} aria-valuemax={steps.length} aria-valuenow={now}
    aria-valuetext={steps.map((step, index) => `${index + 1}: ${STEP_TEXT[step]}`).join(", ")}>
    {steps.map((step, index) => <span key={index} data-step={step} />)}
  </div>;
}

/** The full-screen frame of every challenge. */
export function GameFrame({ game, points, steps, onHelp, children }: {
  game: ChallengeId;
  /** Points of this sitting, top right. */
  points?: number | null;
  steps?: Step[] | null;
  /** Shows the "How to play" button next to the points. */
  onHelp?: () => void;
  children: ReactNode;
}) {
  const navigate = useNavigate();
  const title = challengeTitle(game);
  return <div className="gf">
    <header className="gf-top">
      <button type="button" className="gf-icon gf-close" onClick={() => navigate("/challenges")} aria-label={`Close ${title}, back to all challenges`}><CloseIcon /></button>
      <h1 className="gf-title">{title}</h1>
      <div className="gf-top-end">
        {points != null && <span className="gf-points">{points} pts</span>}
        {onHelp && <HowToPlayButton game={title} onClick={onHelp} />}
      </div>
    </header>
    {steps && steps.length > 0 && <Progress steps={steps} />}
    <div className="gf-body">{children}</div>
  </div>;
}

/** The bottom of the column: Hitsch's feedback and the primary button. Sticks to the bottom on phones. */
export function GameFoot({ children }: { children: ReactNode }) {
  return <div className="gf-foot">{children}</div>;
}

/** Hitsch's one-line feedback: "Right. +10" and one sentence. */
export function HitschSays({ tone, title, children }: { tone?: "right" | "wrong"; title: ReactNode; children?: ReactNode }) {
  return <div className="gf-say" data-tone={tone} aria-live="polite">
    <img src="/images/mascots/chatbot.png" alt="" width={36} height={36} />
    <div className="min-w-0">
      <p className="gf-say-title">{title}</p>
      {children && <p className="gf-say-text">{children}</p>}
    </div>
  </div>;
}

/** The volt button of the screen. */
export function PrimaryButton({ children, onClick, disabled, arrow = true }: { children: ReactNode; onClick: () => void; disabled?: boolean; arrow?: boolean }) {
  return <button type="button" className="rd-btn gf-primary" onClick={onClick} disabled={disabled}>{children}{arrow && <ArrowIcon />}</button>;
}

/** Status line and "Log out" / "End preview" under the game. */
export function GameStatus({ text, registered, onEnd }: { text: string; registered: boolean; onEnd: () => void }) {
  return <div className="gf-status">
    <p role="status">{text}</p>
    <button type="button" onClick={onEnd}>{registered ? "Log out" : "End preview"}</button>
  </div>;
}

export function GameError({ children }: { children: ReactNode }) {
  return <p role="alert" className="gf-error">{children}</p>;
}

/** Before a visitor has chosen: sign up, log in or just watch. */
export function JoinGate({ title, text, busy, onSignUp, onLogIn, onWatch, signUpLabel = "Sign up to play" }: {
  title: string;
  text: ReactNode;
  busy: boolean;
  onSignUp: () => void;
  onLogIn: () => void;
  onWatch: () => void;
  signUpLabel?: string;
}) {
  return <>
    <div className="gf-lead">
      <h2 className="gf-question">{title}</h2>
      <p className="gf-text">{text}</p>
    </div>
    <GameFoot>
      <PrimaryButton onClick={onSignUp} arrow={false}>{signUpLabel}</PrimaryButton>
      <div className="gf-pair">
        <button type="button" onClick={onLogIn} className="rd-btn is-ghost">Log in</button>
        <button type="button" onClick={onWatch} disabled={busy} className="rd-btn is-ghost">{busy ? "Connecting …" : "Just watch"}</button>
      </div>
    </GameFoot>
  </>;
}

/** A watching guest after a look at the question: sign up to answer, or skip to the next one. */
export function GuestPrompt({ title, text, unverified, busy, onVerify, onSignUp, onLogIn, skipLabel, onSkip }: {
  title: string;
  text: ReactNode;
  unverified: boolean;
  busy: boolean;
  onVerify: () => void;
  onSignUp: () => void;
  onLogIn?: () => void;
  skipLabel: string;
  onSkip: () => void;
}) {
  return <GameFoot>
    <HitschSays title={title}>{text}</HitschSays>
    {unverified ? <PrimaryButton onClick={onVerify} arrow={false}>Verify email</PrimaryButton> : <PrimaryButton onClick={onSignUp} arrow={false}>Sign up to play</PrimaryButton>}
    <div className="gf-pair">
      {!unverified && onLogIn && <button type="button" onClick={onLogIn} className="rd-btn is-ghost">Log in</button>}
      <button type="button" disabled={busy} onClick={onSkip} className="rd-btn is-ghost">{skipLabel}</button>
    </div>
  </GameFoot>;
}

/** Nothing to play: the reason and a way to try again. */
export function EmptyState({ title, text, action }: { title: string; text: ReactNode; action?: ReactNode }) {
  return <div className="gf-lead">
    <h2 className="gf-question">{title}</h2>
    <p className="gf-text">{text}</p>
    {action && <div className="mt-6">{action}</div>}
  </div>;
}

export type IntroStep = { title: string; text: string };

/** Hitsch introduces a challenge before the first round. */
export function ChallengeIntro({ teamId, pose, poseAlt, lead, steps, note, onStart }: {
  teamId: string;
  pose: number;
  poseAlt: string;
  lead: string;
  steps: IntroStep[];
  note?: string;
  onStart: () => void;
}) {
  return <>
    <div className="gf-intro">
      <div className="gf-intro-head">
        <Mascot teamId={teamId} pose={pose} alt={poseAlt} className="gf-intro-mascot" />
        <div className="min-w-0">
          <p className="gf-intro-hello">Hoi! I'm Hitsch.</p>
          <p className="gf-intro-lead">{lead}</p>
        </div>
      </div>
      <ol className="gf-intro-steps">
        {steps.map((step, index) => <li key={step.title}>
          <span className="gf-intro-number" aria-hidden="true">{index + 1}</span>
          <span><strong>{step.title}</strong>{step.text}</span>
        </li>)}
      </ol>
      {note && <p className="gf-intro-note">{note}</p>}
    </div>
    <GameFoot><PrimaryButton onClick={onStart}>Let's play</PrimaryButton></GameFoot>
  </>;
}
