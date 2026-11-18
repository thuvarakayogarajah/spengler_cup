import "./QuizParts.css";

// Multiple-choice pieces shared by L1 Period Quiz and K3 Rule Flash.

export type QuizOption = { id: string; label: string };
export type QuizResolution = {
  points: number;
  correct: boolean;
  solution: { correct: string; answer: string; explanation: string; rule?: string };
};

function optionState(option: QuizOption, choice: string | null, resolution: QuizResolution | null): string | undefined {
  if (resolution) {
    if (option.id === resolution.solution.correct) return "right";
    if (option.id === choice) return "wrong";
    return "faded";
  }
  return option.id === choice ? "chosen" : undefined;
}

/** Answer buttons that lock on the first tap; after the reveal the right one lights up. */
export function QuizOptions({ labelledBy, options, choice, resolution, disabled, onChoose }: {
  labelledBy: string;
  options: QuizOption[];
  choice: string | null;
  resolution: QuizResolution | null;
  disabled: boolean;
  onChoose: (option: QuizOption) => void;
}) {
  return <ul className="qz-options" aria-labelledby={labelledBy}>
    {options.map((option) => <li key={option.id}>
      <button
        type="button"
        className="qz-option"
        data-state={optionState(option, choice, resolution)}
        aria-pressed={option.id === choice}
        disabled={choice != null || disabled}
        onClick={() => onChoose(option)}
      >
        <span className="qz-option-id" aria-hidden="true">{option.id.toUpperCase()}</span>
        <span className="min-w-0 [overflow-wrap:anywhere]">{option.label}</span>
      </button>
    </li>)}
  </ul>;
}

/** Right or wrong, the right answer and why; K3 also names the rule. */
export function QuizReveal({ resolution }: { resolution: QuizResolution }) {
  const { solution } = resolution;
  return <div className="qz-reveal" data-correct={resolution.correct || undefined} aria-live="polite">
    <p className="font-extrabold">{resolution.correct ? `Right! +${resolution.points} points` : `Not quite. It was ${solution.answer}.`}</p>
    <p className="mt-1 text-paper/80">{solution.explanation}</p>
    {solution.rule && <p className="mt-2 font-mono text-xs text-paper/60">IIHF {solution.rule}</p>}
  </div>;
}
