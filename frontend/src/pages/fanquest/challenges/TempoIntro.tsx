import "./TempoCheck.css";

const CUP_MASCOT = "/images/mascots/cup_mascot4.png";

/** Hitsch introduces Tempo Check before the first round. */
export default function TempoIntro({ teamId, team, level, busy, onStart }: {
  teamId: string;
  team: string;
  level: "beginner" | "expert";
  busy: boolean;
  onStart: () => void;
}) {
  const steps = [
    { title: "Watch the shot", text: "A real shot from the 2025 Spengler Cup, without the speed." },
    { title: "Slide the puck", text: "Drag the puck along the ice to the speed you think it had." },
    { title: "Lock it in", text: `The closer you are, the more points for ${team}. Spot on within 5 km/h is worth 10.` },
  ];

  return (
    <div className="tc-intro">
      <img
        src={`/images/mascots/${teamId}_mascot4.png`}
        onError={(event) => { const img = event.currentTarget; if (!img.src.endsWith(CUP_MASCOT)) img.src = CUP_MASCOT; }}
        alt="Hitsch skating with a puck"
        className="tc-intro-mascot"
      />
      <div className="tc-bubble">
        <h3 className="display text-2xl sm:text-3xl">Hoi! I'm Hitsch.</h3>
        <p className="mt-3 text-base leading-relaxed text-paper/85">The tracking system measured the speed of every shot in the game. Can you guess it just by watching? Show me your eye for speed.</p>
        <ol className="tc-steps">
          {steps.map((step, index) => <li key={step.title}>
            <span className="tc-step-number" aria-hidden="true">{index + 1}</span>
            <span><strong className="block text-paper">{step.title}</strong>{step.text}</span>
          </li>)}
        </ol>
        <p className="mt-4 text-sm text-paper/70">
          {level === "expert"
            ? "Expert mode: you guess to 0.1 km/h, and afterwards you'll see how the shot compares with the fastest one of the game."
            : "Beginner mode: you move in 10 km/h steps, and a red flag on the ice shows a car at 80 km/h for comparison."}
        </p>
        <button type="button" onClick={onStart} disabled={busy} className="mt-6 min-h-12 rounded-md bg-[var(--accent)] px-6 font-extrabold text-ink hover:bg-[var(--accent-hover)] disabled:opacity-60">{busy ? "Getting the ice ready …" : "Let's play"}</button>
      </div>
    </div>
  );
}
