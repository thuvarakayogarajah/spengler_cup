import { useState } from "react";
import FanQuestLayout from "../../components/FanQuestLayout";
import MatchTabs from "../../components/MatchTabs";
import MatchSchedule from "../../components/MatchSchedule";
import QuestFooter from "../../components/QuestFooter";
import { readFanProfile } from "../../lib/fanProfile";

/** Spengler Cup 2026 schedule, the Schedule tab inside Match. */
export default function SchedulePage() {
  const [profile] = useState(readFanProfile);
  return (
    <FanQuestLayout profile={profile} pageId="schedule" pageTitle="Schedule">
      <div className="rd-page mc-narrow">
        <MatchTabs current="/schedule" />
        <MatchSchedule ownTeam={profile.team} />
      </div>
      <QuestFooter />
    </FanQuestLayout>
  );
}
