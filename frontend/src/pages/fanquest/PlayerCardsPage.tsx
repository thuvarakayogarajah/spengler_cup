import FanQuestLayout from "../../components/FanQuestLayout";
import QuestFooter from "../../components/QuestFooter";
import "./PlayerCardsPage.css";
import { useState } from "react";
import { Link } from "react-router";
import CollectedCards from "./CollectedCards";
import { readFanProfile } from "../../lib/fanProfile";
import { fanProfileDestination } from "../../lib/fanProfileNavigation";

/**
 * Hitsch Fan Quest — Player cards.
 *
 * Shows the designed cards (HC Davos, U.S. Collegiate Selects); the ones a fan collected by
 * playing are marked.
 */

export default function PlayerCardsPage() {
  const [profile] = useState(readFanProfile);

  return (
    <FanQuestLayout profile={profile} pageId="players">
        <div className="fanquest-body players-page space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="tag text-[var(--accent-soft)]">PLAYER CARDS · 2025 REPLAY</p>
              <h1 className="display players-heading quest-page-title">Know the faces <span>on the ice.</span></h1>
              <p className="mt-2 max-w-xl text-sm leading-relaxed text-paper/75">
                The players of the 2025 game HC Davos vs. U.S. Collegiate Selects. Play the games to collect their cards.
              </p>
            </div>
            <span className="rounded-md border border-white/20 bg-[var(--surface)] px-3 py-2 text-xs font-bold text-paper">2025 MATCH DATA · NOT LIVE</span>
          </div>

          <CollectedCards />
          <Link to={fanProfileDestination(profile)} className="players-back-link">Back to Profile <span aria-hidden="true">→</span></Link>
          <QuestFooter />
        </div>
    </FanQuestLayout>
  );
}
