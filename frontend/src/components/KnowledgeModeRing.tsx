import { useId } from "react";
import type { KnowledgeLevel } from "../lib/fanProfile";
import { knowledgeProgressPercent, type KnowledgeProgress } from "../lib/knowledgeProgress";

/** Mode indicator; a progress arc is drawn only when real learning totals are provided. */
export default function KnowledgeModeRing({ level, progress }: { level: KnowledgeLevel; progress?: KnowledgeProgress }) {
  const id = useId();
  const percentage = knowledgeProgressPercent(progress);
  return <div className="fanquest-mode-ring" data-mode={level} data-progress={percentage ?? undefined}>
    <svg viewBox="0 0 240 240" fill="none" aria-hidden="true">
      <defs><linearGradient id={id} x1="35" y1="15" x2="205" y2="225" gradientUnits="userSpaceOnUse"><stop stopColor="var(--accent-soft)" /><stop offset=".5" stopColor="var(--accent)" /><stop offset="1" stopColor="var(--accent-soft)" /></linearGradient></defs>
      <circle cx="120" cy="120" r="112" stroke="var(--accent-soft)" strokeOpacity=".16" />
      <circle cx="120" cy="120" r="100" stroke="var(--accent-soft)" strokeOpacity=".12" strokeWidth="9" />
      {percentage == null
        ? <circle cx="120" cy="120" r="100" stroke={`url(#${id})`} strokeWidth="2" strokeOpacity=".5" />
        : <circle className="knowledge-ring-progress" cx="120" cy="120" r="100" pathLength="100" stroke={`url(#${id})`} strokeWidth="7" strokeLinecap="round" strokeDasharray="100" style={{ strokeDashoffset: 100 - percentage }} transform="rotate(-90 120 120)" />}
      <path d="m72 105 22-17 12 8 24-30 18 22 9-5 19 22M95 88l-2 14 13-6m24-30-4 24 14-12" stroke="var(--accent-soft)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
    <h3><span key={level} className="knowledge-mode-label">{level === "expert" ? "Expert" : "Beginner"}</span></h3>
    {percentage != null && <span className="sr-only" role="progressbar" aria-label="Learning progress" aria-valuemin={0} aria-valuemax={100} aria-valuenow={percentage}>{percentage.toFixed(0)}% learning progress</span>}
  </div>;
}
