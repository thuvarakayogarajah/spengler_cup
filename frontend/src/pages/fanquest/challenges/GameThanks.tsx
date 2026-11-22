import { useEffect, useRef, useState } from "react";
import { recordPlay, type Played } from "../../../lib/fanStamps";
import { findStamp } from "../../../lib/passStamps";
import GameResult, { type ResultContent } from "./GameResult";

/**
 * key: one per finished game (a round or session id), so the result opens once for it.
 * message replaces the points line. right/of: answers right out of answers given ("4 of 5 right").
 */
export type FinishedGame = Played & { key: string | number; message?: string; right?: number; of?: number };

type Thanks = { play: FinishedGame; outcome: ReturnType<typeof recordPlay> };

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
 * The result after a finished game: decides when it opens and what it says (how many right, the
 * points, the stamp the game unlocked or the next one to chase). The screen itself is GameResult.
 * It waits a moment so the game's own reveal is seen first. In the admin preview nothing is saved;
 * the screen only shows what would unlock.
 *
 * Games of many short rounds (Goal or Not, Tempo Check, Rule Flash) pass `finished`: every answer
 * still counts for the stamps, but the result opens once, when the fan has played every round,
 * with the points and stamps of the whole sitting.
 */
export default function GameThanks({ play, finished, team, preview = false, delay = 1600 }: { play: FinishedGame | null; finished?: boolean; team: string; teamId?: string; preview?: boolean; delay?: number }) {
  const latest = useRef(play);
  const tally = useRef<Thanks | null>(null);
  const [shown, setShown] = useState<Thanks | null>(null);
  const key = play?.key ?? null;
  const byRound = finished !== undefined;
  useEffect(() => { latest.current = play; });

  useEffect(() => {
    if (key === null) return;
    const timer = window.setTimeout(() => {
      const finished = latest.current;
      if (!finished || alreadyThanked(`${preview ? "preview:" : ""}${finished.game}:${finished.key}`)) return;
      const outcome = recordPlay(finished, !preview);
      if (!byRound) return setShown({ play: finished, outcome });
      const before = tally.current;
      const counted = finished.right != null;
      tally.current = {
        play: {
          ...finished, key: `all-${finished.key}`, points: (before?.play.points ?? 0) + finished.points,
          ...(counted ? { right: (before?.play.right ?? 0) + finished.right!, of: (before?.play.of ?? 0) + (finished.of ?? 1) } : {}),
        },
        outcome: { unlocked: [...(before?.outcome.unlocked ?? []), ...outcome.unlocked], next: outcome.next },
      };
    }, byRound ? 0 : delay);
    return () => window.clearTimeout(timer);
  }, [key, preview, delay, byRound]);

  useEffect(() => {
    if (!finished) return;
    const timer = window.setTimeout(() => {
      if (tally.current) setShown(tally.current);
      tally.current = null;
    }, 600);
    return () => window.clearTimeout(timer);
  }, [finished]);

  if (!shown) return <GameResult content={null} />;
  const { play: done, outcome } = shown;
  // Won: the fan scored, or the game says so (a Fan Duel is won by the team, not by points).
  const won = done.won ?? done.points > 0;
  const unlocked = outcome.unlocked.map((item) => ({ ...item, stamp: findStamp(item.id) })).filter((item) => item.stamp);
  const first = unlocked[0];
  const next = !first && outcome.next ? findStamp(outcome.next) : undefined;
  const stampPart = first ? (unlocked.length > 1 ? ` and ${unlocked.length} stamps` : ` and the ${first.stamp!.title} stamp`) : "";
  const content: ResultContent = {
    key: done.key,
    game: done.game,
    points: done.points,
    headline: done.right != null && done.of ? `${done.right} of ${done.of} right`
      : done.game === "predict" ? "Good luck!" : won ? (done.points ? `+${done.points} points` : "You won!") : "Next one's yours.",
    pointsLine: done.points ? `+${done.points} pts${stampPart}` : first ? `${first.stamp!.title} stamp unlocked` : undefined,
    text: <>
      {done.message ?? (done.points ? <>Your points count for <b>{team}</b>.</> : "No points this time.")}
      {next && <>{" "}Next stamp: <b>{next.title}</b>. {next.how}</>}
    </>,
    stamped: Boolean(first),
    // With a fresh stamp the pass opens on its page and presses it in.
    passTo: first && !preview ? `/profile?tab=pass&stamp=${first.id}` : "/profile?tab=pass",
    passLabel: first ? "See it in my pass" : "View my pass",
    note: preview ? "Preview · Stamps are not saved" : undefined,
  };
  return <GameResult content={content} />;
}
