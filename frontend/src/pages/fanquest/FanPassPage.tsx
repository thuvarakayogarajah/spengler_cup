import { useState } from "react";
import { Navigate, useNavigate } from "react-router";
import FanQuestLayout from "../../components/FanQuestLayout";
import KnowledgeModeRing from "../../components/KnowledgeModeRing";
import AccountButton from "../../components/AccountButton";
import { CUP_LOGO, CUP_MASCOT, fanMascot, getFanTheme, readFanProfile } from "../../lib/fanProfile";
import { PROFILE_SETTINGS_PATH, PROFILE_SETUP_PATH, SIGN_UP_PATH } from "../../lib/fanProfileNavigation";
import { useSignedIn } from "../../lib/useSignedIn";

/** Existing browser profile only. No identity, scores or history are inferred from public rankings. */
export default function FanPassPage() {
  const navigate = useNavigate();
  const [profile] = useState(readFanProfile);
  const signedIn = useSignedIn();
  // This is the existing personalization prerequisite, not server authentication.
  if (!profile.hasProfile) return <Navigate to={PROFILE_SETUP_PATH} replace />;
  const team = getFanTheme(profile.team);
  const level = profile.level === "expert" ? "Expert" : "Beginner";
  return <FanQuestLayout profile={profile} pageId="fan-pass">
    <div className="fanquest-body stagger space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="tag text-[var(--accent-soft)]">YOUR FAN IDENTITY</p>
          <h1 className="fanquest-page-title display mt-2">My Fan Pass</h1>
          <p className="mt-2 text-sm leading-relaxed text-paper/75">Your team, your hockey knowledge and your place in Fan Quest.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => navigate(PROFILE_SETTINGS_PATH)} className="fanpass-secondary min-h-11 rounded-full border border-white/25 px-4 py-2 text-sm font-bold hover:bg-white/10">Profile settings</button>
          <AccountButton className="min-h-11 rounded-full border border-white/25 px-4 py-2 text-sm font-bold hover:bg-white/10 disabled:opacity-60" />
        </div>
      </div>

      <section className="fanpass-card fan-glass" aria-labelledby="fan-pass-nickname">
        <div className="fanpass-identity">
          <p className="tag text-[var(--accent-soft)]">{signedIn ? "SIGNED IN · YOUR ACCOUNT" : "NOT SIGNED IN · ONLY ON THIS DEVICE"}</p>
          <h2 id="fan-pass-nickname" className="mt-4 break-words text-3xl font-extrabold leading-tight sm:text-4xl">{profile.nickname}</h2>
          <div className="mt-5 flex items-center gap-3">
            <img src={profile.team ? `/images/logos/${profile.team}_logo.png` : CUP_LOGO} alt={`${team.name} logo`} className="h-16 w-16 shrink-0 object-contain" />
            <div className="min-w-0">
              <p className="tag text-paper/70">YOUR TEAM</p>
              <p className="mt-1 text-base font-bold">{team.name}</p>
            </div>
          </div>
          <p className="mt-5 inline-flex rounded-full border border-[var(--accent)]/40 bg-white/5 px-3 py-2 text-sm font-bold text-[var(--accent)]">{level} mode</p>
          <p className="mt-4 max-w-md text-sm leading-relaxed text-paper/75">Your nickname, team and level. Personal points are not shown here yet.</p>
          {!signedIn && <div className="mt-4 max-w-md">
            <p className="text-sm leading-relaxed text-paper/75">This profile is not an account yet. Create one to keep it and to answer challenges.</p>
            <button type="button" onClick={() => navigate(SIGN_UP_PATH)} className="arrow-link mt-3 min-h-11 rounded-full bg-[var(--accent)] px-4 py-2 text-sm text-ink hover:bg-[var(--accent-hover)]">
              Create account <span aria-hidden="true">→</span>
            </button>
          </div>}
        </div>
        <div className="fanpass-mascot">
          <img src={fanMascot(profile.team)} alt={`Hitsch wearing ${team.name} colours`} onError={(event) => { const image = event.currentTarget; if (!image.src.endsWith(CUP_MASCOT)) image.src = CUP_MASCOT; }} />
        </div>
      </section>

      <div className="grid gap-5 md:grid-cols-2">
        <section className="fan-glass p-5 sm:p-6" aria-labelledby="fan-pass-statistics">
          <p className="tag text-[var(--accent-soft)]">MY STATISTICS</p>
          <h2 id="fan-pass-statistics" className="mt-2 text-xl font-extrabold">Your personal results</h2>
          <dl className="mt-5 grid grid-cols-2 gap-4">
            <div><dt className="text-sm text-paper/75">Total points</dt><dd className="mt-2 text-3xl font-bold" aria-label="Total points unavailable">—</dd></div>
            <div><dt className="text-sm text-paper/75">Answered challenges</dt><dd className="mt-2 text-3xl font-bold" aria-label="Answered challenges unavailable">—</dd></div>
          </dl>
          <p className="mt-5 text-sm leading-relaxed text-paper/75">Your personal statistics will appear here when account results are available. These values are unavailable, rather than zero.</p>
        </section>
        <section className="fan-glass flex flex-col p-5 sm:p-6" aria-labelledby="fan-pass-recent">
          <p className="tag text-[var(--accent-soft)]">RECENT CHALLENGES</p>
          <h2 id="fan-pass-recent" className="mt-2 text-xl font-extrabold">Your challenge moments</h2>
          <p className="mt-4 text-sm leading-relaxed text-paper/75">Personal challenge history is not connected yet. You can still explore the existing challenges.</p>
          <button type="button" onClick={() => navigate("/challenges")} className="mt-auto min-h-11 self-start pt-5 text-sm font-bold text-[var(--accent-soft)] hover:underline">Explore challenges →</button>
        </section>
      </div>

      <section className="fan-glass grid items-center gap-5 p-5 sm:grid-cols-[200px_minmax(0,1fr)] sm:p-6" aria-labelledby="fan-pass-knowledge">
        <KnowledgeModeRing level={profile.level} />
        <div>
          <p className="tag text-[var(--accent-soft)]">YOUR HOCKEY KNOWLEDGE</p>
          <h2 id="fan-pass-knowledge" className="mt-2 text-xl font-extrabold">{level}, at your own pace</h2>
          <p className="mt-3 text-sm leading-relaxed text-paper/75">Beginner and Expert are both available from the start. Your selected mode controls the depth of explanations; it is not an XP level.</p>
          <button type="button" onClick={() => navigate("/knowledge-level")} className="mt-4 min-h-11 rounded-full border border-white/25 px-4 py-2 text-sm font-bold hover:bg-white/10">Choose knowledge mode</button>
        </div>
      </section>
      <p className="text-xs leading-relaxed text-paper/70">Your game session is managed in Goal or Not. <button type="button" onClick={() => navigate("/challenges/goal-or-not")} className="min-h-11 font-bold text-[var(--accent-soft)] underline underline-offset-4">Open game session controls</button></p>
    </div>
  </FanQuestLayout>;
}
