// The call on a shot scene, shared by K1 Goal or Not and the L2 Fan Duel (same answers, same points).
import { ShooterCard, type CardStat } from "./PlayerCardKit";
import { resultOf, type Outcome, type ShotAnswer, type ShotResolution } from "./shotScoring";

const OUTCOMES: { value: Outcome; hint: string }[] = [
  { value: "Goal", hint: "it goes in" },
  { value: "Saved", hint: "by the goalie" },
  { value: "Blocked", hint: "by a skater" },
  { value: "Missed", hint: "off target" },
];

/** One big answer button; Goal is the filled one. Experts also see what the outcome means. */
function CallButton({ label, hint, goal, showHint, disabled, onClick }: {
  label: string;
  hint: string;
  goal: boolean;
  showHint: boolean;
  disabled: boolean;
  onClick: () => void;
}) {
  return <button type="button" disabled={disabled} onClick={onClick} className="gf-call" data-goal={goal || undefined} title={hint}>
    {label}
    {showHint ? <span className="gf-call-hint">{hint}</span> : <span className="sr-only">, {hint}</span>}
  </button>;
}

/** Goal / No goal for beginners, the four outcomes for experts. */
export function ShotCallButtons({ expert, disabled, onAnswer }: {
  expert: boolean;
  disabled: boolean;
  onAnswer: (answer: ShotAnswer, label: string) => void;
}) {
  if (expert) {
    return <div className="gf-calls">
      {OUTCOMES.map((outcome) => <CallButton
        key={outcome.value}
        label={outcome.value}
        hint={outcome.hint}
        goal={outcome.value === "Goal"}
        showHint
        disabled={disabled}
        onClick={() => onAnswer({ shot_result: outcome.value }, outcome.value.toLowerCase())}
      />)}
    </div>;
  }
  return <div className="gf-calls">
    <CallButton label="Goal" hint="it goes in" goal showHint={false} disabled={disabled} onClick={() => onAnswer({ is_goal: true }, "goal")} />
    <CallButton label="No goal" hint="saved, blocked or missed" goal={false} showHint={false} disabled={disabled} onClick={() => onAnswer({ is_goal: false }, "no goal")} />
  </div>;
}

/** The shooter as a player card after the reveal. */
export function RevealLine({ resolution, expert, team }: {
  resolution: ShotResolution;
  expert: boolean;
  // The shooting team, from the question.
  team?: string;
}) {
  const { solution } = resolution;
  const result = resultOf(resolution, expert);
  const stats: CardStat[] = [
    { label: "Result", value: result.toUpperCase(), highlight: true },
    ...(solution.shot_speed_kmh != null ? [{ label: "Speed", value: `${solution.shot_speed_kmh}`, title: `${solution.shot_speed_kmh} km/h` }] : []),
    ...(expert && solution.xg != null ? [{ label: "xG", value: solution.xg.toFixed(2), title: "Expected goals" }] : []),
  ];
  return <ShooterCard team={team} shooter={solution.shooter} stats={stats} />;
}
