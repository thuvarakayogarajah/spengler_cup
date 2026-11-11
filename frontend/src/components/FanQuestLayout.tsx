import "./FanQuestMotion.css";
import { Link } from "react-router";
import type { ReactNode } from "react";
import { fanThemeStyle, getFanTheme, NEUTRAL_THEME, type FanProfile } from "../lib/fanProfile";
import FanQuestHeader, { type ChallengeNotification } from "./FanQuestHeader";
import HitschChat from "./HitschChat";
import RinkBackdrop from "./RinkBackdrop";

type Props = { profile: FanProfile; pageId: string; pageTitle?: string; notification?: ChallengeNotification | null; embedded?: boolean; preview?: boolean; children: ReactNode };

/** Shared shell; each existing page keeps its own content, state and actions. */
export default function FanQuestLayout({ profile, pageId, pageTitle, notification, embedded = false, preview = false, children }: Props) {
  if (embedded) return <>{children}</>;

  return <main data-fan-page={pageId} data-team-theme={profile.team ?? undefined} style={fanThemeStyle({ ...getFanTheme(profile.team), page: NEUTRAL_THEME.page, sidebar: NEUTRAL_THEME.sidebar, surface: NEUTRAL_THEME.surface, surfaceRaised: NEUTRAL_THEME.surfaceRaised, glow: undefined })} className={`fanquest-page min-h-svh grain bg-[var(--page)] text-paper lg:grid ${pageId === "home" ? "home-page" : ""}`}>
    {/* Every page shares the landing page's backdrop: theme glows, rink markings and dot grid. */}
    <RinkBackdrop />
    <div className="fanquest-content min-w-0">
      <FanQuestHeader profile={profile} pageTitle={pageTitle} notification={notification} />
      {preview && <aside className="preview-safety-banner" role="note"><strong>Admin Mode · Isolated preview</strong><p>Synthetic examples only. No admin rights, account changes, saved answers, points or rankings. Any points shown below are simulated in memory.</p><Link to="/challenges">Exit preview</Link></aside>}
      {children}
    </div>
    {/* Hitsch chat button; hides itself while a challenge game is open. */}
    <HitschChat />
  </main>;
}
