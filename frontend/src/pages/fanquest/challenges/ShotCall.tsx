// The call on a shot scene, shared by K1 Goal or Not and the L2 Fan Duel (same answers, same points).
import type { Outcome, ShotAnswer, ShotResolution } from "./shotScoring";

const OUTCOMES: { value: Outcome; hint: string }[] = [
  { value: "Goal", hint: "it goes in" },
  { value: "Saved", hint: "by the goalie" },
  { value: "Blocked", hint: "by a skater" },
  { value: "Missed", hint: "off target" },
];

/** Goal / No goal for beginners, the four outcomes for experts. */
export function ShotCallButtons({ expert, disabled, onAnswer }: {
  expert: boolean;
  disabled: boolean;
  onAnswer: (answer: ShotAnswer, label: string) => void;
}) {
  if (expert) {
    return <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
      {OUTCOMES.map((outcome) => <button
        key={outcome.value}
        type="button"
        disabled={disabled}
        onClick={() => onAnswer({ shot_result: outcome.value }, outcome.value.toLowerCase())}
        className={`flex min-h-16 flex-col items-center justify-center rounded-md px-2 py-2 disabled:opacity-50 ${outcome.value === "Goal" ? "bg-[var(--accent)] text-ink hover:bg-[var(--accent-hover)]" : "border border-white/25 bg-white/10 hover:bg-white/15"}`}
      >
        <span className="text-lg font-extrabold">{outcome.value}</span>
        <span className={`text-xs ${outcome.value === "Goal" ? "text-ink/75" : "text-paper/70"}`}>{outcome.hint}</span>
      </button>)}
    </div>;
  }
  return <div className="mt-6 grid grid-cols-2 gap-3">
    <button type="button" disabled={disabled} onClick={() => onAnswer({ is_goal: true }, "goal")} className="min-h-14 rounded-md bg-[var(--accent)] text-lg font-extrabold text-ink hover:bg-[var(--accent-hover)] disabled:opacity-50">Goal</button>
    <button type="button" disabled={disabled} onClick={() => onAnswer({ is_goal: false }, "no goal")} className="min-h-14 rounded-md border border-white/25 bg-white/10 text-lg font-extrabold hover:bg-white/15 disabled:opacity-50">No goal</button>
  </div>;
}

/** "Saved. You said goal. Shot by …" after the reveal. */
export function RevealLine({ resolution, choice, expert }: {
  resolution: ShotResolution;
  choice: string | null;
  expert: boolean;
}) {
  const { solution } = resolution;
  return <p className="text-base text-paper/80">
    <strong className="text-paper">{expert && solution.shot_result
      ? `${solution.shot_result}${solution.shot_result === "Goal" ? "!" : "."}`
      : solution.is_goal ? "Goal!" : "No goal."}</strong>
    {choice != null && ` You said ${choice}.`}
    {solution.shooter ? ` Shot by ${solution.shooter}.` : ""}
    {expert && solution.xg != null && ` Expected goals (xG): ${solution.xg.toFixed(2)}.`}
  </p>;
}
