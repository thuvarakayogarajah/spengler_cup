import { useEffect, useState, type FormEvent } from "react";
import { Link } from "react-router";
import AccountButton from "../../components/AccountButton";
import { CUP_LOGO, TEAM_GROUPS, TEAM_THEMES, getFanTheme, type FanProfile, type TeamId } from "../../lib/fanProfile";
import { isSignedIn, updateFanProfile } from "../../lib/fanApi";
import { PROFILE_SETTINGS_PATH } from "../../lib/fanProfileNavigation";
import { STANDINGS } from "../../lib/leaderboardDemo";
import { QuestionLevelSetting } from "./KnowledgeLevelPage";
import CheckInRow from "./ProfilePointsPanel";

const ALERTS_KEY = "hitsch-fan-quest.break-alerts";

const chevron = <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m9 6 6 6-6 6" /></svg>;
const ordinal = (n: number) => `${n}${n === 1 ? "st" : n === 2 ? "nd" : n === 3 ? "rd" : "th"}`;

/** Break game alerts: a device preference, on by default. */
function BreakAlertsSetting() {
  const [on, setOn] = useState(() => { try { return localStorage.getItem(ALERTS_KEY) !== "off"; } catch { return true; } });
  function toggle() {
    const next = !on;
    setOn(next);
    try { localStorage.setItem(ALERTS_KEY, next ? "on" : "off"); } catch { /* storage unavailable: applies until reload */ }
  }
  return <div className="rd-row">
    <div className="rd-row-main"><span className="rd-row-title" id="pf-alerts-label">Break game alerts</span></div>
    <button type="button" role="switch" className="pf-switch" aria-checked={on} aria-labelledby="pf-alerts-label" onClick={toggle}><span aria-hidden="true" /></button>
  </div>;
}

/** Team row: logo, name and the team's place in the (sample) team ranking. */
function TeamRow({ team }: { team: TeamId | null }) {
  if (!team) return <Link to={PROFILE_SETTINGS_PATH} className="pf-team">
    <img src={CUP_LOGO} alt="" className="pf-team-logo is-cup" />
    <span className="rd-row-main"><span className="pf-team-name">No team yet</span><span className="rd-row-meta">Pick the team you play for</span></span>
    {chevron}
  </Link>;
  const place = STANDINGS.findIndex((standing) => standing.team.id === team) + 1;
  return <Link to="/challenges?tab=leaderboard" className="pf-team">
    <img src={`/images/logos/${team}_logo.png`} alt="" className="pf-team-logo" />
    <span className="rd-row-main">
      <span className="pf-team-name">{getFanTheme(team).name}</span>
      {place > 0 && <span className="rd-row-meta">{ordinal(place)} of {STANDINGS.length} teams</span>}
    </span>
    {chevron}
  </Link>;
}

type Props = { profile: FanProfile; signedIn: boolean; onSaved: (next: FanProfile) => void };

/** Team, account and settings: the side column on desktop, the Team tab on phones. */
export default function ProfileTeamPanel({ profile, signedIn, onSaved }: Props) {
  return <div className="pf-team-panel">
    <TeamRow team={profile.team} />
    {!signedIn && <Link to="/register?next=%2Fprofile" className="rd-row pf-row-link">
      <span className="rd-row-main"><span className="rd-row-title">Save progress with email</span><span className="rd-row-meta">Until then it stays on this device</span></span>
      {chevron}
    </Link>}
    <div className="pf-settings">
      <QuestionLevelSetting profile={profile} onSaved={onSaved} />
      <BreakAlertsSetting />
      <CheckInRow />
    </div>
    <p className="pf-account-links">
      <Link to={PROFILE_SETTINGS_PATH} className="rd-link">Edit profile</Link>
      <AccountButton className="pf-account-button" />
    </p>
  </div>;
}

/** A new Google account confirms nickname and team once; after that the team is fixed. */
export function TeamConfirmForm({ profile, onSaved }: { profile: FanProfile; onSaved: (next: FanProfile) => void }) {
  const [nickname, setNickname] = useState(profile.nickname);
  const [team, setTeam] = useState<TeamId>(profile.team ?? "hcd");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const theme = getFanTheme(team);

  useEffect(() => { setNickname(profile.nickname); setTeam(profile.team ?? "hcd"); }, [profile.nickname, profile.team]);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const clean = nickname.trim();
    setError(""); setMessage("");
    if (!clean) { setError("Please enter a nickname."); return; }
    setBusy(true);
    try {
      if (isSignedIn()) await updateFanProfile(clean, theme.name);
      else {
        localStorage.setItem("hitsch-fan-quest.nickname", clean);
        localStorage.setItem("hitsch-fan-quest.team", team);
        localStorage.setItem("hitsch-fan-quest.level", profile.level);
      }
      setNickname(clean);
      onSaved({ ...profile, nickname: clean, team, hasProfile: true });
      setMessage("You are in! Your nickname and team are saved.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Changes could not be saved. Please try again.");
    } finally { setBusy(false); }
  }

  return <form className="pf-confirm" onSubmit={(event) => void save(event)} aria-labelledby="pf-confirm-title">
    <h2 id="pf-confirm-title" className="rd-section-title">Welcome to Fan Quest</h2>
    <p className="rd-sub">Pick your nickname and the team you play for. Your team is fixed once you confirm.</p>
    <label className="pf-field">
      <span>Nickname</span>
      <input value={nickname} onChange={(event) => { setNickname(event.target.value); setMessage(""); }} required maxLength={40} autoComplete="nickname" disabled={busy} />
    </label>
    <fieldset className="pf-team-choice" disabled={busy}>
      <legend className="rd-section-title">Your team</legend>
      {TEAM_GROUPS.map((group) => <div key={group.name} role="group" aria-label={group.name}>
        <p className="pf-group-name">{group.name}</p>
        {group.teams.map((id) => <label key={id} className="rd-row pf-team-option">
          <input type="radio" name="profile-team" value={id} checked={team === id} onChange={() => { setTeam(id); setMessage(""); setError(""); }} />
          <img src={`/images/logos/${id}_logo.png`} alt="" />
          <span className="rd-row-title">{TEAM_THEMES[id].name}</span>
        </label>)}
      </div>)}
    </fieldset>
    <button type="submit" className="rd-btn pf-confirm-submit" disabled={busy}>{busy ? "Saving…" : "Confirm and start"}</button>
    {message && <p className="pf-feedback" role="status">{message}</p>}
    {error && <p className="pf-feedback pf-error" role="alert">{error}</p>}
  </form>;
}
