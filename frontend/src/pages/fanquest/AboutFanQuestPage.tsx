import AboutDetails from "./AboutDetails";
import { useState } from "react";
import { Link } from "react-router";
import FanQuestLayout from "../../components/FanQuestLayout";
import QuestFooter from "../../components/QuestFooter";
import { getFanTheme, readFanProfile } from "../../lib/fanProfile";
import { fanProfileDestination } from "../../lib/fanProfileNavigation";
import "./AboutFanQuestPage.css";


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
    <div className="fanquest-body about-page rd-page">
      <header className="about-head">
        <h1 id="about-title" className="rd-title">About</h1>
        <p className="rd-sub">Predict real moments. Learn the game. Back your team.</p>
      </header>

      <section className="about-steps" aria-label="How Fan Quest works">
        {STEPS.map((title, index) => <Link key={title} to={steps[index].to} className="rd-row about-step">
          <span className="about-step-number" aria-hidden="true">{index + 1}</span>
          <span className="rd-row-main"><span className="rd-row-title">{title}</span><span className="rd-row-meta">{steps[index].text}</span></span>
          <span aria-hidden="true" className="about-step-arrow">›</span>
        </Link>)}
      </section>

      <AboutDetails />
      <QuestFooter />
    </div>
  </FanQuestLayout>;
}
