import type { ReactNode } from "react";
import type { TeamStanding } from "../../../lib/fanApi";
import "../../../components/InfoQuest.css";
import "./ChallengeKit.css";

// Pieces shared by the connected challenges (K1 Goal or Not, K2 Tempo Check).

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
  return <span className="info-quest ck-info">
    <button type="button" onClick={onClick} className="info-quest-trigger" aria-label={`How to play ${game}`} title="How to play">
      <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="M12 11v6m0-10v.1" /></svg>
    </button>
  </span>;
}

export function PlayingFor({ teamId, team }: { teamId: string; team: string }) {
  return <div className="fan-glass flex items-center gap-2 rounded-md border border-white/15 bg-[var(--surface)] px-3 py-2">
    <img src={`/images/logos/${teamId}_logo.png`} alt="" className="h-9 w-9 shrink-0 object-contain" />
    <div className="min-w-0"><p className="text-xs text-paper/75">Playing for</p><p className="text-sm font-bold">{team}</p></div>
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
  note: string;
  onStart: () => void;
}) {
  return (
    <div className="ck-intro">
      <Mascot teamId={teamId} pose={pose} alt={poseAlt} className="ck-intro-mascot" />
      <div className="ck-bubble">
        <h3 className="display text-2xl sm:text-3xl">Hoi! I'm Hitsch.</h3>
        <p className="mt-3 text-base leading-relaxed text-paper/85">{lead}</p>
        <ol className="ck-steps">
          {steps.map((step, index) => <li key={step.title}>
            <span className="ck-step-number" aria-hidden="true">{index + 1}</span>
            <span><strong className="block text-paper">{step.title}</strong>{step.text}</span>
          </li>)}
        </ol>
        <p className="mt-4 text-sm text-paper/70">{note}</p>
        <button type="button" onClick={onStart} className="mt-6 min-h-12 rounded-md bg-[var(--accent)] px-6 font-extrabold text-ink hover:bg-[var(--accent-hover)]">Let's play</button>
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
  return <section aria-labelledby="ck-scoring" className="fan-glass overflow-hidden rounded-md border border-white/15 bg-[var(--surface)] p-5">
    {result ? <div className="flex items-end justify-between gap-3">
      <div>
        <h3 id="ck-scoring" className="display text-3xl">{result.rating}</h3>
        <p className="mt-1 font-mono text-sm text-[var(--accent-soft)]">{result.points ? `+${result.points} points for ${team}` : "No points this time"}</p>
      </div>
      <Mascot teamId={teamId} pose={result.pose} alt="" className="ck-mascot -mb-5 h-28 w-auto shrink-0 object-contain" />
    </div> : <>
      <h3 id="ck-scoring" className="text-lg font-extrabold">How points work</h3>
      <p className="mt-1 text-sm text-paper/70">{intro}</p>
    </>}
    <ol className="ck-tiers">
      {tiers.map((tier) => <li key={tier.label} className="ck-tier" data-hit={result?.points === tier.points || undefined}>
        <span>{tier.label}</span><span className="ck-tier-points">{tier.points} pts</span>
      </li>)}
    </ol>
    {children}
  </section>;
}

export function FanDuelPanel({ standings }: { standings: TeamStanding[] }) {
  return <section aria-labelledby="ck-standings" className="fan-glass rounded-md border border-white/15 bg-[var(--surface)] p-5">
    <h3 id="ck-standings" className="text-lg font-extrabold">Fan Duel</h3>
    <p className="mt-1 text-sm text-paper/70">Average points per fan and team.</p>
    {standings.length ? <ol className="mt-4 space-y-1">{standings.map((row, index) => <li key={row.team} className="flex items-center justify-between gap-3 rounded-md px-3 py-2.5 text-sm odd:bg-white/5">
      <span className="min-w-0 truncate font-bold"><span className="mr-2 font-mono text-[var(--accent)]">{index + 1}</span>{row.team}</span>
      <span className="whitespace-nowrap font-mono text-paper/75">{Number(row.avg_points).toFixed(1)} pts · {row.participants} fans</span>
    </li>)}</ol> : <p className="mt-4 text-sm text-paper/75">No answers yet. Yours could be the first.</p>}
  </section>;
}
