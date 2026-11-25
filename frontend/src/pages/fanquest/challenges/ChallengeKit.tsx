import { useEffect, useState, type ReactNode } from "react";
import type { TeamStanding } from "../../../lib/fanApi";
import { CHALLENGES, type ChallengeId } from "../../../lib/challengeCatalog";
import { isTeamId, TEAM_THEMES } from "../../../lib/fanProfile";
import "../../../components/InfoQuest.css";
import "./ChallengeKit.css";
import "./PlayerCardKit.css";
import { cardStyle, teamLook } from "./playerCardLook";

// Pieces shared by the connected challenges (K1 Goal or Not, K2 Tempo Check, L2, L3).
// The side panels use the player-card frame (PlayerCardKit.css) in the fan's team colours.

function fanCard(teamId: string | undefined) {
  return cardStyle(teamLook(teamId && isTeamId(teamId) ? TEAM_THEMES[teamId].name : undefined));
}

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

export function PlayingFor({ teamId, team, game }: { teamId: string; team: string; game: ChallengeId }) {
  const challenge = CHALLENGES.find((item) => item.id === game)!;
  const duration = /\b(sec|min)\b/.test(challenge.duration) ? challenge.duration : null;
  return <div className="ck-playing-for fan-glass flex items-center gap-2 rounded-md border border-white/15 bg-[var(--surface)] px-3 py-2">
    <img src={`/images/logos/${teamId}_logo.png`} alt="" className="h-9 w-9 shrink-0 object-contain" />
    <div className="min-w-0"><p className="text-xs text-paper/75">Playing for</p><p className="text-sm font-bold">{team}</p><p className="ck-break-type">{challenge.unlock === "pre_game" ? "Before the Game" : challenge.unlock === "short_break" ? "Short Break" : "Intermission"}{duration && ` · ${duration}`}</p></div>
  </div>;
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

export type Tier = { label: string; points: number };

/** "How points work" before an answer; afterwards the reached tier lights up next to Hitsch. */
export function ScoringPanel({ tiers, intro, result, teamId, team, children }: {
  tiers: Tier[];
  intro: string;
  result?: { points: number; rating: string; pose: number };
  teamId: string;
  team: string;
  children?: ReactNode;
}) {
  return <section aria-labelledby="ck-scoring" className="pk-frame ck-panel p-5" style={fanCard(teamId)}>
    {result ? <div className="flex items-end justify-between gap-3">
      <div>
        <h3 id="ck-scoring" className="display text-3xl">{result.rating}</h3>
        <p className="mt-1 font-bold text-sm text-[var(--accent-soft)]">{result.points ? `+${result.points} points for ${team}` : "No points this time"}</p>
      </div>
      <Mascot teamId={teamId} pose={result.pose} alt="" className="ck-mascot -mb-5 h-28 w-auto shrink-0 object-contain" />
    </div> : <>
      <h3 id="ck-scoring" className="text-lg font-extrabold">How points work</h3>
      <p className="mt-1 text-sm text-paper/70">{intro}</p>
    </>}
    <ol className="ck-tiers">
      {tiers.map((tier) => <li key={tier.label} className="ck-tier pk-box" data-hit={result?.points === tier.points || undefined}>
        <span>{tier.label}</span><span className="ck-tier-points">{tier.points} pts</span>
      </li>)}
    </ol>
    {children}
  </section>;
}

export function FanDuelPanel({ standings, teamId }: { standings: TeamStanding[]; teamId?: string }) {
  return <section aria-labelledby="ck-standings" className="pk-frame ck-panel p-5" style={fanCard(teamId)}>
    <h3 id="ck-standings" className="text-lg font-extrabold">Fan Duel</h3>
    <p className="mt-1 text-sm text-paper/70">Average points per fan and team.</p>
    {standings.length ? <ol className="mt-4 space-y-1.5">{standings.map((row, index) => <li key={row.team} className="pk-box flex items-center justify-between gap-3 px-3 py-2 text-sm">
      <span className="flex min-w-0 items-center gap-2 font-bold">
        <span className="font-mono text-[var(--card-accent)]">{index + 1}</span>
        {teamLook(row.team).logo && <img src={teamLook(row.team).logo!} alt="" className="h-6 w-6 shrink-0 rounded bg-white p-0.5 object-contain" />}
        <span className="[overflow-wrap:anywhere]">{row.team}</span>
      </span>
      <span className="shrink-0 text-right font-mono text-xs leading-tight text-paper/75">{Number(row.avg_points).toFixed(1)} pts<br />{row.participants} fans</span>
    </li>)}</ol> : <p className="mt-4 text-sm text-paper/75">No answers yet. Yours could be the first.</p>}
  </section>;
}
