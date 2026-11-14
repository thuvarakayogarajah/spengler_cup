import { useEffect, useRef, useState } from "react";
import ThanksWindow, { type ThanksContent } from "../../../components/ThanksWindow";
import { CHALLENGES } from "../../../lib/challengeCatalog";
import { recordPlay, type Played } from "../../../lib/fanStamps";
import { findStamp, toneOf } from "../../../lib/passStamps";

/** key: one per finished game (a round or session id), so the window opens once for it. message replaces the points line. */
export type FinishedGame = Played & { key: string | number; message?: string };

const SEEN_KEY = "hitsch-fan-quest.thanked";

// A finished game is thanked once per browser session, also after a reload on its result.
function alreadyThanked(id: string) {
  try {
    const seen: string[] = JSON.parse(sessionStorage.getItem(SEEN_KEY) ?? "[]");
    if (seen.includes(id)) return true;
    sessionStorage.setItem(SEEN_KEY, JSON.stringify([...seen, id].slice(-200)));
  } catch { /* storage unavailable: thank again rather than never */ }
  return false;
}

/**
 * "Thank you for playing" after a finished game: decides when the window opens and what it says
 * (points, the stamp the game unlocked or the next one to chase, confetti for a win). The window
 * itself is ThanksWindow. It waits a moment so the game's own result is seen first. In the admin
 * preview nothing is saved; the window only shows what would unlock.
 */
export default function GameThanks({ play, team, teamId, preview = false, delay = 1600 }: { play: FinishedGame | null; team: string; teamId: string; preview?: boolean; delay?: number }) {
  const latest = useRef(play);
  const [shown, setShown] = useState<{ play: FinishedGame; outcome: ReturnType<typeof recordPlay> } | null>(null);
  const key = play?.key ?? null;
  useEffect(() => { latest.current = play; });

  useEffect(() => {
    if (key === null) return;
    const timer = window.setTimeout(() => {
      const finished = latest.current;
      if (!finished || alreadyThanked(`${preview ? "preview:" : ""}${finished.game}:${finished.key}`)) return;
      setShown({ play: finished, outcome: recordPlay(finished, !preview) });
    }, delay);
    return () => window.clearTimeout(timer);
  }, [key, preview, delay]);

  if (!shown) return <ThanksWindow content={null} teamId={teamId} />;
  const { play: done, outcome } = shown;
  // Won: the fan scored, or the game says so (a Fan Duel is won by the team, not by points).
  const won = done.won ?? done.points > 0;
  const unlocked = outcome.unlocked.map((item) => ({ ...item, stamp: findStamp(item.id) })).filter((item) => item.stamp);
  const first = unlocked[0];
  const next = !first && outcome.next ? findStamp(outcome.next) : undefined;
  const content: ThanksContent = {
    key: done.key,
    lines: ["Thank you", "for playing!"],
    headline: done.game === "predict" ? "Good luck!" : won ? (done.points ? `+${done.points} points!` : "You won!") : "Next one's yours.",
    text: <>
      {done.message ?? (done.points ? <><b>+{done.points} points</b> for <b>{team}</b>.</> : "No points this time.")}{" "}
      {first ? <>You unlocked {unlocked.map((item, index) => <span key={item.id}>{index > 0 && " and "}<b>{item.stamp!.title}</b></span>)} in your pass.</>
        : next && <>Next stamp: <b>{next.title}</b>. {next.how}</>}
    </>,
    stamp: first?.stamp ? { stamp: first.stamp, tone: toneOf(first.id), collected: true } : next ? { stamp: next, tone: toneOf(next.id), collected: false } : undefined,
    caption: first ? <><b>Stamp</b><br />unlocked</> : next ? <><b>Next</b> stamp<br />to chase</> : <b>{CHALLENGES.find((item) => item.id === done.game)?.title}</b>,
    confetti: won && "burst",
    // With a fresh stamp the pass opens on its page and presses it in.
    passTo: first && !preview ? `/profile?tab=pass&stamp=${first.id}` : "/profile?tab=pass",
    passLabel: first ? "See it in my pass" : "View my pass",
    continueLabel: "Keep playing",
    note: preview ? "Preview · Stamps are not saved" : undefined,
  };
  return <ThanksWindow content={content} teamId={teamId} />;
}
