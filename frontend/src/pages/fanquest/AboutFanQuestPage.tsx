import AboutDetails from "./AboutDetails";
import QuestPhoto from "../../components/QuestPhoto";
import { useState, type ReactNode } from "react";
import { Link } from "react-router";
import FanQuestLayout from "../../components/FanQuestLayout";
import QuestFooter from "../../components/QuestFooter";
import { getFanTheme, readFanProfile } from "../../lib/fanProfile";
import { fanProfileDestination } from "../../lib/fanProfileNavigation";
import "./AboutFanQuestPage.css";

const CUP_MASCOT = "/images/mascots/cup_mascot4.png";

function StepIcon({ children }: { children: ReactNode }) {
  return <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{children}</svg>;
}
const STEPS = [
  { title: "Pick your team", icon: <><path d="m5 3 12 17h4v2h-5L4 4M19 3 7 20H3v2h5L20 4" /></> },
  { title: "Choose your level", icon: <><path d="M3 21v-7h4v7M10 21V8h4v13M17 21V2h4v19" /></> },
  { title: "Play in the breaks", icon: <><circle cx="12" cy="13" r="9" /><path d="M10 1h4M12 1v3M12 7v6M18 5l2-2" /></> },
  { title: "Every call counts", icon: <><path d="M8 3h8v8a4 4 0 0 1-8 0V3ZM8 5H3v3a5 5 0 0 0 5 5M16 5h5v3a5 5 0 0 1-5 5M12 15v6M8 22h8" /></> },
];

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
      <section className="about-hero" aria-labelledby="about-title">
        <div className="about-hero-copy">
          <h1 id="about-title" className="display quest-page-title">Hockey is<br /><span className="about-outline">more</span> than<br />a <span className="about-team-accent">score.</span></h1>
          <p className="about-subheading">Feel the action. Understand the game.</p>
          <p>Predict real moments. Learn the game. Back your team.</p>
          <Link to="/challenges" className="about-cta">Explore challenges</Link>
        </div>
        <div className="about-hero-photo"><QuestPhoto team={profile.team} kind="match-center" alt="Spengler Cup hockey atmosphere" /></div>
      </section>

      <section className="about-steps" aria-label="How Fan Quest works">
        {STEPS.map((step, index) => <Link key={step.title} to={steps[index].to} className="about-step">
          <StepIcon>{step.icon}</StepIcon>
          <div><span className="about-step-number">{String(index + 1).padStart(2, "0")}</span><h2>{step.title}</h2><p>{steps[index].text}</p></div>
        </Link>)}
      </section>

      <AboutDetails />
      <img className="about-mascot about-closing-mascot" src={profile.team ? `/images/mascots/${profile.team}_mascot4.png` : CUP_MASCOT} alt={`Hitsch wearing ${theme.name} colours`} onError={(event) => { if (!event.currentTarget.src.endsWith(CUP_MASCOT)) event.currentTarget.src = CUP_MASCOT; }} />
      <QuestFooter />
    </div>
  </FanQuestLayout>;
}
