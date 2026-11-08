import { useEffect, useState } from "react";
import { Link } from "react-router";
import { request } from "../lib/fanApi";
import { useSignedIn } from "../lib/useSignedIn";

type Progress = { total_points: number; answered_challenges: number; moments: { round_id: number; game_code: string; period: number | null; points: number; answered_at: string }[] };
const GAMES: Record<string, { name: string; to: string }> = {
  K1: { name: "Goal or Not?", to: "/challenges/goal-or-not" }, K2: { name: "Tempo Check", to: "/challenges/tempo-check" }, L1: { name: "Period Quiz", to: "/challenges/period" }, L2: { name: "Fan Duel", to: "/challenges/fan-duel" }, L3: { name: "Game Chronicle", to: "/challenges/game-chronicle" },
};
export default function PersonalProgress() {
  const signedIn = useSignedIn();
  return signedIn ? <AccountProgress /> : <ProgressDisplay progress={null} loading={false} signedIn={false} />;
}
function AccountProgress() {
  const [progress, setProgress] = useState<Progress | null>(null);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    let active = true;
    void request<Progress>("/api/v1/auth/me/progress").then((next) => { if (active) setProgress(next); }).catch(() => { if (active) setProgress(null); }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);
  return <ProgressDisplay progress={progress} loading={loading} signedIn />;
}
function ProgressDisplay({ progress, loading, signedIn }: { progress: Progress | null; loading: boolean; signedIn: boolean }) {
  return <div className="knowledge-personal">
    <section className="knowledge-results"><p className="tag">My Points</p><h2 className="display">Your Personal Points</h2>
      <dl><div><dt>Total Points</dt><dd>{progress?.total_points ?? "—"}</dd></div><div><dt>Answered Challenges</dt><dd>{progress?.answered_challenges ?? "—"}</dd></div></dl>
      {!progress && <p>{loading ? "Loading your results…" : signedIn ? "Your results could not be loaded. Try again later." : "Log in to see your own points and answered challenges."}</p>}
      <small>Prototype challenge points · Not official tournament rankings</small>
    </section>
    <section className="knowledge-moments"><h2 className="display">Your Challenge Moments</h2>
      {progress?.moments.length ? <ol>{progress.moments.map((moment) => <li key={moment.round_id}><Link to={GAMES[moment.game_code]?.to ?? "/challenges"}>{GAMES[moment.game_code]?.name ?? moment.game_code}{moment.period ? ` · Period ${moment.period}` : ""}</Link><span>{moment.points} pts</span><time dateTime={moment.answered_at}>{new Date(moment.answered_at).toLocaleDateString("en-GB")}</time></li>)}</ol> : <p>{loading ? "Loading your moments…" : progress ? "Your played moments will appear here after your first answer." : "Your own played moments appear here once you log in and results are available."}</p>}
      <Link to="/challenges">Explore challenges <span aria-hidden="true">↗</span></Link>
    </section>
  </div>;
}
