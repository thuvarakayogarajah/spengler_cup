import { useEffect, useState, type FormEvent } from "react";
import type { ReactNode } from "react";
import { TEAM_GROUPS, TEAM_THEMES, getFanTheme, type FanProfile, type TeamId } from "../../lib/fanProfile";
import { isSignedIn, updateFanProfile } from "../../lib/fanApi";

/**
 * confirmTeam: a new Google account confirms nickname and team once, even when it keeps the defaults.
 * pass: the tournament pass, shown in the left column.
 */
export default function ProfileTeamPanel({ profile, onSaved, teamLocked, confirmTeam = false, pass, children }: { profile: FanProfile; teamLocked: boolean; confirmTeam?: boolean; onSaved: (next: FanProfile) => void; pass?: ReactNode; children?: ReactNode }) {
  const [nickname, setNickname] = useState(profile.nickname);
  const [team, setTeam] = useState<TeamId>(profile.team ?? "hcd");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const theme = getFanTheme(team);
  const dirty = confirmTeam || nickname.trim() !== profile.nickname || team !== profile.team;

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
      setMessage(confirmTeam ? "You are in! Your nickname and team are saved." : isSignedIn() ? "Your profile has been saved." : "Your profile has been saved on this device.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Changes could not be saved. Please try again.");
    } finally { setBusy(false); }
  }

  return <div className="profile-team-layout">
      <section className="profile-nickname-section">
        <h2 className="sr-only">Profile</h2>
        <div className="profile-identity-name">
          {confirmTeam ? <>
            <label className="profile-identity-label" htmlFor="profile-nickname">Nickname</label>
            <div className="profile-nickname-field"><input id="profile-nickname" form="profile-edit-form" value={nickname} onChange={(event) => { setNickname(event.target.value); setMessage(""); }} required maxLength={40} autoComplete="nickname" disabled={busy} /><svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true"><path d="m15 5 4 4M4 20l4.5-1 11-11a2.83 2.83 0 0 0-4-4l-11 11L4 20Z" /></svg></div>
          </> : <>
            <span className="profile-identity-label">Nickname</span>
            <p className="profile-nickname-value">{nickname}</p>
          </>}
        </div>
      </section>
    <div className="profile-pass-column">{pass}</div>
    {children}
    <form id="profile-edit-form" className="profile-edit-form" onSubmit={(event) => void save(event)}>
      {confirmTeam && <>
        <fieldset className="profile-team-fieldset" disabled={busy || teamLocked} aria-describedby="profile-team-lock-note">
          <legend className="display">Your team</legend>
          <div className="profile-selected-team"><img src={`/images/logos/${team}_logo.png`} alt="" /><h3>{theme.name}</h3><span>{team === profile.team ? "Selected" : "Preview"}</span></div>
          {TEAM_GROUPS.map((group) => <section key={group.name} className="profile-team-group" aria-label={group.name}>
            <h4>{group.name}</h4><div className="profile-team-options">
              {group.teams.map((id) => <label key={id} className="profile-team-option"><input type="radio" name="profile-team" value={id} checked={team === id} onChange={() => { setTeam(id); setMessage(""); setError(""); }} /><img src={`/images/logos/${id}_logo.png`} alt="" /><span>{TEAM_THEMES[id].name}</span></label>)}
            </div>
          </section>)}
        </fieldset>
        <p id="profile-team-lock-note" className="profile-save-note profile-team-info" role="note">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="M12 11v6M12 7h.01" /></svg>
          <span>Choose your team now. After you confirm, it is fixed to your account.</span>
        </p>
      </>}
      {confirmTeam && <div className="profile-save-row"><button type="submit" className="profile-save" disabled={busy || !dirty}>{busy ? "Saving…" : "Confirm and start"}</button></div>}
      {message && <p className="profile-feedback" role="status">{message}</p>}
      {error && <p className="profile-feedback profile-error" role="alert">{error}</p>}
    </form>
  </div>;
}
