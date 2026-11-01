import type { ReactNode } from "react";
import { fanThemeStyle, getFanTheme, type FanProfile } from "../lib/fanProfile";
import AlpineBackdrop from "./AlpineBackdrop";
import FanQuestHeader from "./FanQuestHeader";
import FanQuestSidebar from "./FanQuestSidebar";
import FanQuestNavigation from "./FanQuestNavigation";

type Props = { profile: FanProfile; pageId: string; pageTitle?: string; children: ReactNode };

/** Shared shell; each existing page keeps its own content, state and actions. */
export default function FanQuestLayout({ profile, pageId, pageTitle, children }: Props) {
  return <main data-fan-page={pageId} data-team-theme={profile.team ?? undefined} style={fanThemeStyle(getFanTheme(profile.team))} className={`fanquest-page min-h-svh grain bg-[var(--page)] text-paper lg:grid ${pageId === "home" ? "home-page" : ""}`}>
    <AlpineBackdrop />
    <FanQuestSidebar profile={profile} />
    <div className="fanquest-content min-w-0">
      <FanQuestHeader profile={profile} pageTitle={pageTitle} />
      <FanQuestNavigation mobile />
      {children}
    </div>
  </main>;
}
