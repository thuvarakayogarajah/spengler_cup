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
          <h1 id="about-title" className="display">Hockey is<br /><span className="about-outline">more</span> than<br />a <span className="about-team-accent">score.</span></h1>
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

      <section className="about-info" aria-label="About the Fan Quest">
        <div className="about-faq">
          <details>
            <summary><h2>What is the Fan Quest?</h2><span aria-hidden="true" className="about-faq-toggle" /></summary>
            <div className="about-faq-answer">
              <p>Hitsch Fan Quest brings you closer to the game through quick predictions, hockey challenges and explanations. Pick a team and choose Beginner or Expert: the level changes how the moments are explained, and you can switch in your profile.</p>
              <p>You can explore the pages and watch historical replays without an account. To answer challenges and earn points, log in and verify your email address.</p>
              <p>Short challenges are designed for stoppages; longer rounds fit the intermissions. In this prototype, Break mode lets you explore simulated match phases. Period Quiz is still in development.</p>
              <p>The match replay uses historical Spengler Cup 2025 data. It is not a live 2026 feed, and no livestream is currently connected.</p>
              <Link to="/match-center">Explore the match center <span aria-hidden="true">↗</span></Link>
            </div>
          </details>
          <details>
            <summary><h2>How do team points work?</h2><span aria-hidden="true" className="about-faq-toggle" /></summary>
            <div className="about-faq-answer">
              <p>Make your prediction and discover the result. Each playable challenge explains its own scoring rules. You need a signed-in account with a verified email address to submit answers.</p>
              <p>In Fan Duel, teams are compared by average points per participating fan. Having more fans alone does not put a team ahead.</p>
              <p>The leaderboard overview currently shows generated sample fans and scores. Those demo rankings are separate from your account and are not official tournament standings.</p>
              <Link to="/challenges?tab=leaderboard">Explore the leaderboard <span aria-hidden="true">↗</span></Link>
            </div>
          </details>
          <p className="about-data-note">2025 historical data. Built for the 2026 fan experience.</p>
        </div>
        <img className={`about-mascot ${profile.team ? "" : "mix-blend-lighten"}`} src={profile.team ? `/images/mascots/${profile.team}_mascot4.png` : CUP_MASCOT} alt={`Hitsch wearing ${theme.name} colours`} onError={(event) => { if (!event.currentTarget.src.endsWith(CUP_MASCOT)) event.currentTarget.src = CUP_MASCOT; }} />
      </section>
      <QuestFooter />
    </div>
  </FanQuestLayout>;
}
