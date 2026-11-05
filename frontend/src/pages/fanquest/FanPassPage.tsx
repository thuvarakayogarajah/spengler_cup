import { useState } from "react";
import { Link, Navigate, useNavigate, useSearchParams } from "react-router";
import AccountButton from "../../components/AccountButton";
import FanQuestLayout from "../../components/FanQuestLayout";
import { FillText } from "../../components/Motion";
import { PROFILE_SETTINGS_PATH, PROFILE_SETUP_PATH, SIGN_UP_PATH } from "../../lib/fanProfileNavigation";
import { readFanProfile } from "../../lib/fanProfile";
import { useSignedIn } from "../../lib/useSignedIn";
import KnowledgeLevelPage from "./KnowledgeLevelPage";
import MyTeamPage from "./MyTeamPage";

/** Combined profile entry for the fan identity, team and knowledge overview. */
export default function FanPassPage() {
  const [profile] = useState(readFanProfile);
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const signedIn = useSignedIn();
  const activeTab = searchParams.get("tab") === "knowledge" ? "knowledge" : "team";

  if (!profile.hasProfile) return <Navigate to={PROFILE_SETUP_PATH} replace />;

  function selectTab(tab: "team" | "knowledge") {
    setSearchParams({ tab }, { replace: true });
  }

  return (
    <FanQuestLayout profile={profile} pageId="fan-pass" pageTitle="Profile">
      <div className="fanquest-body stagger space-y-5">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="tag text-[var(--accent-soft)]">YOUR FAN IDENTITY</p>
            <h1 className="fanquest-page-title display mt-2">My Profile</h1>
            <p className="mt-2 text-sm leading-relaxed text-paper/75">Your profile, team and hockey knowledge in one place.</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link to={PROFILE_SETTINGS_PATH} className="fanpass-secondary inline-flex min-h-11 items-center rounded-full border border-white/25 px-4 py-2 text-sm font-bold hover:bg-white/10">Profile settings</Link>
            <AccountButton className="min-h-11 rounded-full border border-white/25 px-4 py-2 text-sm font-bold hover:bg-white/10 disabled:opacity-60" />
          </div>
        </div>

        <div className="flex flex-wrap gap-3" role="tablist" aria-label="Profile sections">
          <button type="button" role="tab" id="profile-team-tab" aria-controls="profile-team-panel" aria-selected={activeTab === "team"} onClick={() => selectTab("team")} className={`min-h-12 rounded-xl border-2 px-5 py-2 text-sm font-bold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)] ${activeTab === "team" ? "border-[var(--accent)] border-b-4 bg-[var(--surface)] text-paper shadow-[0_0_14px_color-mix(in_srgb,var(--accent)_30%,transparent)]" : "border-white/20 border-b-2 bg-[var(--surface)]/40 text-paper/65 hover:border-white/40 hover:text-paper"}`}>
            Profile &amp; Team
          </button>
          <button type="button" role="tab" id="profile-knowledge-tab" aria-controls="profile-knowledge-panel" aria-selected={activeTab === "knowledge"} onClick={() => selectTab("knowledge")} className={`min-h-12 rounded-xl border-2 px-5 py-2 text-sm font-bold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)] ${activeTab === "knowledge" ? "border-[var(--accent)] border-b-4 bg-[var(--surface)] text-paper shadow-[0_0_14px_color-mix(in_srgb,var(--accent)_30%,transparent)]" : "border-white/20 border-b-2 bg-[var(--surface)]/40 text-paper/65 hover:border-white/40 hover:text-paper"}`}>
            Knowledge Level
          </button>
        </div>

        <section id="profile-team-panel" role="tabpanel" aria-labelledby="profile-team-tab" hidden={activeTab !== "team"}>
          {!signedIn && (
            <aside className="mb-5 flex flex-wrap items-center justify-between gap-4 rounded-xl border border-white/15 bg-[var(--surface)] p-4 sm:p-5">
              <div>
                <p className="tag text-[var(--accent-soft)]">NOT SIGNED IN · ONLY ON THIS DEVICE</p>
                <p className="mt-2 max-w-2xl text-sm leading-relaxed text-paper/75">Create an account to keep your profile and answer challenges.</p>
              </div>
              <button type="button" onClick={() => navigate(SIGN_UP_PATH)} className="arrow-link min-h-11 rounded-full bg-[var(--accent)] px-4 py-2 text-sm text-ink hover:bg-[var(--accent-hover)]">
                Create account <span aria-hidden="true">→</span>
              </button>
            </aside>
          )}
          <MyTeamPage embedded />
        </section>
        <section id="profile-knowledge-panel" role="tabpanel" aria-labelledby="profile-knowledge-tab" hidden={activeTab !== "knowledge"} className="space-y-5">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="tag text-[var(--accent-soft)]">LEARN MORE · PLAY SMARTER</p>
              <h2 className="fanquest-page-title display mt-2 text-3xl sm:text-4xl"><span>Your</span>{" "}<FillText outline>game.</FillText>{" "}<span className="headline-accent">Your level.</span></h2>
              <p className="mt-2 max-w-2xl text-sm leading-relaxed text-paper/75">Understand every moment at your own pace. Choose how much detail Hitsch shows you.</p>
            </div>
            <span className="rounded-full border border-white/20 bg-[var(--surface)] px-4 py-2 text-xs font-extrabold uppercase tracking-wide text-[var(--accent)]">{profile.level} mode</span>
          </div>
          <section className="grid gap-5 md:grid-cols-2" aria-label="Personal points overview">
            <article className="fan-glass p-5 sm:p-6">
              <p className="tag text-[var(--accent-soft)]">MY POINTS</p>
              <h2 className="mt-2 text-xl font-extrabold">Your personal results</h2>
              <dl className="mt-5 grid grid-cols-2 gap-4">
                <div><dt className="text-sm text-paper/75">Total points</dt><dd className="mt-2 text-3xl font-bold" aria-label="Total points unavailable">—</dd></div>
                <div><dt className="text-sm text-paper/75">Answered challenges</dt><dd className="mt-2 text-3xl font-bold" aria-label="Answered challenges unavailable">—</dd></div>
              </dl>
              <p className="mt-5 text-sm leading-relaxed text-paper/75">Your personal results are not available yet. These values are unavailable, rather than zero.</p>
            </article>
            <article className="fan-glass p-5 sm:p-6">
              <p className="tag text-[var(--accent-soft)]">RECENT CHALLENGES</p>
              <h2 className="mt-2 text-xl font-extrabold">Your challenge moments</h2>
              <p className="mt-4 text-sm leading-relaxed text-paper/75">Personal challenge history is not connected yet. You can still explore the existing challenges.</p>
              <Link to="/challenges" className="mt-4 inline-flex min-h-11 items-center pt-2 text-sm font-bold text-[var(--accent-soft)] hover:underline">Explore challenges →</Link>
            </article>
          </section>
          <KnowledgeLevelPage embedded />
        </section>
      </div>
    </FanQuestLayout>
  );
}
