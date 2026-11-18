import { useLocation, useNavigate } from "react-router";
import { getFanTheme, type FanProfile } from "../lib/fanProfile";
import { fanProfileDestination, SIGN_UP_PATH } from "../lib/fanProfileNavigation";
import { useSignedIn } from "../lib/useSignedIn";
import FanQuestNavigation from "./FanQuestNavigation";
import AccountButton from "./AccountButton";

export default function FanQuestSidebar({ profile }: { profile: FanProfile }) {
  const navigate = useNavigate();
  const location = useLocation();
  const signedIn = useSignedIn();
  const destination = fanProfileDestination(profile);
  const isPass = location.pathname + location.search === destination && profile.hasProfile;
  // A profile only on this device must never look like a signed-in account.
  const unsaved = profile.hasProfile && !signedIn;
  return <aside className="fanquest-sidebar fan-glass-nav sticky top-0 hidden h-svh flex-col overflow-y-auto border-r border-white/10 bg-[var(--sidebar)] px-4 py-7 lg:flex">
    <div className="mb-9 px-3">
      <img src="/images/background/mountain_white.png" alt="" className="h-12 w-28 object-contain object-left" />
      <p className="display mt-2 text-xl text-paper">Hitsch<span className="text-[var(--accent)]">.</span><br />Fan Quest</p>
    </div>
    <FanQuestNavigation />
    <div className="fanquest-sidebar-profile fan-glass mt-auto border border-white/10 bg-[var(--surface)] p-3">
      <div className="flex items-center gap-3">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white/10 text-[var(--accent-soft)]">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true"><circle cx="12" cy="8" r="4" /><path d="M5 21v-2a7 7 0 0 1 14 0v2" /></svg>
        </div>
        <div className="min-w-0">
          <p className="truncate text-sm font-bold">{profile.nickname}</p>
          <p className="mt-1 text-xs text-paper/75">{profile.hasProfile ? getFanTheme(profile.team).name : "Guest mode"} · {profile.level === "expert" ? "Expert" : "Beginner"}</p>
          <p className="mt-1 text-xs font-bold text-[var(--accent-soft)]">{signedIn ? "Signed in" : "Not signed in"}</p>
        </div>
      </div>
      {unsaved
        ? <button type="button" onClick={() => navigate(SIGN_UP_PATH)} className="arrow-link mt-3 min-h-11 w-full justify-center rounded-full bg-[var(--accent)] px-3 py-2 text-xs text-ink hover:bg-[var(--accent-hover)]">
          Create account <span aria-hidden="true">→</span>
        </button>
        : <button type="button" aria-current={isPass ? "page" : undefined} onClick={() => navigate(destination)} className="arrow-link mt-3 min-h-11 w-full justify-center rounded-full bg-[var(--accent)] px-3 py-2 text-xs text-ink hover:bg-[var(--accent-hover)]">
          {profile.hasProfile ? "My Fan Pass" : "Set up your profile"} <span aria-hidden="true">→</span>
        </button>}
      <AccountButton className="mt-2 min-h-11 w-full rounded-full px-3 py-2 text-xs font-bold text-paper/75 hover:bg-white/10 hover:text-paper disabled:opacity-60" />
    </div>
  </aside>;
}
