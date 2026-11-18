// The call on a shot scene, shared by K1 Goal or Not and the L2 Fan Duel (same answers, same points).
import type { CSSProperties } from "react";
import { ShooterCard, type CardStat } from "./PlayerCardKit";
import type { Outcome, ShotAnswer, ShotResolution } from "./shotScoring";

const OUTCOMES: { value: Outcome; hint: string }[] = [
  { value: "Goal", hint: "it goes in" },
  { value: "Saved", hint: "by the goalie" },
  { value: "Blocked", hint: "by a skater" },
  { value: "Missed", hint: "off target" },
];

/** An answer as a tile in the player-card look: the page's team colours, a big outlined letter
 *  as card art. Goal is the highlighted choice, as before. */
function CallTile({ label, hint, art, goal, disabled, onClick }: {
  label: string;
  hint: string;
  art: string;
  goal: boolean;
  disabled: boolean;
  onClick: () => void;
}) {
  const style = {
    "--card-top": "var(--raised)",
    "--card-bottom": "var(--page)",
    "--card-accent": goal ? "var(--accent)" : "#ffffff40",
    "--card-soft": "var(--accent-soft)",
  } as CSSProperties;
  return <button type="button" disabled={disabled} onClick={onClick} className="pk-frame pk-tile" data-goal={goal || undefined} style={style}>
    <span className="pk-art pk-tile-art" aria-hidden="true">{art}</span>
    <span className="pk-tile-label">{label}</span>
    <span className="pk-box pk-tile-hint">{hint}</span>
  </button>;
}

/** Goal / No goal for beginners, the four outcomes for experts. */
export function ShotCallButtons({ expert, disabled, onAnswer }: {
  expert: boolean;
  disabled: boolean;
  onAnswer: (answer: ShotAnswer, label: string) => void;
}) {
  if (expert) {
    return <div className="ck-shot-answers mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
      {OUTCOMES.map((outcome) => <CallTile
        key={outcome.value}
        label={outcome.value}
        hint={outcome.hint}
        art={outcome.value[0]}
        goal={outcome.value === "Goal"}
        disabled={disabled}
        onClick={() => onAnswer({ shot_result: outcome.value }, outcome.value.toLowerCase())}
      />)}
    </div>;
  }
  return <div className="ck-shot-answers mt-6 grid grid-cols-2 gap-3">
    <CallTile label="Goal" hint="it goes in" art="G" goal disabled={disabled} onClick={() => onAnswer({ is_goal: true }, "goal")} />
    <CallTile label="No goal" hint="saved, blocked or missed" art="✕" goal={false} disabled={disabled} onClick={() => onAnswer({ is_goal: false }, "no goal")} />
  </div>;
}

/** The shooter as a player card, then "Saved. You said goal." after the reveal. */
export function RevealLine({ resolution, choice, expert, team }: {
  resolution: ShotResolution;
  choice: string | null;
  expert: boolean;
  // The shooting team, from the question.
  team?: string;
}) {
  const { solution } = resolution;
  const result = expert && solution.shot_result ? solution.shot_result : solution.is_goal ? "Goal" : "No goal";
  const stats: CardStat[] = [
    { label: "Result", value: result.toUpperCase(), highlight: true },
    ...(solution.shot_speed_kmh != null ? [{ label: "Speed", value: `${solution.shot_speed_kmh}`, title: `${solution.shot_speed_kmh} km/h` }] : []),
    ...(expert && solution.xg != null ? [{ label: "xG", value: solution.xg.toFixed(2), title: "Expected goals" }] : []),
  ];
  return <>
    <ShooterCard team={team} shooter={solution.shooter} stats={stats} />
    <p className="text-base text-paper/80">
      <strong className="text-paper">{`${result}${result === "Goal" ? "!" : "."}`}</strong>
      {choice != null && ` You said ${choice}.`}
      {solution.shot_speed_kmh != null && ` The puck flew at ${solution.shot_speed_kmh} km/h.`}
    </p>
  </>;
}
