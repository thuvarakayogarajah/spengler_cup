import { useEffect, useRef, useState } from "react";
import { Link, useLocation } from "react-router";
import ThanksWindow, { type ThanksContent } from "../../../components/ThanksWindow";
import { CHALLENGES, CHALLENGE_ROUTES, NEXT_CHALLENGE } from "../../../lib/challengeCatalog";
import { useSignedIn } from "../../../lib/useSignedIn";
import { recordPlay, type Played } from "../../../lib/fanStamps";
import { findStamp, toneOf } from "../../../lib/passStamps";

/** key: one per finished game (a round or session id), so the window opens once for it. message replaces the points line. */
export type FinishedGame = Played & { key: string | number; message?: string };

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
 * "Thank you for playing" after a finished game: decides when the window opens and what it says
 * (points, the stamp the game unlocked or the next one to chase, confetti for a win). The window
 * itself is ThanksWindow. It waits a moment so the game's own result is seen first. In the admin
 * preview nothing is saved; the window only shows what would unlock.
 *
 * Games of many short rounds (Goal or Not, Tempo Check, Rule Flash) pass `finished`: every answer
 * still counts for the stamps, but the window opens once, when the fan has played every round,
 * with the points and stamps of the whole sitting.
 */
export default function GameThanks({ play, finished, team, teamId, preview = false, delay = 1600 }: { play: FinishedGame | null; finished?: boolean; team: string; teamId: string; preview?: boolean; delay?: number }) {
  const latest = useRef(play);
  const tally = useRef<Thanks | null>(null);
  const [shown, setShown] = useState<Thanks | null>(null);
  const key = play?.key ?? null;
  const byRound = finished !== undefined;
  const signedIn = useSignedIn();
  const { pathname } = useLocation();
  useEffect(() => { latest.current = play; });

  useEffect(() => {
    if (key === null) return;
    const timer = window.setTimeout(() => {
      const finished = latest.current;
      if (!finished || alreadyThanked(`${preview ? "preview:" : ""}${finished.game}:${finished.key}`)) return;
      const outcome = recordPlay(finished, !preview);
      if (!byRound) return setShown({ play: finished, outcome });
      const before = tally.current;
      tally.current = {
        play: { ...finished, key: `all-${finished.key}`, points: (before?.play.points ?? 0) + finished.points },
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

  if (!shown) return <ThanksWindow content={null} teamId={teamId} />;
  const { play: done, outcome } = shown;
  // Won: the fan scored, or the game says so (a Fan Duel is won by the team, not by points).
  const won = done.won ?? done.points > 0;
  const unlocked = outcome.unlocked.map((item) => ({ ...item, stamp: findStamp(item.id) })).filter((item) => item.stamp);
  const first = unlocked[0];
  const next = !first && outcome.next ? findStamp(outcome.next) : undefined;
  // Go straight on to another game (not in the admin preview).
  const nextId = NEXT_CHALLENGE[done.game];
  const nextRoute = CHALLENGE_ROUTES[nextId];
  const nextGame = !preview && nextRoute ? { label: CHALLENGES.find((item) => item.id === nextId)?.title ?? "Next game", to: nextRoute } : undefined;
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
    next: nextGame,
    guest: signedIn || preview ? undefined : <>You're playing as a guest, so your points don't count. <Link to={`/register?next=${encodeURIComponent(pathname)}`}>Sign up</Link> to play for {team}.</>,
    note: preview ? "Preview · Stamps are not saved" : undefined,
  };
  return <ThanksWindow content={content} teamId={teamId} />;
}
