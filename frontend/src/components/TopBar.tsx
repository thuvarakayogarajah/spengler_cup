import { useState, type ReactNode } from "react";
import { readFanProfile } from "../lib/fanProfile";
import EventBrandHeader from "./EventBrandHeader";
import FanQuestHeader from "./FanQuestHeader";

/** Landing-page branding and the same two-row header on standalone pages. */
export default function TopBar({ aside, showBack = true }: { aside?: ReactNode; showBack?: boolean }) {
  const [profile] = useState(readFanProfile);
  return showBack
    ? <div className="event-standalone-header"><FanQuestHeader profile={profile} /></div>
    : <div className="quest-landing-header-space"><header className="event-landing-header"><EventBrandHeader aside={aside} /></header></div>;
}
