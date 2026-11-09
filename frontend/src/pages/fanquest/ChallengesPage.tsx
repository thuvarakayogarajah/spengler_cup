import { CHALLENGES, PHASE_LABEL, WITHOUT_PREVIEW, type BreakPhase, type ChallengeId } from "../../lib/challengeCatalog";
import { CHALLENGE_PREVIEW_ENABLED } from "../../lib/challengePreview";
import QuestPhoto, { type QuestPhotoKind } from "../../components/QuestPhoto";
import type { ChallengeNotification } from "../../components/FanQuestHeader";
import FanQuestLayout from "../../components/FanQuestLayout";
import QuestFooter from "../../components/QuestFooter";
import LeaderboardPage from "./LeaderboardPage";
import { useState, type KeyboardEvent } from "react";
import { Link, Navigate, useLocation, useNavigate, useParams } from "react-router";
import { getFanTheme, readFanProfile, type TeamId } from "../../lib/fanProfile";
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

function ChallengePhoto({ team, id }: { team: TeamId | null; id: ChallengeId }) {
  return <QuestPhoto team={team} kind={CARD_PHOTOS[id]} alt="" />;
}

export default function ChallengesPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { challengeId } = useParams<{ challengeId: string }>();
  const [profile] = useState(readFanProfile);
  const signedIn = useSignedIn();
  const theme = getFanTheme(profile.team);
  const [mode, setMode] = useState<"all" | "break" | "admin">("all");
  const [phase, setPhase] = useState<BreakPhase>(() => location.state?.demoPhase === "intermission" ? "intermission" : "short_break");
  const [notification, setNotification] = useState<ChallengeNotification | null>(null);
  const activeTab = new URLSearchParams(location.search).get("tab") === "leaderboard" ? "leaderboard" : "challenges";
  const selectedChallenge = CHALLENGES.find((item) => item.id === challengeId);
  const headerPose = activeTab === "leaderboard" ? 6 : 3;
  const headerFallback = `/images/mascots/cup_mascot${headerPose}.png`;
  const visibleChallenges = CHALLENGES.filter((item) => (mode !== "break" || item.unlock === phase) && (mode !== "admin" || !WITHOUT_PREVIEW.includes(item.id)));

  function handleTabKeys(event: KeyboardEvent<HTMLButtonElement>) {
    if (!["Home", "End", "ArrowRight", "ArrowLeft"].includes(event.key)) return;
    event.preventDefault();
    const next = event.key === "Home" ? "challenges" : event.key === "End" ? "leaderboard" : activeTab === "challenges" ? "leaderboard" : "challenges";
    navigate(next === "challenges" ? "/challenges" : "/challenges?tab=leaderboard");
    event.currentTarget.parentElement?.querySelectorAll<HTMLButtonElement>('[role="tab"]')[next === "challenges" ? 0 : 1]?.focus();
  }

  function selectPhase(next: BreakPhase) {
    setPhase(next);
    setNotification((previous) => ({
      sequence: (previous?.sequence ?? 0) + 1,
      title: next === "short_break" ? "Short break · Challenges open" : "Intermission · Challenges open",
      items: CHALLENGES.filter((item) => item.unlock === next && GAME_ROUTES[item.id]).map((item) => {
        const route = GAME_ROUTES[item.id]!;
        return { id: item.id, title: item.title, description: item.summary, to: signedIn ? route : loginPath(route), phase: next };
      }),
    }));
  }

  if (challengeId && !selectedChallenge) return <Navigate to="/challenges" replace />;

  return <FanQuestLayout profile={profile} pageId="challenges" notification={notification}>
    <div className="fanquest-body challenges-hub">
      <div className={`challenges-heading ${activeTab === "leaderboard" ? "challenges-heading-leaderboard" : ""}`}>
        <h1 className="display quest-page-title">{activeTab === "leaderboard" ? <>Every fan <span>counts.</span></> : <>Play. <span>Predict.</span> Earn.</>}</h1>
        <img src={`/images/mascots/${profile.team ?? "cup"}_mascot${headerPose}.png`} alt={`Hitsch, ${profile.team ? theme.name : "Spengler Cup"} mascot`} onError={(event) => { if (!event.currentTarget.src.endsWith(headerFallback)) event.currentTarget.src = headerFallback; }} />
      </div>
      <div className="challenge-tabs" role="tablist" aria-label="Challenge sections">
        {(["challenges", "leaderboard"] as const).map((tab) => <button type="button" key={tab} role="tab" id={`${tab}-tab`} aria-controls={`${tab}-panel`} aria-selected={activeTab === tab} tabIndex={activeTab === tab ? 0 : -1} onClick={() => navigate(tab === "challenges" ? "/challenges" : "/challenges?tab=leaderboard")} onKeyDown={handleTabKeys}>{tab}</button>)}
      </div>
      {!selectedChallenge && <div id="leaderboard-panel" role="tabpanel" aria-labelledby="leaderboard-tab" hidden={activeTab !== "leaderboard"}><LeaderboardPage embedded /></div>}
      <div id="challenges-panel" role="tabpanel" aria-labelledby="challenges-tab" hidden={activeTab !== "challenges"}>
        {!signedIn && mode !== "admin" && <section className="challenge-auth-band" aria-label="Sign in to play">
          <p>Log in to play, earn points and support your team.</p>
          <div><Link className="challenge-play" to={loginPath("/challenges")}>Log in</Link><Link className="challenge-signup" to="/register?next=%2Fchallenges">Sign up</Link></div>
        </section>}
        {selectedChallenge ? <section className="challenge-preview">
          <p className="challenge-kicker">Coming soon</p>
          <h2 className="display">{selectedChallenge.title}</h2>
          <p>{selectedChallenge.detail}</p>
          <p>This challenge is in development. No rounds or points are available yet.</p>
          <Link to="/challenges" className="challenge-play">Back to challenges</Link>
        </section> : <>
          <div className="challenge-mode-bar">
            <div className="challenge-mode-buttons" role="group" aria-label="Challenge mode">
              <button type="button" aria-pressed={mode === "all"} onClick={() => setMode("all")}>All challenges</button>
              <button type="button" aria-pressed={mode === "break"} onClick={() => setMode("break")}>Break mode</button>
              {CHALLENGE_PREVIEW_ENABLED && <button type="button" aria-pressed={mode === "admin"} onClick={() => setMode("admin")}>Admin Mode</button>}
            </div>
            <p>{mode === "admin" ? "Isolated preview · No login, saved answers or rankings" : mode === "all" ? "Quick calls for short breaks. Bigger games between periods." : "Choose a break to explore its challenges · Demo"}</p>
          </div>
          {mode === "break" && <div className="challenge-phase-buttons" role="group" aria-label="Simulated match break">
            <button type="button" aria-pressed={phase === "short_break"} onClick={() => selectPhase("short_break")}>Short break</button>
            <button type="button" aria-pressed={phase === "intermission"} onClick={() => selectPhase("intermission")}>Intermission</button>
          </div>}
          {mode === "break" && <p className="challenge-break-caption">Pause the game. Start the quest.</p>}
          <section className="challenge-photo-grid" aria-label="Choose a challenge">
            {visibleChallenges.map((challenge, index) => {
              const route = mode === "admin" ? `${GAME_ROUTES[challenge.id] ?? "/challenges/period-quiz"}?preview=1` : GAME_ROUTES[challenge.id];
              return <article key={challenge.id} data-challenge={challenge.id} data-phase={challenge.unlock} data-phase-count={visibleChallenges.filter((item) => item.unlock === challenge.unlock).length} data-phase-start={index === 0 || visibleChallenges[index - 1].unlock !== challenge.unlock || undefined} className={`challenge-photo-card ${challenge.unlock === "short_break" ? "challenge-photo-card-wide" : ""}`}>
                <ChallengePhoto team={profile.team} id={challenge.id} />
                <div className="challenge-photo-content">
                  <span className="challenge-kicker">{PHASE_LABEL[challenge.unlock]}</span>
                  <h2 className="display">{challenge.title}</h2>
                  <p>{challenge.summary}</p>
                  {route ? <Link className="challenge-play" to={mode === "admin" || signedIn ? route : loginPath(route)} aria-label={`${mode === "admin" ? "Preview" : signedIn ? "Play" : "Log in to play"} ${challenge.title}`}>{mode === "admin" ? "Preview" : signedIn ? "Play" : "Log in to play"}</Link> : <Link className="challenge-coming-soon" to="/challenges/period">Coming soon <span aria-hidden="true">↗</span></Link>}
                </div>
              </article>;
            })}
          </section>
        </>}
      </div>
      <QuestFooter />
    </div>
  </FanQuestLayout>;
}
