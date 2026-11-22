import "./QuizParts.css";

// Multiple-choice pieces shared by L1 Period Quiz and K3 Rule Flash (and the daily question on Home).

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

const Check = () => <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5" /></svg>;
const Cross = () => <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M7 7l10 10M17 7 7 17" /></svg>;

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
    {options.map((option) => {
      const state = optionState(option, choice, resolution);
      return <li key={option.id}>
        <button
          type="button"
          className="qz-option"
          data-state={state}
          aria-pressed={option.id === choice}
          disabled={choice != null || disabled}
          onClick={() => onChoose(option)}
        >
          <span className="qz-option-id" aria-hidden="true">{option.id.toUpperCase()}</span>
          <span className="qz-option-label min-w-0 [overflow-wrap:anywhere]">{option.label}</span>
          {(state === "chosen" || state === "right" || state === "wrong") && <span className="qz-option-mark">{state === "wrong" ? <Cross /> : <Check />}</span>}
        </button>
      </li>;
    })}
  </ul>;
}

/** Hitsch's verdict: "Right. +10" or "Not quite.", then why; K3 also names the rule. */
export function QuizReveal({ resolution }: { resolution: QuizResolution }) {
  const { solution } = resolution;
  return <div className="gf-say" data-tone={resolution.correct ? "right" : "wrong"} aria-live="polite">
    <img src="/images/mascots/chatbot.png" alt="" width={36} height={36} />
    <div className="min-w-0">
      <p className="gf-say-title">{resolution.correct ? `Right. +${resolution.points}` : "Not quite."}</p>
      <p className="gf-say-text">
        {!resolution.correct && <>It was {solution.answer}. </>}
        {solution.explanation}
        {solution.rule && <span className="gf-say-rule"> IIHF {solution.rule}.</span>}
      </p>
    </div>
  </div>;
}
