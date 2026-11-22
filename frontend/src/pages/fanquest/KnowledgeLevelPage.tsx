import { useEffect, useState } from "react";
import { Link } from "react-router";
import FanQuestLayout from "../../components/FanQuestLayout";
import QuestFooter from "../../components/QuestFooter";
import { MAX_POINTS, type ChallengeId } from "../../lib/challengeCatalog";
import { readFanProfile, type FanProfile, type KnowledgeLevel } from "../../lib/fanProfile";
import { isSignedIn, updateKnowledgeLevel } from "../../lib/fanApi";
import { useFanProgress, type FanProgress } from "../../lib/fanPoints";
import "./KnowledgeLevelPage.css";

// Knowledge on the profile: a pentagon of five hockey areas built from the fan's answers, the weakest
// area as the next step, and the question level (Rookie or Expert) as a setting.

/** Backend game codes and the game behind each one. */
const GAME_BY_CODE: Record<string, ChallengeId> = { K1: "goal", K2: "tempo", K3: "rules", L1: "period", L2: "duel", L3: "chronicle" };

/** Which games show how well a fan knows an area, and the game that trains it. Clockwise from the top. */
const AREAS = [
  { id: "rules", name: "Rules", codes: ["K3"], game: "Rule Flash", to: "/challenges/rule-flash" },
  { id: "players", name: "Players", codes: ["L2"], game: "Fan Duel", to: "/challenges/fan-duel" },
  { id: "history", name: "History", codes: ["L3"], game: "Game Chronicle", to: "/challenges/game-chronicle" },
  { id: "tactics", name: "Tactics", codes: ["K1"], game: "Goal or Not?", to: "/challenges/goal-or-not" },
  { id: "stats", name: "Stats", codes: ["K2", "L1"], game: "Tempo Check", to: "/challenges/tempo-check" },
] as const;
type Area = typeof AREAS[number];

/** Shown until the fan has answers of their own; labelled as an example on the page. */
const EXAMPLE_SCORES = [0.82, 0.78, 0.5, 0.42, 0.55];

/** Share of the possible points per area (0–1), or null when the fan has no answers yet. */
function areaScores(progress: FanProgress | null): number[] | null {
  const moments = progress?.moments ?? [];
  if (!moments.length) return null;
  return AREAS.map((area) => {
    const own = moments.filter((moment) => (area.codes as readonly string[]).includes(moment.game_code));
    if (!own.length) return 0;
    const shares = own.map((moment) => {
      const game = GAME_BY_CODE[moment.game_code];
      return game ? Math.min(1, Math.max(0, moment.points / MAX_POINTS[game])) : 0;
    });
    return shares.reduce((sum, share) => sum + share, 0) / shares.length;
  });
}

/** Weakest area; on a tie the one listed first. */
function weakestIndex(scores: number[]) {
  return scores.reduce((low, score, index) => score < scores[low] ? index : low, 0);
}

const SIZE = { w: 360, h: 300, cx: 180, cy: 156, r: 112 };
function corner(index: number, scale: number) {
  const angle = -Math.PI / 2 + index * (2 * Math.PI / AREAS.length);
  return [SIZE.cx + Math.cos(angle) * SIZE.r * scale, SIZE.cy + Math.sin(angle) * SIZE.r * scale] as const;
}
const polygon = (scales: number[]) => scales.map((scale, index) => corner(index, scale).join(",")).join(" ");

function Radar({ scores, weak }: { scores: number[]; weak: number }) {
  // A small floor keeps an empty area visible as a point on the axis instead of collapsing into the middle.
  const shape = scores.map((score) => Math.max(score, 0.06));
  return <svg className="kn-radar" viewBox={`0 0 ${SIZE.w} ${SIZE.h}`} role="img"
    aria-label={`Hockey knowledge: ${AREAS.map((area, index) => `${area.name} ${Math.round(scores[index] * 100)}%`).join(", ")}`}>
    {[1, 2 / 3, 1 / 3].map((scale) => <polygon key={scale} className="kn-grid" points={polygon(AREAS.map(() => scale))} />)}
    {AREAS.map((area, index) => { const [x, y] = corner(index, 1); return <line key={area.id} className="kn-axis" x1={SIZE.cx} y1={SIZE.cy} x2={x} y2={y} />; })}
    <polygon className="kn-shape" points={polygon(shape)} />
    {shape.map((scale, index) => { const [x, y] = corner(index, scale); return <circle key={AREAS[index].id} className="kn-dot" cx={x} cy={y} r="4" />; })}
    {AREAS.map((area, index) => {
      const [x, y] = corner(index, 1.17);
      const anchor = Math.abs(x - SIZE.cx) < 4 ? "middle" : x < SIZE.cx ? "end" : "start";
      return <text key={area.id} className="kn-label" data-weak={index === weak || undefined} x={x} y={y + (index === 0 ? -2 : 5)} textAnchor={anchor}>{area.name}</text>;
    })}
  </svg>;
}

/** The fan's next step: the weakest area and the game that trains it. */
function NextStep({ area }: { area: Area }) {
  return <div className="kn-next">
    <div className="rd-row-main">
      <span className="rd-row-title">{area.name} is your weak spot</span>
      <span className="rd-row-meta">{area.game} trains it</span>
    </div>
    <Link to={area.to} className="rd-btn kn-play">Play<span className="sr-only"> {area.game}</span></Link>
  </div>;
}

/** Pentagon of the five areas with the next step. Real scores for signed-in fans with answers, an example otherwise. */
export function KnowledgeRadar() {
  const { progress, loading } = useFanProgress();
  const own = areaScores(progress);
  const scores = own ?? EXAMPLE_SCORES;
  const weak = weakestIndex(scores);
  const answers = progress?.moments.length ?? 0;
  return <div className="kn">
    <div className="kn-chart"><Radar scores={scores} weak={weak} /></div>
    <div className="kn-side">
      <p className="kn-source">{loading ? "Loading your answers…" : own
        ? `Built from ${answers} ${answers === 1 ? "answer" : "answers"} across quizzes and break games.`
        : "Example shape. Yours builds from your answers in quizzes and break games."}</p>
      <NextStep area={AREAS[weak]} />
    </div>
  </div>;
}

const LEVEL_LABEL: Record<KnowledgeLevel, string> = { beginner: "Rookie", expert: "Expert" };

/** Question level as a settings row: saves at once, to the account or on this device. */
export function QuestionLevelSetting({ profile, onSaved }: { profile: FanProfile; onSaved?: (profile: FanProfile) => void }) {
  const [level, setLevel] = useState<KnowledgeLevel>(profile.level);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  useEffect(() => { setLevel(profile.level); }, [profile.level]);

  async function choose(next: KnowledgeLevel) {
    if (busy || next === level) return;
    setLevel(next); setBusy(true); setMessage(""); setError("");
    try {
      if (isSignedIn()) await updateKnowledgeLevel(next);
      else localStorage.setItem("hitsch-fan-quest.level", next);
      onSaved?.({ ...profile, level: next });
      setMessage(isSignedIn() ? "Saved to your account" : "Saved on this device");
    } catch (cause) {
      setLevel(profile.level);
      setError(cause instanceof Error ? cause.message : "Your level could not be saved. Please try again.");
    } finally { setBusy(false); }
  }

  return <div className="rd-row kn-setting">
    <div className="rd-row-main">
      <span className="rd-row-title" id="kn-level-label">Questions</span>
      {(message || error) && <span className={`rd-row-meta ${error ? "kn-error" : ""}`} role={error ? "alert" : "status"}>{error || message}</span>}
    </div>
    <div className="rd-segmented kn-segmented" role="radiogroup" aria-labelledby="kn-level-label">
      {(["beginner", "expert"] as const).map((value) => <button type="button" key={value} role="radio" aria-checked={level === value}
        disabled={busy} onClick={() => void choose(value)}>{LEVEL_LABEL[value]}</button>)}
    </div>
  </div>;
}

type Props = { embedded?: boolean; profile?: FanProfile; onSaved?: (profile: FanProfile) => void };
/** Knowledge section of the profile; also works as a page of its own. */
export default function KnowledgeLevelPage({ embedded = false, profile: suppliedProfile, onSaved }: Props) {
  const [localProfile, setLocalProfile] = useState(readFanProfile);
  const profile = suppliedProfile ?? localProfile;
  return <FanQuestLayout profile={profile} pageId="knowledge-level" embedded={embedded}>
    {embedded ? <KnowledgeRadar /> : <div className="rd-page">
      <h1 className="rd-title">Hockey knowledge</h1>
      <KnowledgeRadar />
      <QuestionLevelSetting profile={profile} onSaved={(next) => { setLocalProfile(next); onSaved?.(next); }} />
      <QuestFooter />
    </div>}
  </FanQuestLayout>;
}
