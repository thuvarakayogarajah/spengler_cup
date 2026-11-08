import { Link } from "react-router";
import QuestPhoto from "../../components/QuestPhoto";
import { CHALLENGES, PHASE_LABEL, type ChallengeId } from "../../lib/challengeCatalog";
import type { TeamId } from "../../lib/fanProfile";
import "./ProfilePointsPanel.css";

// Points tab of the profile. The points, levels and check-in streak are example numbers for display
// only: nothing is read from or saved to the server yet.
const EXAMPLE_POINTS = 420;

const LEVELS = [
  { name: "Rookie", from: 0, unlocks: ["All break games", "Prediction of the Day"] },
  { name: "Regular", from: 250, unlocks: ["Steel frame on your fan pass", "Your name in the team top 20"] },
  { name: "Superfan", from: 1000, unlocks: ["Gold frame on your fan pass", "Hitsch celebration pose"] },
  { name: "Legend", from: 2500, unlocks: ["Black frame on your fan pass", "Legend badge in every ranking"] },
] as const;

// The most points one round of each game can bring (scoring in backend/app/main.py and predictions.py).
const MAX_POINTS: Record<ChallengeId, number> = { predict: 10, goal: 10, tempo: 10, rules: 10, period: 100, duel: 50, chronicle: 16 };
const ROUTES: Record<ChallengeId, string> = {
  predict: "/challenges/predictions", goal: "/challenges/goal-or-not", tempo: "/challenges/tempo-check",
  rules: "/challenges/rule-flash", period: "/challenges/period-quiz", duel: "/challenges/fan-duel", chronicle: "/challenges/game-chronicle",
};

// Seven days around today: three checked in, today checked in, three still to come.
const CHECK_IN_POINTS = [5, 10, 15, 20, 25, 25, 25];
const TODAY = 3;

const loginPath = (next: string) => `/register?mode=login&next=${encodeURIComponent(next)}`;

function levelFor(points: number) {
  const index = LEVELS.findLastIndex((level) => points >= level.from);
  return { index, level: LEVELS[index], next: LEVELS[index + 1] };
}

function dayLabel(offset: number) {
  if (offset === 0) return "Today";
  const day = new Date();
  day.setDate(day.getDate() + offset);
  return day.toLocaleDateString("en-GB", { day: "numeric", month: "short" });
}

function LevelCard({ points }: { points: number }) {
  const { index, level, next } = levelFor(points);
  const progress = next ? (points - level.from) / (next.from - level.from) : 1;
  return <section className="pp-panel pp-level" aria-labelledby="pp-level-heading">
    <span className="pp-level-badge" aria-hidden="true">{String(index + 1).padStart(2, "0")}</span>
    <div className="pp-level-copy">
      <p className="pp-label" id="pp-level-heading">My level</p>
      <p className="display pp-level-name">{level.name}</p>
      <p className="pp-muted">{next ? `${next.from - points} pts to ${next.name}` : "Top level reached"}</p>
    </div>
    <div className="pp-level-bar" role="progressbar" aria-label={`Progress to ${next?.name ?? level.name}`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progress * 100)}>
      <span style={{ width: `${Math.max(progress * 100, 3)}%` }} />
    </div>
    <a href="#pp-levels" className="pp-link">All levels <span aria-hidden="true">→</span></a>
  </section>;
}

function PointsCard({ points, signedIn }: { points: number; signedIn: boolean }) {
  return <section className="pp-panel pp-points" aria-labelledby="pp-points-heading">
    <p className="pp-label" id="pp-points-heading">My Fan Quest points</p>
    <p className="pp-points-value">{points}<small>pts</small></p>
    <Link to={signedIn ? "/challenges" : loginPath("/challenges")} className="pp-link">Earn more <span aria-hidden="true">→</span></Link>
  </section>;
}

function CheckInStreak() {
  return <section className="pp-panel" aria-labelledby="pp-streak-heading">
    <div className="pp-head">
      <h2 id="pp-streak-heading" className="pp-heading">Daily check-in</h2>
      <p className="pp-muted">Open Fan Quest every day. The longer your streak, the more points.</p>
    </div>
    <ol className="pp-days">
      {CHECK_IN_POINTS.map((points, index) => {
        const state = index < TODAY ? "done" : index === TODAY ? "today" : "upcoming";
        return <li key={index} className="pp-day" data-state={state}>
          <span className="pp-day-points">{points} pts</span>
          <span className="pp-day-mark" aria-hidden="true">{state === "upcoming" ? "+" : "✓"}</span>
          <span className="pp-day-date">{dayLabel(index - TODAY)}</span>
          <span className="sr-only">{state === "upcoming" ? "Not yet" : "Checked in"}</span>
        </li>;
      })}
    </ol>
  </section>;
}

function EarnList({ team, signedIn }: { team: TeamId | null; signedIn: boolean }) {
  return <section className="pp-section" aria-labelledby="pp-earn-heading">
    <div className="pp-head">
      <h2 id="pp-earn-heading" className="pp-heading">Earn points</h2>
      <Link to="/challenges" className="pp-link">All challenges <span aria-hidden="true">→</span></Link>
    </div>
    <ul className="pp-earn-grid">
      {CHALLENGES.map((challenge) => <li key={challenge.id}>
        <Link to={signedIn ? ROUTES[challenge.id] : loginPath(ROUTES[challenge.id])} className="pp-earn">
          <span className="pp-earn-photo"><QuestPhoto team={team} kind={challenge.unlock === "pre_game" ? "match-center" : challenge.unlock === "short_break" ? "challenges" : "leaderboard"} alt="" /></span>
          <span className="pp-earn-copy">
            <span className="pp-earn-phase">{PHASE_LABEL[challenge.unlock]}</span>
            <strong>{challenge.title}</strong>
            <span className="pp-muted">{challenge.summary}</span>
          </span>
          <span className="pp-earn-points" aria-label={`Up to ${MAX_POINTS[challenge.id]} points`}>+{MAX_POINTS[challenge.id]}</span>
        </Link>
      </li>)}
    </ul>
  </section>;
}

function LevelsOverview({ points }: { points: number }) {
  const { index: current, next } = levelFor(points);
  return <section id="pp-levels" className="pp-section" aria-labelledby="pp-levels-heading">
    <div className="pp-head">
      <h2 id="pp-levels-heading" className="pp-heading">Discover the levels</h2>
      <p className="pp-muted">You have <b>{points}</b> points. {next ? `Collect ${next.from - points} more to reach ${next.name}.` : "You reached the top level."}</p>
    </div>
    <ol className="pp-level-grid">
      {LEVELS.map((level, index) => <li key={level.name} className="pp-level-tile" data-current={index === current || undefined} data-reached={index < current || undefined}>
        {index === current && <span className="pp-level-current">Your level</span>}
        <span className="pp-level-number" aria-hidden="true">{String(index + 1).padStart(2, "0")}</span>
        <strong className="display">{level.name}</strong>
        <span className="pp-level-from">{level.from ? `${level.from.toLocaleString("en-GB")} pts` : "New fan"}</span>
        <ul>{level.unlocks.map((unlock) => <li key={unlock}>{unlock}</li>)}</ul>
      </li>)}
    </ol>
  </section>;
}

export default function ProfilePointsPanel({ team, signedIn }: { team: TeamId | null; signedIn: boolean }) {
  return <div className="pp">
    <div className="pp-overview">
      <LevelCard points={EXAMPLE_POINTS} />
      <div className="pp-overview-side">
        <PointsCard points={EXAMPLE_POINTS} signedIn={signedIn} />
        <CheckInStreak />
      </div>
    </div>
    <EarnList team={team} signedIn={signedIn} />
    <LevelsOverview points={EXAMPLE_POINTS} />
    <p className="pp-note">Example points and levels · Saved progress coming soon</p>
  </div>;
}
