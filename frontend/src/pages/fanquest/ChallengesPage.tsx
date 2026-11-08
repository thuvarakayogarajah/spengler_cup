import { FillText } from "../../components/Motion";
import type { ChallengeNotification } from "../../components/FanQuestHeader";
import FanQuestLayout from "../../components/FanQuestLayout";
import InfoQuest from "../../components/InfoQuest";
import LeaderboardPage from "./LeaderboardPage";
import "./ChallengesPage.css";
import { useState, type KeyboardEvent, type ReactNode } from "react";
import { Navigate, useLocation, useNavigate, useParams } from "react-router";
import { CUP_LOGO, getFanTheme, readFanProfile } from "../../lib/fanProfile";

const CHALLENGE_CUP_MASCOT = "/images/mascots/cup_mascot3.png";

// Hitsch Fan Quest — Challenges Hub (frontend demo)
// 2025 match data is intended for replay; the 2026 live version needs real triggers.
// No real match clock, account verification, or points calculation is implemented here.

type MatchPhase = "playing" | "short_break" | "intermission" | "finished";
type ChallengeId = "goal" | "tempo" | "rules" | "period" | "duel" | "chronicle";
type ChallengeStatus = "available" | "upcoming" | "closed" | "completed";
type IconName =
  | "home" | "trophy" | "chart" | "users" | "brain" | "info" | "bell"
  | "clock" | "target" | "lock" | "check" | "arrow" | "bolt" | "eye"
  | "sliders" | "shield" | "sparkles" | "chevron" | "user";

const CHALLENGES: {
  id: ChallengeId;
  title: string;
  kicker: string;
  summary: string;
  icon: IconName;
  unlock: MatchPhase;
  when: string;
  duration: string;
  detail: string;
}[] = [
  {
    id: "goal",
    title: "Goal or Not?",
    kicker: "QUICK CHALLENGE",
    summary: "See a shot situation. Predict whether the puck goes in.",
    icon: "target",
    unlock: "short_break",
    when: "Short breaks",
    duration: "30–90 sec concept",
    detail: "A shot scene is displayed on an ice rink. Choose Goal or No Goal, then discover the result and why the moment mattered.",
  },
  {
    id: "tempo",
    title: "Tempo Check",
    kicker: "QUICK CHALLENGE",
    summary: "Watch a shot. Guess how fast the puck flew.",
    icon: "bolt",
    unlock: "short_break",
    when: "Short breaks",
    duration: "30–90 sec concept",
    detail: "A shot is shown without its speed. Set your guess on a slider from 60 to 180 km/h, then see the real speed. The closer you are, the more points you earn.",
  },
  {
    id: "rules",
    title: "Rule Flash",
    kicker: "QUICK CHALLENGE",
    summary: "One quick question about an ice hockey rule.",
    icon: "shield",
    unlock: "short_break",
    when: "Short breaks",
    duration: "1 question",
    detail: "A rule question with four answers and no clock. Your first tap locks the answer, then a sentence or two explains the rule. Beginners get the basics; experts get finer points like the Coach's Challenge.",
  },
  {
    id: "period",
    title: "Period Quiz",
    kicker: "INTERMISSION QUIZ",
    summary: "How well did you follow the last period?",
    icon: "brain",
    unlock: "intermission",
    when: "Intermissions",
    duration: "8–10 questions",
    detail: "Answer questions about the period that just ended. Your first tap locks the answer, and every question shows the solution with a short explanation. Beginners get goals, shots and penalties; experts also get xG and team strength.",
  },
  {
    id: "duel",
    title: "Fan Duel",
    kicker: "INTERMISSION QUIZ",
    summary: "Call five shot scenes and play for your team.",
    icon: "trophy",
    unlock: "intermission",
    when: "Intermissions",
    duration: "5 scenes",
    detail: "Five shot scenes during the break. Your points go into your team's average, so the team with the most fans doesn't win automatically. At the end of the break: winning team, top player and the top 20 of each team.",
  },
  {
    id: "chronicle",
    title: "Game Chronicle",
    kicker: "INTERMISSION QUIZ",
    summary: "Put the goals and penalties back in the right order.",
    icon: "clock",
    unlock: "intermission",
    when: "Intermissions",
    duration: "2–5 cards",
    detail: "Goals and penalties from the periods that have ended, as cards without their time. Sort them from first to last, then see the period and clock of each one. Points for every card in the right place, a bonus for a perfect order. Beginners only decide which of two moments came first.",
  },
];

// Challenges with a real game page; the others only have a preview.
const GAME_ROUTES: Partial<Record<ChallengeId, string>> = {
  goal: "/challenges/goal-or-not",
  tempo: "/challenges/tempo-check",
  rules: "/challenges/rule-flash",
  period: "/challenges/period-quiz",
  duel: "/challenges/fan-duel",
  chronicle: "/challenges/game-chronicle",
};

function challengeRoute(id: ChallengeId): string {
  return GAME_ROUTES[id] ?? `/challenges/${id}`;
}

function Icon({ name, size = 22 }: { name: IconName; size?: number }) {
  const artwork: Record<IconName, ReactNode> = {
    home: <><path d="m3 11 9-8 9 8" /><path d="M5 10v11h14V10M9 21v-7h6v7" /></>,
    trophy: <><path d="M8 4h8v7a4 4 0 0 1-8 0V4Z" /><path d="M8 6H4v3a4 4 0 0 0 4 4M16 6h4v3a4 4 0 0 1-4 4M12 15v5M8 22h8" /></>,
    chart: <><path d="M4 20v-7h3v7M10 20V9h3v11M16 20V4h3v16" /></>,
    users: <><circle cx="9" cy="8" r="3" /><path d="M3 21v-2a6 6 0 0 1 12 0v2M17 5a3 3 0 0 1 0 6M18 14a5 5 0 0 1 3 5v2" /></>,
    user: <><circle cx="12" cy="8" r="4" /><path d="M5 21v-2a7 7 0 0 1 14 0v2" /></>,
    brain: <><path d="M12 18V5a3 3 0 0 0-5.7-1.3A4 4 0 0 0 4 10a4 4 0 0 0 1 7.6A3.5 3.5 0 0 0 12 18ZM12 18V5a3 3 0 0 1 5.7-1.3A4 4 0 0 1 20 10a4 4 0 0 1-1 7.6A3.5 3.5 0 0 1 12 18Z" /></>,
    info: <><circle cx="12" cy="12" r="9" /><path d="M12 11v5M12 7h.01" /></>,
    bell: <><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4" /></>,
    clock: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>,
    target: <><circle cx="12" cy="12" r="9" /><circle cx="12" cy="12" r="5" /><circle cx="12" cy="12" r="1" /></>,
    lock: <><rect x="5" y="10" width="14" height="11" rx="2" /><path d="M8 10V7a4 4 0 0 1 8 0v3" /></>,
    check: <path d="m5 12 4 4L19 6" />,
    arrow: <><path d="M4 12h16m-6-6 6 6-6 6" /></>,
    bolt: <path d="m13 2-9 12h7l-1 8 10-12h-7l0-8Z" />,
    eye: <><path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12Z" /><circle cx="12" cy="12" r="3" /></>,
    sliders: <><path d="M4 6h16M4 12h16M4 18h16" /><circle cx="8" cy="6" r="2" fill="currentColor" stroke="none" /><circle cx="16" cy="12" r="2" fill="currentColor" stroke="none" /><circle cx="10" cy="18" r="2" fill="currentColor" stroke="none" /></>,
    shield: <><path d="M12 2 4 5v6c0 5 3.5 8.5 8 11 4.5-2.5 8-6 8-11V5l-8-3Z" /><path d="m8 12 3 3 5-6" /></>,
    sparkles: <><path d="m12 2 2 7 7 3-7 2-2 8-2-8-7-2 7-3 2-7Z" /></>,
    chevron: <path d="m9 18 6-6-6-6" />,
  };
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {artwork[name]}
    </svg>
  );
}

function statusLabel(status: ChallengeStatus) {
  switch (status) {
    case "available": return "Available now";
    case "completed": return "Completed · demo";
    case "closed": return "Window closed";
    default: return "Locked";
  }
}

export default function ChallengesPage() {
  const navigate = useNavigate();
  const { challengeId } = useParams<{ challengeId: string }>();
  const [profile] = useState(readFanProfile);
  const location = useLocation();
  const [phase, setPhase] = useState<MatchPhase>(() => location.state?.demoPhase === "short_break" ? "short_break" : "playing");
  const [notification, setNotification] = useState<ChallengeNotification | null>(null);
  const [completed, setCompleted] = useState<ChallengeId[]>([]);
  const [notice, setNotice] = useState("");

  const activeTab = new URLSearchParams(location.search).get("tab") === "leaderboard" ? "leaderboard" : "challenges";
  const selectedTeam = profile.team;
  const theme = getFanTheme(selectedTeam);

  const selectedChallenge = CHALLENGES.find((item) => item.id === challengeId);

  function handleSectionTabKeyDown(event: KeyboardEvent<HTMLButtonElement>) {
    const tabs = ["challenges", "leaderboard"] as const;
    const current = tabs.indexOf(activeTab);
    const next = event.key === "Home" ? 0 : event.key === "End" ? 1
      : event.key === "ArrowRight" ? (current + 1) % 2
      : event.key === "ArrowLeft" ? (current + 1) % 2 : null;
    if (next == null) return;
    event.preventDefault();
    navigate(tabs[next] === "leaderboard" ? "/challenges?tab=leaderboard" : "/challenges");
    event.currentTarget.parentElement?.querySelectorAll<HTMLButtonElement>('[role="tab"]')[next]?.focus();
  }

  function selectPhase(next: MatchPhase) {
    setPhase(next);
    const available = CHALLENGES.filter((item) => item.unlock === next && !completed.includes(item.id));
    if (!available.length) { setNotification(null); return; }
    setNotification((previous) => ({
      sequence: (previous?.sequence ?? 0) + 1,
      title: next === "short_break" ? "Short break · Quick challenge open" : "Intermission · Quizzes open",
      items: available.map((item) => ({
        id: item.id, title: item.title, description: item.kicker,
        to: challengeRoute(item.id),
        phase: next,
      })),
    }));
  }

  function getStatus(id: ChallengeId, unlock: MatchPhase): ChallengeStatus {
    if (completed.includes(id)) return "completed";
    if (phase === unlock) return "available";
    if (phase === "finished") return "closed";
    return "upcoming";
  }

  if (challengeId && !selectedChallenge) return <Navigate to="/challenges" replace />;

  return (
    <FanQuestLayout profile={profile} pageId="challenges" pageTitle="Challenges" notification={notification}>
        <div className="fanquest-body stagger mx-auto max-w-[1180px]">
          {!selectedChallenge && (<>
              <div className="challenge-tabs" role="tablist" aria-label="Challenge sections">
                <button type="button" role="tab" id="challenges-tab" aria-controls="challenges-panel" aria-selected={activeTab === "challenges"} tabIndex={activeTab === "challenges" ? 0 : -1} onClick={() => navigate("/challenges")} onKeyDown={handleSectionTabKeyDown}>Challenges</button>
                <button type="button" role="tab" id="leaderboard-tab" aria-controls="leaderboard-panel" aria-selected={activeTab === "leaderboard"} tabIndex={activeTab === "leaderboard" ? 0 : -1} onClick={() => navigate("/challenges?tab=leaderboard")} onKeyDown={handleSectionTabKeyDown}>Leaderboard</button>
              </div>
            </>)}

          {!selectedChallenge && (
            <div id="leaderboard-panel" role="tabpanel" aria-labelledby="leaderboard-tab" hidden={activeTab !== "leaderboard"}>
              <LeaderboardPage embedded />
            </div>
          )}

          {!selectedChallenge && (
            <div id="challenges-panel" role="tabpanel" aria-labelledby="challenges-tab" hidden={activeTab !== "challenges"}>
              <div className="mb-5 grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3 sm:items-center">
            <div className="min-w-0">
              <p className="tag text-[var(--accent-soft)] sm:text-sm">Your next challenge awaits</p>
              <h2 className="fanquest-page-title display mt-1 text-2xl sm:text-4xl"><span>Play.</span>{" "}<FillText outline>Predict.</FillText>{" "}<span className="headline-accent">Earn.</span></h2>
              <p className="mt-2 text-base text-paper/75">Short games for hockey breaks. Bigger rounds for intermissions.</p>
            </div>
            <div className="fan-glass flex w-28 flex-col items-center gap-1 rounded-md border border-white/15 bg-[var(--surface)] px-2 py-2 text-center sm:w-auto sm:flex-row sm:gap-2 sm:px-3 sm:text-left">
              <img src={selectedTeam ? `/images/logos/${selectedTeam}_logo.png` : CUP_LOGO} alt="" className="h-8 w-8 shrink-0 object-contain sm:h-10 sm:w-10" />
              <div className="min-w-0"><p className="text-xs text-paper/75 sm:text-sm">{selectedTeam ? "Playing for" : "Neutral mode"}</p><p className="max-w-[160px] text-sm font-bold leading-snug break-words sm:text-base">{theme.name}</p></div>
            </div>
          </div>

          {/* Mascot always to the right, even on narrower layouts */}
          <section className="fan-glass grid min-h-[215px] grid-cols-[minmax(0,1fr)_minmax(95px,31%)] items-center overflow-hidden rounded-md border border-white/15 bg-[var(--surface)] sm:min-h-[245px]">
            <div className="relative z-10 min-w-0 py-6 pl-4 pr-1 sm:pl-7 lg:pl-9">
              <p className="tag text-[var(--accent-soft)]">Made for match breaks</p>
              <h3 className="display mt-3 text-[clamp(1.6rem,4.6vw,4rem)]">Pause the game.<br /><span className="text-[var(--accent)]">Start the quest.</span></h3>
              <p className="mt-3 max-w-lg text-base leading-relaxed text-paper/75">New challenges unlock at the right moment. Practise anytime without affecting your team's score.</p>
              <div className="challenge-demo-info"><InfoQuest topic="challengeDemo" label="About this demo" /><span>About this demo</span></div>
            </div>
            <img
              src={selectedTeam ? `/images/mascots/${selectedTeam}_mascot3.png` : CHALLENGE_CUP_MASCOT}
              onError={(event) => {
                const image = event.currentTarget;
                if (!image.src.endsWith(CHALLENGE_CUP_MASCOT)) image.src = CHALLENGE_CUP_MASCOT;
              }}
              alt={selectedTeam ? `Hitsch in ${theme.name} colours` : "Hitsch, the neutral Spengler Cup mascot"}
              className={`max-h-[200px] w-full self-end object-contain object-bottom sm:max-h-[255px] ${selectedTeam ? "" : "mix-blend-lighten"}`}
            />
          </section>

          {/* Challenge cards */}
          <section aria-labelledby="challenge-list-heading" className="mt-7">
            <div className="mb-4 flex items-end justify-between gap-2">
              <div>
                <h3 id="challenge-list-heading" className="text-xl font-extrabold">Choose a challenge</h3>
                <p className="mt-1 text-sm text-paper/75">Choose a challenge to open its page.</p>
              </div>
              <span className="text-sm font-semibold text-[var(--accent-soft)]">5 CORE GAMES</span>
            </div>
            <div className="fanquest-challenge-grid grid grid-cols-3 gap-2 sm:gap-4">
              {CHALLENGES.map((challenge) => {
                const status = getStatus(challenge.id, challenge.unlock);
                const positive = status === "available";
                return (
                  <button
                    key={challenge.id}
                    type="button"
                    onClick={() => {
                      if (status === "upcoming" && challenge.unlock === "short_break") {
                        selectPhase("short_break");
                        return;
                      }
                      navigate(challengeRoute(challenge.id));
                    }}
                    className={`fan-glass fanquest-challenge-card group flex min-h-[245px] min-w-0 flex-col rounded-md border p-2 text-left [overflow-wrap:anywhere] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-paper sm:rounded-md sm:p-5 border-white/15 bg-[var(--surface)] hover:border-white/40`}
                  >
                    <div className="flex flex-col items-start justify-between gap-2 lg:flex-row">
                      <span className="challenge-neon-icon flex h-12 w-12 items-center justify-center rounded-md bg-white/10 text-[var(--accent-soft)]"><Icon name={challenge.icon} size={28} /></span>
                      <span className={`flex max-w-full items-center gap-1 rounded-md border px-1 py-1 text-xs font-bold sm:rounded-full sm:px-2.5 ${positive ? "border-[var(--accent)]/45 bg-white/10 text-[var(--accent)]" : "border-white/20 text-paper/75"}`}>
                        <span className="shrink-0"><Icon name={status === "completed" ? "check" : positive ? "bolt" : "lock"} size={13} /></span><span>{statusLabel(status)}</span>
                      </span>
                    </div>
                    <p className="mt-3 text-xs font-bold uppercase tracking-wide text-[var(--accent-soft)] sm:mt-5 sm:tracking-[0.14em]">{challenge.kicker}</p>
                    <h4 className="mt-1 text-base font-extrabold sm:text-xl">{challenge.title}</h4>
                    <p className="mt-2 text-sm leading-snug text-paper/75 sm:text-base sm:leading-relaxed">{challenge.summary}</p>
                    <div className="mt-auto flex flex-col items-start justify-between gap-2 pt-4 text-sm font-semibold text-paper/75 lg:flex-row lg:items-center sm:pt-5">
                      <span className="flex min-w-0 items-center gap-1.5"><span className="shrink-0"><Icon name="clock" size={16} /></span><span>{challenge.when}</span></span>
                      <span className="flex items-center gap-1 text-[var(--accent)]">Details <Icon name="chevron" size={15} /></span>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

            </div>
          )}

          {/* Dedicated challenge detail route. */}
          {selectedChallenge && (
            <section aria-label={`${selectedChallenge.title} preview`} className="mt-4 rounded-md border border-[var(--accent)]/40 bg-[var(--raised)] p-5 sm:p-6">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="tag text-[var(--accent-soft)]">Challenge preview · Demo only</p>
                  <h3 className="mt-1 text-2xl font-extrabold">{selectedChallenge.title}</h3>
                </div>
                <button type="button" onClick={() => navigate("/challenges")} className="rounded-md border border-white/20 px-3 py-2 text-base font-semibold hover:bg-white/10">Back to Challenges</button>
              </div>
              <p className="mt-3 max-w-3xl text-base leading-relaxed text-paper">{selectedChallenge.detail}</p>
              <div className="mt-4 flex flex-wrap gap-2 text-sm font-bold">
                <span className="rounded-md bg-white/10 px-3 py-2">Scheduled: {selectedChallenge.when}</span>
                <span className="rounded-md bg-white/10 px-3 py-2">Format: {selectedChallenge.duration}</span>
                <span className="rounded-md bg-white/10 px-3 py-2">Your view: {profile.level === "expert" ? "Expert" : "Beginner"}</span>
              </div>
              <div className="mt-5 rounded-md bg-black/15 px-4 py-3 text-base text-paper/75">
                {GAME_ROUTES[selectedChallenge.id]
                  ? `Play ${selectedChallenge.title} with real 2025 shot scenes. Points are checked by the server and count for your team.`
                  : "The complete game with real 2025 event-based questions and points will be connected in the next development step."}
              </div>
              {getStatus(selectedChallenge.id, selectedChallenge.unlock) === "available" && (
                <button
                  type="button"
                  onClick={() => {
                    const route = GAME_ROUTES[selectedChallenge.id];
                    if (route) {
                      navigate(route);
                      return;
                    }
                    setCompleted((ids) => ids.includes(selectedChallenge.id) ? ids : [...ids, selectedChallenge.id]);
                    setNotice(`${selectedChallenge.title} marked complete for this local demo. No points were awarded.`);
                  }}
                  className="mt-4 inline-flex min-h-12 items-center justify-center gap-2 rounded-md bg-[var(--accent)] px-5 py-3 text-base font-extrabold text-ink hover:brightness-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-paper"
                >
                  <Icon name={GAME_ROUTES[selectedChallenge.id] ? "arrow" : "check"} size={18} />
                  {GAME_ROUTES[selectedChallenge.id] ? `Start ${selectedChallenge.title}` : "Simulate completed round"}
                </button>
              )}
              {getStatus(selectedChallenge.id, selectedChallenge.unlock) === "upcoming" && (
                <p className="mt-4 text-base font-semibold text-paper">{selectedChallenge.unlock === "short_break" ? "Tap a short-break challenge from the list to unlock all short-break games in this demo." : `This challenge unlocks at the next ${selectedChallenge.when.toLowerCase()}.`}</p>
              )}
              {getStatus(selectedChallenge.id, selectedChallenge.unlock) === "closed" && <p className="mt-4 text-base text-paper">This match window has ended. You can still explore the rules here.</p>}
              {getStatus(selectedChallenge.id, selectedChallenge.unlock) === "completed" && <p className="mt-4 text-base font-semibold text-[var(--accent)]">Completed in the local demo. No points were awarded.</p>}
            </section>
          )}

          {activeTab === "challenges" && notice && <div role="status" className="fan-glass mt-4 flex flex-wrap items-center justify-between gap-3 rounded-md border border-white/20 bg-[var(--surface)] p-4 text-base"><span>{notice}</span><button type="button" onClick={() => setNotice("")} className="rounded-md border border-white/30 px-3 py-2 text-sm font-bold hover:bg-white/10">Dismiss</button></div>}

          {!selectedChallenge && activeTab === "challenges" && <section className="fan-glass mt-7 rounded-md border border-white/10 bg-[var(--surface)] px-5 py-4">
            <p className="text-base font-extrabold">More game ideas — later</p>
            <div className="mt-3 flex flex-wrap gap-2 text-sm font-semibold text-paper/75">
              {['Rule Blitz'].map((name) => <span key={name} className="rounded-full border border-white/20 bg-white/5 px-3 py-2">{name} · planned</span>)}
            </div>
          </section>}
        </div>
    </FanQuestLayout>
  );
}
