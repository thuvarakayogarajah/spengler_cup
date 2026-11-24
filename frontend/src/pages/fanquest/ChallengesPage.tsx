import { CHALLENGES, MAX_POINTS, PHASE_LABEL, type BreakPhase, type ChallengeId, type MatchPhase } from "../../lib/challengeCatalog";
import QuestPhoto, { type QuestPhotoKind } from "../../components/QuestPhoto";
import type { ChallengeNotification } from "../../components/FanQuestHeader";
import FanQuestLayout from "../../components/FanQuestLayout";
import QuestFooter from "../../components/QuestFooter";
import LeaderboardPage from "./LeaderboardPage";
import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent } from "react";
import { Link, Navigate, useLocation, useNavigate, useParams } from "react-router";
import { getFanTheme, readFanProfile } from "../../lib/fanProfile";
import { useSignedIn } from "../../lib/useSignedIn";
import { useFanProgress } from "../../lib/fanPoints";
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

type Filter = "all" | MatchPhase;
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
  const { progress } = useFanProgress();
  const theme = getFanTheme(profile.team);
  const [filter, setFilter] = useState<Filter>(() => location.state?.demoPhase === "intermission" ? "intermission" : "all");
  const [notification, setNotification] = useState<ChallengeNotification | null>(null);
  const activeTab = new URLSearchParams(location.search).get("tab") === "leaderboard" ? "leaderboard" : "challenges";
  const selectedChallenge = CHALLENGES.find((item) => item.id === challengeId);
  const visible = CHALLENGES.filter((item) => filter === "all" || item.unlock === filter);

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
    const route = GAME_ROUTES[id];
    if (!route) return null;
    return { to: signedIn ? route : loginPath(route), label: signedIn ? "Play challenge" : "Log in to play" };
  }

  if (challengeId && !selectedChallenge) return <Navigate to="/challenges" replace />;

  return <FanQuestLayout profile={profile} pageId="challenges" notification={notification}>
    <div className="fanquest-body challenges-hub ch">
      <header className="ch-head">
        <div>
          <h1 className="display quest-page-title">{activeTab === "leaderboard" ? "Leaderboard" : "Challenges"}</h1>
          <p className="ch-lead">{activeTab === "leaderboard" ? "Every fan counts. Teams are ranked by average points per participating fan." : `Play in the breaks. Correct calls add points to ${profile.team ? `your ${theme.name} fan rank` : "your fan rank"}.`}</p>
        </div>
        <Link to="/profile?tab=team" className="ch-progress">
          <span><small>Challenges</small><strong>{CHALLENGES.length}</strong></span>
          <span><small>Your points</small>{signedIn && progress ? <strong>{progress.total_points}</strong> : <strong aria-label={signedIn ? "Loading your points" : "Log in to see your points"}>—</strong>}</span>
        </Link>
      </header>

      <div className="ch-tabs" role="tablist" aria-label="Challenge sections">
        {(["challenges", "leaderboard"] as const).map((tab) => <button type="button" key={tab} role="tab" id={`${tab}-tab`} aria-controls={`${tab}-panel`} aria-selected={activeTab === tab} tabIndex={activeTab === tab ? 0 : -1} onClick={() => navigate(tab === "challenges" ? "/challenges" : "/challenges?tab=leaderboard")} onKeyDown={handleTabKeys}>{tab === "challenges" ? "Challenges" : "Leaderboard"}</button>)}
      </div>

      {!selectedChallenge && <div id="leaderboard-panel" role="tabpanel" aria-labelledby="leaderboard-tab" hidden={activeTab !== "leaderboard"}><LeaderboardPage embedded /></div>}

      <div id="challenges-panel" role="tabpanel" aria-labelledby="challenges-tab" hidden={activeTab !== "challenges"}>
        {!signedIn && <section className="ch-auth" aria-label="Sign in to play">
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
            </div>
            <Link to="/profile?tab=knowledge" className="ch-level">Level · <strong>{profile.level}</strong></Link>
          </div>
          {(filter === "short_break" || filter === "intermission") && <p className="ch-demo-note">Simulated {filter === "short_break" ? "short break" : "intermission"} · Demo. The bell shows what opens now.</p>}

          {/* key: a new filter starts the row at its first game. */}
          {visible.length > 0 && <ChallengeCarousel key={filter} challenges={visible} team={profile.team} action={action} />}
        </>}
      </div>
      <QuestFooter />
    </div>
  </FanQuestLayout>;
}

type Challenge = (typeof CHALLENGES)[number];

/** How long each game stays before the row moves on by itself. */
const AUTO_MS = 6000;
const reducedMotion = () => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;

/**
 * The games as one row of big cards: swipe on a phone, arrows on a laptop, dots for where you are.
 * The row scrolls natively with scroll snap, so touch, trackpad and keyboard all work. It moves on
 * by itself every AUTO_MS, and holds while a fan points at it, touches it, has focus in it or the
 * tab is hidden; a button pauses it for good (paused from the start with reduced motion).
 */
function ChallengeCarousel({ challenges, team, action }: {
  challenges: Challenge[];
  team: Parameters<typeof QuestPhoto>[0]["team"];
  action: (id: ChallengeId) => { to: string; label: string } | null;
}) {
  const track = useRef<HTMLDivElement>(null);
  const frame = useRef(0);
  const [current, setCurrent] = useState(0);
  const [paused, setPaused] = useState(reducedMotion);
  const [pointing, setPointing] = useState(false);
  const [focused, setFocused] = useState(false);
  const [hidden, setHidden] = useState(() => document.hidden);
  const running = !paused && !pointing && !focused && !hidden && challenges.length > 1;

  // The slide whose centre is nearest the centre of the row is the current one.
  function onScroll() {
    window.cancelAnimationFrame(frame.current);
    frame.current = window.requestAnimationFrame(() => {
      const row = track.current;
      if (!row) return;
      const middle = row.scrollLeft + row.clientWidth / 2;
      let nearest = 0;
      [...row.children].forEach((slide, index) => {
        const box = slide as HTMLElement;
        const best = row.children[nearest] as HTMLElement;
        if (Math.abs(box.offsetLeft + box.offsetWidth / 2 - middle) < Math.abs(best.offsetLeft + best.offsetWidth / 2 - middle)) nearest = index;
      });
      setCurrent(nearest);
    });
  }
  useEffect(() => () => window.cancelAnimationFrame(frame.current), []);

  useEffect(() => {
    const onVisibility = () => setHidden(document.hidden);
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, []);

  // A fresh timer for every card; after the last game the row starts over.
  useEffect(() => {
    if (!running) return;
    const timer = window.setTimeout(() => show((current + 1) % challenges.length), AUTO_MS);
    return () => window.clearTimeout(timer);
    // show only reads the row; the timer depends on where it is and whether it may run.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [current, running, challenges.length]);

  function show(index: number) {
    const row = track.current;
    const slide = row?.children[Math.max(0, Math.min(challenges.length - 1, index))] as HTMLElement | undefined;
    if (!row || !slide) return;
    const smooth = !reducedMotion();
    row.scrollTo({ left: slide.offsetLeft - (row.clientWidth - slide.offsetWidth) / 2, behavior: smooth ? "smooth" : "auto" });
  }

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") return;
    event.preventDefault();
    show(current + (event.key === "ArrowRight" ? 1 : -1));
  }

  return <section
    className="ch-carousel"
    aria-roledescription="carousel"
    aria-label="Challenges"
    data-running={running || undefined}
    style={{ "--ch-auto": `${AUTO_MS}ms` } as CSSProperties}
    onPointerEnter={(event) => { if (event.pointerType === "mouse") setPointing(true); }}
    onPointerLeave={(event) => { if (event.pointerType === "mouse") setPointing(false); }}
    onTouchStart={() => setPointing(true)}
    onTouchEnd={() => setPointing(false)}
    onFocus={(event) => { if (event.target.matches(":focus-visible")) setFocused(true); }}
    onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setFocused(false); }}
  >
    <div ref={track} className="ch-carousel-track" onScroll={onScroll} onKeyDown={onKeyDown}>
      {challenges.map((challenge, index) => {
        const go = action(challenge.id);
        return <article key={challenge.id} className="ch-featured ch-slide" role="group" aria-roledescription="slide" aria-label={`${index + 1} of ${challenges.length}: ${challenge.title}`} data-current={index === current || undefined} onClick={index === current ? undefined : () => show(index)}>
          <div className="ch-featured-photo">
            <QuestPhoto team={team} kind={CARD_PHOTOS[challenge.id]} alt="" />
            <span className="ch-tag">{PHASE_LABEL[challenge.unlock]}</span>
            <span className="ch-points">{MAX_POINTS[challenge.id] ? `Up to ${MAX_POINTS[challenge.id]} pts` : "No points · just instinct"}</span>
          </div>
          <div className="ch-featured-copy">
            <p className="ch-meta"><span>{challenge.kicker.toLowerCase()}</span><span>{challenge.duration}</span></p>
            <h2 className="display">{challenge.title}</h2>
            <p className="ch-featured-summary">{challenge.summary}</p>
            {go ? <Link className="ch-button ch-button-wide" to={go.to} tabIndex={index === current ? 0 : -1}>{go.label} <span aria-hidden="true">→</span></Link>
              : <span className="ch-card-link ch-card-link-muted">Coming soon</span>}
          </div>
        </article>;
      })}
    </div>
    {challenges.length > 1 && <div className="ch-carousel-nav">
      <button type="button" className="ch-carousel-arrow" onClick={() => show(current - 1)} disabled={current === 0} aria-label="Previous challenge">←</button>
      <div className="ch-dots">
        {challenges.map((challenge, index) => <button type="button" key={challenge.id} aria-label={`Show ${challenge.title}`} aria-current={index === current || undefined} onClick={() => show(index)}><span /></button>)}
      </div>
      <button type="button" className="ch-carousel-arrow" onClick={() => show(current + 1)} disabled={current === challenges.length - 1} aria-label="Next challenge">→</button>
      <button type="button" className="ch-carousel-pause" onClick={() => setPaused((value) => !value)} aria-label={paused ? "Play the challenges by themselves" : "Pause the challenges"} aria-pressed={paused}>
        {paused
          ? <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M7 4.5v15l12-7.5z" fill="currentColor" /></svg>
          : <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M6.5 4.5h4v15h-4zM13.5 4.5h4v15h-4z" fill="currentColor" /></svg>}
      </button>
    </div>}
  </section>;
}
