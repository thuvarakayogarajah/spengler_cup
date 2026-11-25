import "./FanQuestMotion.css";
import type { ReactNode } from "react";
import { fanThemeStyle, getFanTheme, NEUTRAL_THEME, type FanProfile } from "../lib/fanProfile";
import FanQuestHeader, { type ChallengeNotification } from "./FanQuestHeader";
import ChristmasSnow from "./ChristmasSnow";
import DailyCheckIn from "./DailyCheckIn";
import HitschChat from "./HitschChat";
import RinkBackdrop from "./RinkBackdrop";

type Props = { profile: FanProfile; pageId: string; pageTitle?: string; notification?: ChallengeNotification | null; embedded?: boolean; children: ReactNode };

/** Shared shell; each existing page keeps its own content, state and actions. */
export default function FanQuestLayout({ profile, pageId, pageTitle, notification, embedded = false, children }: Props) {
  if (embedded) return <>{children}</>;

  return <main data-fan-page={pageId} data-team-theme={profile.team ?? undefined} style={fanThemeStyle({ ...getFanTheme(profile.team), page: NEUTRAL_THEME.page, sidebar: NEUTRAL_THEME.sidebar, surface: NEUTRAL_THEME.surface, surfaceRaised: NEUTRAL_THEME.surfaceRaised, glow: undefined })} className={`fanquest-page min-h-svh grain bg-[var(--page)] text-paper lg:grid ${pageId === "home" ? "home-page" : ""}`}>
    {/* Every page shares the landing page's backdrop: theme glows, rink markings and dot grid. */}
    <RinkBackdrop />
    <div className="fanquest-content min-w-0">
      <FanQuestHeader profile={profile} pageTitle={pageTitle} notification={notification} />
      {children}
    </div>
    {/* Snow while the Christmas theme is on (December, or the easter egg in the Hitsch chat). */}
    <ChristmasSnow />
    {/* Hitsch chat button; hides itself while a challenge game is open. */}
    <HitschChat />
    {/* Signed-in fans are checked in on the first page they open each day. */}
    <DailyCheckIn />
  </main>;
}
