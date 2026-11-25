import QuestPhoto from "../../components/QuestPhoto";
import PersonalProgress from "../../components/PersonalProgress";
import { useEffect, useState } from "react";
import { Link } from "react-router";
import RadarChart from "../../components/RadarChart";
import FanQuestLayout from "../../components/FanQuestLayout";
import QuestFooter from "../../components/QuestFooter";
import { getFanTheme, readFanProfile, type FanProfile, type KnowledgeLevel } from "../../lib/fanProfile";
import { isSignedIn, updateKnowledgeLevel } from "../../lib/fanApi";
import { MAX_POINTS, type ChallengeId } from "../../lib/challengeCatalog";
import { useFanProgress, type FanProgress } from "../../lib/fanPoints";
import "./KnowledgeLevelPage.css";

const LEVELS = [
  { id: "beginner", name: "Beginner", lines: ["Learn as you play", "Clear explanations", "Hockey essentials"], photo: "beginner" },
  { id: "expert", name: "Expert", lines: ["Go deeper into the game", "Statistics when available", "More detailed explanations"], photo: "expert" },
] as const;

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
      const max = MAX_POINTS[GAME_BY_CODE[moment.game_code]] ?? 0;
      // A game without a fixed maximum counts a scoring answer as right.
      return max > 0 ? Math.min(1, Math.max(0, moment.points / max)) : moment.points > 0 ? 1 : 0;
    });
    return shares.reduce((sum, share) => sum + share, 0) / shares.length;
  });
}

/** Weakest area; on a tie the one listed first. */
const weakestIndex = (scores: number[]) => scores.reduce((low, score, index) => score < scores[low] ? index : low, 0);

/** The pentagon of the five hockey areas and the weakest one as the next step. */
function KnowledgeRadar() {
  const { progress, loading } = useFanProgress();
  const own = areaScores(progress);
  const scores = own ?? EXAMPLE_SCORES;
  const weak = weakestIndex(scores);
  const area = AREAS[weak];
  const answers = progress?.moments.length ?? 0;
  return <section className="knowledge-radar" aria-labelledby="knowledge-radar-heading">
    <div className="knowledge-radar-chart">
      <RadarChart axes={AREAS.map((item, index) => ({ id: item.id, name: item.name, value: scores[index] }))} highlight={weak}
        label={`Hockey knowledge${own ? "" : " (example)"}: ${AREAS.map((item, index) => `${item.name} ${Math.round(scores[index] * 100)}%`).join(", ")}`} />
    </div>
    <div className="knowledge-radar-side">
      <h2 id="knowledge-radar-heading" className="display knowledge-radar-title">Hockey knowledge</h2>
      <p className="knowledge-radar-source">{loading ? "Loading your answers…" : own ? `Built from ${answers} ${answers === 1 ? "answer" : "answers"} across quizzes and break games.` : "Example shape. Play a few challenges and it shows your own."}</p>
      <div className="knowledge-next">
        <div><p className="knowledge-next-title">{area.name} is your weak spot</p><p className="knowledge-next-meta">{area.game} trains it</p></div>
        <Link to={area.to} className="knowledge-play">Play<span className="sr-only"> {area.game}</span></Link>
      </div>
    </div>
  </section>;
}

type Props = { embedded?: boolean; profile?: FanProfile; onSaved?: (profile: FanProfile) => void };
export default function KnowledgeLevelPage({ embedded = false, profile: suppliedProfile, onSaved }: Props) {
  const [localProfile, setLocalProfile] = useState(readFanProfile);
  const profile = suppliedProfile ?? localProfile;
  const [level, setLevel] = useState<KnowledgeLevel>(profile.level);
  const [explanation, setExplanation] = useState<KnowledgeLevel>(profile.level);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  useEffect(() => { setLevel(profile.level); }, [profile.level]);

  async function save() {
    setBusy(true); setMessage(""); setError("");
    try {
      if (isSignedIn()) await updateKnowledgeLevel(level);
      else localStorage.setItem("hitsch-fan-quest.level", level);
      const next = { ...profile, level };
      setLocalProfile(next); onSaved?.(next);
      setMessage(`${level === "beginner" ? "Beginner" : "Expert"} level saved${isSignedIn() ? " to your account" : " on this device"}.`);
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Your level could not be saved. Please try again."); }
    finally { setBusy(false); }
  }

  return <FanQuestLayout profile={profile} pageId="knowledge-level" embedded={embedded}>
    <div className="fanquest-body knowledge-page">
      {!embedded && <h1 className="display knowledge-title quest-page-title">Your game. <span>Your level.</span></h1>}
      <p className="tag knowledge-current-mode">{profile.level === "beginner" ? "Beginner Mode" : "Expert Mode"}</p>
      <KnowledgeRadar />
      <PersonalProgress />
      <p className="knowledge-intro">Same hockey moments. Choose how deep you go.</p>
      <fieldset className="knowledge-choices" disabled={busy}>
        <legend className="sr-only">Choose your knowledge level</legend>
        {LEVELS.map((option) => <label className="knowledge-card" key={option.id}>
          <input type="radio" name="knowledge-level" value={option.id} checked={level === option.id} onChange={() => { setLevel(option.id); setMessage(""); setError(""); }} />
          <div className="knowledge-card-photo"><QuestPhoto team={profile.team} kind={option.photo} alt="" /></div>
          <div className="knowledge-card-copy">
            <div className="knowledge-card-heading"><h2 className="display">{option.name}</h2><span className={`knowledge-selection ${level === option.id ? "is-selected" : ""}`} aria-hidden="true">{level === option.id ? "✓ Selected" : "○"}</span></div>
            <ul>{option.lines.map((line) => <li key={line}>{line}</li>)}</ul>
            <p className="knowledge-level-detail">{option.id === "beginner" ? "Plain-language explanations cover key events, rules and player roles. Hitsch helps you understand why a moment matters, with simple choices and clear game visuals." : "Explore hockey terminology, power plays, formations and tactical context. Verified advanced metrics and comparisons are added when available."}</p>
          </div>
        </label>)}
      </fieldset>
      <section className="knowledge-comparison" aria-labelledby="knowledge-comparison-heading">
        <h2 id="knowledge-comparison-heading" className="display">See the difference.</h2>
        <p className="knowledge-example-intro">Same event. Different explanation. · HC Davos power play, 2025 final replay.</p>
        <div className="knowledge-preview-switch" role="group" aria-label="Preview explanation style">
          {(["beginner", "expert"] as const).map((value) => <button type="button" key={value} aria-pressed={explanation === value} onClick={() => setExplanation(value)}>{value === "beginner" ? "Beginner" : "Expert"}</button>)}
        </div>
        <p className="knowledge-example" aria-live="polite">{explanation === "beginner" ? "One Selects player has to sit out for a penalty. Davos now has one extra player on the ice, making it easier to attack. A few seconds later, Davos scores!" : "At 11:12 of the first period, a slashing penalty against Aiden Fink creates a 5-on-4 power play. Rasmus Asplund scores at 11:15. Expert explanations can add verified shot information and advanced metrics."}</p>
        <p className="knowledge-example-note">Illustrative explanation from the 2025 final. This comparison does not change your saved level.</p>
      </section>
      <div className="knowledge-save-bar">
        <img src={`/images/mascots/${profile.team ?? "cup"}_mascot1.png`} alt={`Hitsch wearing ${getFanTheme(profile.team).name} colours`} onError={(event) => { const fallback = "/images/mascots/cup_mascot1.png"; if (!event.currentTarget.src.endsWith(fallback)) event.currentTarget.src = fallback; }} />
        <div><p>Switch levels whenever you like.</p><small>{level !== profile.level ? "Your selection will apply after saving." : `Saved level: ${profile.level === "beginner" ? "Beginner" : "Expert"}`}</small></div>
        <button type="button" className="knowledge-save" onClick={() => void save()} disabled={busy || level === profile.level}>{busy ? "Saving…" : "Save level"}</button>
      </div>
      {message && <p className="knowledge-feedback" role="status">{message}</p>}
      {error && <p className="knowledge-feedback knowledge-error" role="alert">{error}</p>}
      {!embedded && <QuestFooter />}
    </div>
  </FanQuestLayout>;
}
