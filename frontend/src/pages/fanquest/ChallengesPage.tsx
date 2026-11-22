import { CHALLENGES, MAX_POINTS, type BreakPhase, type ChallengeId, type MatchPhase } from "../../lib/challengeCatalog";
import QuestPhoto, { type QuestPhotoKind } from "../../components/QuestPhoto";
import type { ChallengeNotification } from "../../components/FanQuestHeader";
import FanQuestLayout from "../../components/FanQuestLayout";
import QuestFooter from "../../components/QuestFooter";
import LeaderboardPage from "./LeaderboardPage";
import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { Link, Navigate, useLocation, useNavigate, useParams } from "react-router";
import { readFanProfile } from "../../lib/fanProfile";
import { useSignedIn } from "../../lib/useSignedIn";
import { useFanProgress, type FanProgress } from "../../lib/fanPoints";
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
/** Backend game codes of the rounds a fan answered (see PersonalProgress); predictions are scored apart. */
const GAME_CODES: Partial<Record<ChallengeId, string>> = { goal: "K1", tempo: "K2", rules: "K3", period: "L1", duel: "L2", chronicle: "L3" };
/** Three short steps per challenge, taken from the catalog's longer description. */
const RULES: Record<ChallengeId, [string, string, string]> = {
  predict: ["Predict the final score of each game.", "Change it as often as you like until puck drop.", "10 pts exact, 6 for the goal difference, 3 for the winner."],
  goal: ["A shot scene stops before the puck arrives.", "Call Goal or No goal.", `See what happened. Up to ${MAX_POINTS.goal} pts a round.`],
  tempo: ["Watch a shot without its speed.", "Set your guess between 60 and 180 km/h.", `The closer you are, the more points. Up to ${MAX_POINTS.tempo}.`],
  rules: ["One question about an ice hockey rule.", "Your first tap locks the answer.", `A short explanation follows. Up to ${MAX_POINTS.rules} pts.`],
  period: ["8–10 questions about the last period.", "Your first tap locks each answer.", `Every question shows the solution. Up to ${MAX_POINTS.period} pts.`],
  duel: ["Call five shot scenes in the break.", "Your points count for your team's average.", `Winning team and top fans at the end. Up to ${MAX_POINTS.duel} pts.`],
  chronicle: ["Goals and penalties come as cards without their time.", "Sort them from first to last.", `Points per card in place, a bonus for all. Up to ${MAX_POINTS.chronicle}.`],
};
const loginPath = (next: string) => `/register?mode=login&next=${encodeURIComponent(next)}`;

type Filter = "all" | MatchPhase;
const FILTERS: { id: Filter; label: string }[] = [
  { id: "all", label: "All" },
  { id: "pre_game", label: "Before the game" },
  { id: "short_break", label: "Short breaks" },
  { id: "intermission", label: "Intermissions" },
];

const WIDE = "(min-width: 1024px)";
function useWide(): boolean {
  return useSyncExternalStore(
    (onChange) => { const query = window.matchMedia(WIDE); query.addEventListener("change", onChange); return () => query.removeEventListener("change", onChange); },
    () => window.matchMedia(WIDE).matches,
    () => true,
  );
}

/** Points the fan earned in one challenge, or null when no round of it was answered yet. */
function earnedIn(progress: FanProgress | null, id: ChallengeId): number | null {
  const code = GAME_CODES[id];
  const moments = code ? progress?.moments.filter((moment) => moment.game_code === code) ?? [] : [];
  return moments.length ? moments.reduce((sum, moment) => sum + moment.points, 0) : null;
}

export default function ChallengesPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { challengeId } = useParams<{ challengeId: string }>();
  const [profile] = useState(readFanProfile);
  const signedIn = useSignedIn();
  const { progress } = useFanProgress();
  const wide = useWide();
  const [filter, setFilter] = useState<Filter>(() => location.state?.demoPhase === "intermission" ? "intermission" : "all");
  const [notification, setNotification] = useState<ChallengeNotification | null>(null);
  const ranking = !challengeId && new URLSearchParams(location.search).get("tab") === "leaderboard";
  const routeChallenge = CHALLENGES.find((item) => item.id === challengeId);
  const visible = CHALLENGES.filter((item) => filter === "all" || item.unlock === filter);
  // On wide screens the detail column always shows one challenge; phones open it as a sheet.
  const selected = routeChallenge ?? (wide ? visible[0] ?? CHALLENGES[0] : undefined);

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

  if (challengeId && !routeChallenge) return <Navigate to="/challenges" replace />;

  if (ranking) return <FanQuestLayout profile={profile} pageId="challenges" notification={notification}>
    <LeaderboardPage embedded />
    <QuestFooter />
  </FanQuestLayout>;

  return <FanQuestLayout profile={profile} pageId="challenges" notification={notification}>
    <div className="rd-page ch">
      <div className="ch-layout">
        <section className="ch-list-col" aria-labelledby="ch-title">
          <h1 id="ch-title" className="rd-title ch-title">Challenges</h1>
          {!signedIn && <p className="ch-auth">Log in to play and earn points. <Link className="rd-link" to={loginPath(location.pathname)}>Log in</Link> or <Link className="rd-link" to={`/register?next=${encodeURIComponent(location.pathname)}`}>sign up</Link></p>}
          <div className="ch-filters">
            <div className="ch-pills" role="group" aria-label="Show challenges">
              {FILTERS.map((item) => <button type="button" key={item.id} aria-pressed={filter === item.id} onClick={() => selectFilter(item.id)}>{item.label}</button>)}
            </div>
            <Link to="/profile?tab=knowledge" className="ch-level">Level: <strong>{profile.level}</strong></Link>
          </div>
          {(filter === "short_break" || filter === "intermission") && <p className="ch-demo-note">Demo: simulated {filter === "short_break" ? "short break" : "intermission"}. The bell shows what opens now.</p>}
          <ul className="ch-list">
            {visible.map((challenge, index) => {
              const earned = earnedIn(progress, challenge.id);
              const current = selected ? selected.id === challenge.id : index === 0;
              return <li key={challenge.id}>
                <Link
                  to={`/challenges/${challenge.id}`}
                  replace={wide}
                  className="ch-row"
                  data-played={earned != null || undefined}
                  data-current={current || undefined}
                  aria-current={selected?.id === challenge.id ? "true" : undefined}
                >
                  <span className="rd-row-main">
                    <span className="rd-row-title">{challenge.title}</span>
                    <span className="rd-row-meta">{earned != null ? `Played · ${earned} pts` : challenge.when}</span>
                  </span>
                  {earned != null
                    ? <svg className="ch-check" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" role="img" aria-label="Played"><circle cx="12" cy="12" r="9.5" /><path d="m8.5 12.2 2.4 2.3 4.6-4.8" /></svg>
                    : <span className="ch-plus" aria-label={`Up to ${MAX_POINTS[challenge.id]} points`}>+{MAX_POINTS[challenge.id]}</span>}
                </Link>
              </li>;
            })}
          </ul>
        </section>
        {wide && selected && <ChallengeDetail id={selected.id} team={profile.team} signedIn={signedIn} />}
      </div>
      {!wide && routeChallenge && <ChallengeSheet onClose={() => navigate("/challenges")}>
        <ChallengeDetail id={routeChallenge.id} team={profile.team} signedIn={signedIn} sheet />
      </ChallengeSheet>}
    </div>
    <QuestFooter />
  </FanQuestLayout>;
}

function ChallengeDetail({ id, team, signedIn, sheet = false }: { id: ChallengeId; team: ReturnType<typeof readFanProfile>["team"]; signedIn: boolean; sheet?: boolean }) {
  const challenge = CHALLENGES.find((item) => item.id === id)!;
  const route = GAME_ROUTES[id];
  return <section className="ch-detail" aria-labelledby="ch-detail-title">
    {!sheet && <div className="ch-preview"><QuestPhoto team={team} kind={CARD_PHOTOS[id]} alt="" /></div>}
    <div className="ch-detail-copy">
      <h2 id="ch-detail-title" className="rd-title ch-detail-title">{challenge.title}</h2>
      <ol className="ch-rules">{RULES[id].map((rule) => <li key={rule}>{rule}</li>)}</ol>
      {route
        ? <Link className="rd-btn ch-start" to={signedIn ? route : loginPath(route)}>{signedIn ? "Start" : "Log in to start"} <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6" /></svg></Link>
        : <p className="rd-row-meta">Coming soon. No rounds or points yet.</p>}
    </div>
  </section>;
}

/** Bottom sheet on phones: a modal dialog, closed by Escape, the handle or a tap outside. */
function ChallengeSheet({ onClose, children }: { onClose: () => void; children: ReactNode }) {
  const dialog = useRef<HTMLDialogElement>(null);
  // Live while the sheet is shown; leaving the page (Start, a tab) must not navigate back to the list.
  const live = useRef(false);
  useEffect(() => {
    live.current = true;
    const element = dialog.current;
    if (element && !element.open) element.showModal();
    return () => { live.current = false; };
  }, []);
  // Dismiss by routing back to the list, which unmounts the sheet; the dialog's own close event is
  // not relied on (it does not always fire before the route changes).
  const dismiss = () => { if (!live.current) return; live.current = false; onClose(); };
  return <dialog ref={dialog} className="ch-sheet" aria-labelledby="ch-detail-title" onCancel={dismiss} onClose={dismiss} onClick={(event) => {
    // Only a tap on the backdrop: the dialog's own padding is the dialog as well.
    const box = event.currentTarget.getBoundingClientRect();
    if (event.target === event.currentTarget && event.clientY < box.top) dismiss();
  }}>
    <button type="button" className="ch-sheet-handle" aria-label="Close" onClick={dismiss}><span aria-hidden="true" /></button>
    {children}
  </dialog>;
}
