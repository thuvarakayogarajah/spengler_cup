import { CHALLENGES, MAX_POINTS, PHASE_LABEL, WITHOUT_PREVIEW, type BreakPhase, type ChallengeId, type MatchPhase } from "../../lib/challengeCatalog";
import { CHALLENGE_PREVIEW_ENABLED } from "../../lib/challengePreview";
import QuestPhoto, { type QuestPhotoKind } from "../../components/QuestPhoto";
import type { ChallengeNotification } from "../../components/FanQuestHeader";
import FanQuestLayout from "../../components/FanQuestLayout";
import QuestFooter from "../../components/QuestFooter";
import LeaderboardPage from "./LeaderboardPage";
import { useState, type KeyboardEvent } from "react";
import { Link, Navigate, useLocation, useNavigate, useParams } from "react-router";
import { getFanTheme, readFanProfile } from "../../lib/fanProfile";
import { useSignedIn } from "../../lib/useSignedIn";
import "./ChallengesPage.css";

const GAME_ROUTES: Partial<Record<ChallengeId, string>> = {
  predict: "/challenges/predictions",
  goal: "/challenges/goal-or-not", tempo: "/challenges/tempo-check",
  rules: "/challenges/rule-flash",
  duel: "/challenges/fan-duel", chronicle: "/challenges/game-chronicle",
  period: "/challenges/period-quiz",
};
const CARD_PHOTOS: Record<ChallengeId, QuestPhotoKind> = {
  predict: "prediction", goal: "goal-or-not", tempo: "tempo-check", rules: "rule-flash", period: "period-quiz",
  duel: "fan-duel", chronicle: "game-chronicle",
};
const loginPath = (next: string) => `/register?mode=login&next=${encodeURIComponent(next)}`;

type Filter = "all" | MatchPhase | "admin";
const FILTERS: { id: Filter; label: string }[] = [
  { id: "all", label: "All" },
  { id: "pre_game", label: "Before the game" },
  { id: "short_break", label: "Short breaks" },
  { id: "intermission", label: "Intermissions" },
];

export default function ChallengesPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { challengeId } = useParams<{ challengeId: string }>();
  const [profile] = useState(readFanProfile);
  const signedIn = useSignedIn();
  const theme = getFanTheme(profile.team);
  const [filter, setFilter] = useState<Filter>(() => location.state?.demoPhase === "intermission" ? "intermission" : "all");
  const [notification, setNotification] = useState<ChallengeNotification | null>(null);
  const activeTab = new URLSearchParams(location.search).get("tab") === "leaderboard" ? "leaderboard" : "challenges";
  const selectedChallenge = CHALLENGES.find((item) => item.id === challengeId);
  const preview = filter === "admin";
  const visible = CHALLENGES.filter((item) => preview ? !WITHOUT_PREVIEW.includes(item.id) : filter === "all" || item.unlock === filter);
  const [featured, ...more] = visible;

  function handleTabKeys(event: KeyboardEvent<HTMLButtonElement>) {
    if (!["Home", "End", "ArrowRight", "ArrowLeft"].includes(event.key)) return;
    event.preventDefault();
    const next = event.key === "Home" ? "challenges" : event.key === "End" ? "leaderboard" : activeTab === "challenges" ? "leaderboard" : "challenges";
    navigate(next === "challenges" ? "/challenges" : "/challenges?tab=leaderboard");
    event.currentTarget.parentElement?.querySelectorAll<HTMLButtonElement>('[role="tab"]')[next === "challenges" ? 0 : 1]?.focus();
  }

  /** Choosing a break simulates that phase of a match: its challenges open and the bell announces them. */
  function selectFilter(next: Filter) {
    setFilter(next);
    if (next !== "short_break" && next !== "intermission") return;
    const phase: BreakPhase = next;
    setNotification((previous) => ({
      sequence: (previous?.sequence ?? 0) + 1,
      title: phase === "short_break" ? "Short break · Challenges open" : "Intermission · Challenges open",
      items: CHALLENGES.filter((item) => item.unlock === phase && GAME_ROUTES[item.id]).map((item) => {
        const route = GAME_ROUTES[item.id]!;
        return { id: item.id, title: item.title, description: item.summary, to: signedIn ? route : loginPath(route), phase };
      }),
    }));
  }

  function action(id: ChallengeId) {
    const route = preview ? `${GAME_ROUTES[id] ?? "/challenges/period-quiz"}?preview=1` : GAME_ROUTES[id];
    if (!route) return null;
    return { to: preview || signedIn ? route : loginPath(route), label: preview ? "Preview" : signedIn ? "Play challenge" : "Log in to play" };
  }

  if (challengeId && !selectedChallenge) return <Navigate to="/challenges" replace />;
  const featuredAction = featured ? action(featured.id) : null;

  return <FanQuestLayout profile={profile} pageId="challenges" notification={notification}>
    <div className="fanquest-body challenges-hub ch">
      <header className="ch-head">
        <div>
          <p className="ch-kicker">Spengler Cup 2026 · Fan Quest</p>
          <h1 className="display quest-page-title">{activeTab === "leaderboard" ? "Leaderboard" : "Challenges"}</h1>
          <p className="ch-lead">{activeTab === "leaderboard" ? "Every fan counts. Teams are ranked by average points per participating fan." : `Play in the breaks. Correct calls add points to ${profile.team ? `your ${theme.name} fan rank` : "your fan rank"}.`}</p>
        </div>
        <Link to="/profile?tab=points" className="ch-progress">
          <span><small>Challenges</small><strong>{CHALLENGES.length}</strong></span>
          <span><small>Your points</small><strong aria-label="Points not available yet">—</strong></span>
        </Link>
      </header>

      <div className="ch-tabs" role="tablist" aria-label="Challenge sections">
        {(["challenges", "leaderboard"] as const).map((tab) => <button type="button" key={tab} role="tab" id={`${tab}-tab`} aria-controls={`${tab}-panel`} aria-selected={activeTab === tab} tabIndex={activeTab === tab ? 0 : -1} onClick={() => navigate(tab === "challenges" ? "/challenges" : "/challenges?tab=leaderboard")} onKeyDown={handleTabKeys}>{tab === "challenges" ? "Challenges" : "Leaderboard"}</button>)}
      </div>

      {!selectedChallenge && <div id="leaderboard-panel" role="tabpanel" aria-labelledby="leaderboard-tab" hidden={activeTab !== "leaderboard"}><LeaderboardPage embedded /></div>}

      <div id="challenges-panel" role="tabpanel" aria-labelledby="challenges-tab" hidden={activeTab !== "challenges"}>
        {!signedIn && !preview && <section className="ch-auth" aria-label="Sign in to play">
          <p>Log in to play, earn points and support your team.</p>
          <div><Link className="ch-button" to={loginPath("/challenges")}>Log in</Link><Link className="ch-text-link" to="/register?next=%2Fchallenges">Sign up</Link></div>
        </section>}

        {selectedChallenge ? <section className="ch-preview">
          <span className="ch-tag">Coming soon</span>
          <h2 className="display">{selectedChallenge.title}</h2>
          <p>{selectedChallenge.detail}</p>
          <p>This challenge is in development. No rounds or points are available yet.</p>
          <Link to="/challenges" className="ch-button">Back to challenges</Link>
        </section> : <>
          <div className="ch-filters">
            <div className="ch-pills" role="group" aria-label="Show challenges">
              {FILTERS.map((item) => <button type="button" key={item.id} aria-pressed={filter === item.id} onClick={() => selectFilter(item.id)}>{item.label}</button>)}
              {CHALLENGE_PREVIEW_ENABLED && <button type="button" aria-pressed={preview} onClick={() => selectFilter("admin")}>Admin</button>}
            </div>
            <Link to="/profile?tab=knowledge" className="ch-level">Level · <strong>{profile.level}</strong></Link>
          </div>
          {(filter === "short_break" || filter === "intermission") && <p className="ch-demo-note">Simulated {filter === "short_break" ? "short break" : "intermission"} · Demo. The bell shows what opens now.</p>}
          {preview && <p className="ch-demo-note">Isolated preview · No login, saved answers or rankings.</p>}

          {featured && <article className="ch-featured" aria-labelledby="featured-title">
            <div className="ch-featured-photo">
              <QuestPhoto team={profile.team} kind={CARD_PHOTOS[featured.id]} alt="" />
              <span className="ch-tag">{PHASE_LABEL[featured.unlock]}</span>
              <span className="ch-points">Up to {MAX_POINTS[featured.id]} pts</span>
            </div>
            <div className="ch-featured-copy">
              <p className="ch-meta"><span>{featured.kicker.toLowerCase()}</span><span>{featured.duration}</span></p>
              <h2 id="featured-title" className="display">{featured.title}</h2>
              <p className="ch-featured-summary">{featured.summary}</p>
              <p className="ch-featured-detail">{featured.detail}</p>
              {featuredAction && <Link className="ch-button ch-button-wide" to={featuredAction.to}>{featuredAction.label} <span aria-hidden="true">→</span></Link>}
            </div>
          </article>}

          {more.length > 0 && <section className="ch-more" aria-labelledby="more-title">
            <div className="ch-more-head"><h2 id="more-title" className="ch-section-title">More challenges</h2><span>{more.length} more</span></div>
            <div className="ch-grid">
              {more.map((challenge) => {
                const go = action(challenge.id);
                return <article key={challenge.id} className="ch-card">
                  <div className="ch-card-photo"><QuestPhoto team={profile.team} kind={CARD_PHOTOS[challenge.id]} alt="" /><span className="ch-points">Up to {MAX_POINTS[challenge.id]} pts</span></div>
                  <div className="ch-card-body">
                  <p className="ch-meta"><span>{PHASE_LABEL[challenge.unlock]}</span><span>{challenge.duration}</span></p>
                  <h3 className="display">{challenge.title}</h3>
                  <p className="ch-card-summary">{challenge.summary}</p>
                  {go ? <Link className="ch-card-link" to={go.to} aria-label={`${go.label}: ${challenge.title}`}>{go.label} <span aria-hidden="true">→</span></Link> : <span className="ch-card-link ch-card-link-muted">Coming soon</span>}
                  </div>
                </article>;
              })}
            </div>
          </section>}
        </>}
      </div>
      <QuestFooter />
    </div>
  </FanQuestLayout>;
}
