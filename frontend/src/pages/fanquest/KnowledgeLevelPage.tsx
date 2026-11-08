import PersonalProgress from "../../components/PersonalProgress";
import QuestPhoto from "../../components/QuestPhoto";
import { useEffect, useState } from "react";
import FanQuestLayout from "../../components/FanQuestLayout";
import QuestFooter from "../../components/QuestFooter";
import { getFanTheme, readFanProfile, type FanProfile, type KnowledgeLevel } from "../../lib/fanProfile";
import { isSignedIn, updateKnowledgeLevel } from "../../lib/fanApi";
import "./KnowledgeLevelPage.css";

const LEVELS = [
  { id: "beginner", name: "Beginner", lines: ["Learn as you play", "Clear explanations", "Hockey essentials"], photo: "leaderboard" },
  { id: "expert", name: "Expert", lines: ["Go deeper into the game", "Statistics when available", "More detailed explanations"], photo: "match-center" },
] as const;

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
        <img src={`/images/mascots/${profile.team ?? "cup"}_mascot2.png`} alt={`Hitsch wearing ${getFanTheme(profile.team).name} colours`} onError={(event) => { const fallback = "/images/mascots/cup_mascot2.png"; if (!event.currentTarget.src.endsWith(fallback)) event.currentTarget.src = fallback; }} />
        <div><p>Switch levels whenever you like.</p><small>{level !== profile.level ? "Your selection will apply after saving." : `Saved level: ${profile.level === "beginner" ? "Beginner" : "Expert"}`}</small></div>
        <button type="button" className="knowledge-save" onClick={() => void save()} disabled={busy || level === profile.level}>{busy ? "Saving…" : "Save level"}</button>
      </div>
      {message && <p className="knowledge-feedback" role="status">{message}</p>}
      {error && <p className="knowledge-feedback knowledge-error" role="alert">{error}</p>}
      {!embedded && <QuestFooter />}
    </div>
  </FanQuestLayout>;
}
