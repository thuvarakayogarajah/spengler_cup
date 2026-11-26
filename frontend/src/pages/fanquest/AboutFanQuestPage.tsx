import AboutDetails from "./AboutDetails";
import { useState } from "react";
import { Link } from "react-router";
import FanQuestLayout from "../../components/FanQuestLayout";
import QuestFooter from "../../components/QuestFooter";
import { getFanTheme, readFanProfile } from "../../lib/fanProfile";
import { fanProfileDestination } from "../../lib/fanProfileNavigation";
import { TOUR_REPLAY_PATH } from "../../lib/walkthrough";
import "./AboutFanQuestPage.css";

// About in the layout of the Paper redesign: one readable column, a short heading, the four steps
// as numbered rows and the details as plain sections. Drawn in this app's style.

const STEPS = ["Pick your team", "Choose your level", "Play in the breaks", "Every call counts"];

export default function AboutFanQuestPage() {
  const [profile] = useState(readFanProfile);
  const theme = getFanTheme(profile.team);
  const steps = [
    { text: profile.team ? `Back ${theme.name} at the Spengler Cup.` : "Choose your team at the Spengler Cup.", to: fanProfileDestination(profile) },
    { text: "From rookie to expert, you decide.", to: profile.hasProfile ? "/profile?tab=knowledge" : fanProfileDestination(profile) },
    { text: "Quick calls in stoppages. Bigger games between periods.", to: "/challenges" },
    { text: "Earn team points for your predictions.", to: "/challenges?tab=leaderboard" },
  ];

  return <FanQuestLayout profile={profile} pageId="about">
    <div className="fanquest-body about-page">
      <header className="about-head">
        <h1 id="about-title" className="display about-title">About</h1>
        <p className="about-sub">Predict real moments. Learn the game. Back your team.</p>
      </header>

      <section className="about-steps" aria-label="How Fan Quest works">
        {STEPS.map((title, index) => <Link key={title} to={steps[index].to} className="about-step">
          <span className="about-step-number" aria-hidden="true">{index + 1}</span>
          <span className="about-step-main"><span className="about-step-title">{title}</span><span className="about-step-text">{steps[index].text}</span></span>
          <span className="about-step-arrow" aria-hidden="true">›</span>
        </Link>)}
      </section>

      <Link to={TOUR_REPLAY_PATH} className="about-tour">Take the tour again <span aria-hidden="true">→</span></Link>

      <AboutDetails />
      <QuestFooter />
    </div>
  </FanQuestLayout>;
}
