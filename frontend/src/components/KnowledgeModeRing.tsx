import { useId } from "react";
import type { KnowledgeLevel } from "../lib/fanProfile";

/** A decorative mode indicator, deliberately not a progress or points gauge. */
export default function KnowledgeModeRing({ level }: { level: KnowledgeLevel }) {
  const id = useId();
  return <div className="fanquest-mode-ring" data-mode={level}>
    <svg viewBox="0 0 240 240" fill="none" aria-hidden="true">
      <defs><linearGradient id={id} x1="35" y1="15" x2="205" y2="225" gradientUnits="userSpaceOnUse"><stop stopColor="var(--accent-soft)" /><stop offset=".5" stopColor="var(--accent)" /><stop offset="1" stopColor="var(--accent-soft)" /></linearGradient></defs>
      <circle cx="120" cy="120" r="112" stroke="var(--accent-soft)" strokeOpacity=".16" />
      <circle cx="120" cy="120" r="100" stroke="var(--accent-soft)" strokeOpacity=".12" strokeWidth="9" />
      <circle cx="120" cy="120" r="100" stroke={`url(#${id})`} strokeWidth="7" />
      <path d="m72 105 22-17 12 8 24-30 18 22 9-5 19 22M95 88l-2 14 13-6m24-30-4 24 14-12" stroke="var(--accent-soft)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
    <h3>{level === "expert" ? "Expert" : "Beginner"}</h3>
  </div>;
}
