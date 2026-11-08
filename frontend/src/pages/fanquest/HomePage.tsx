import QuestPhoto from "../../components/QuestPhoto";
import { useState } from "react";
import { Link } from "react-router";
import FanQuestLayout from "../../components/FanQuestLayout";
import QuestFooter from "../../components/QuestFooter";
import { CUP_LOGO, getFanTheme, readFanProfile, type TeamId } from "../../lib/fanProfile";
import { useSignedIn } from "../../lib/useSignedIn";
import { fanProfileDestination } from "../../lib/fanProfileNavigation";
import "./HomePage.css";

const CARDS = [
  { id: "challenges", title: "Challenges", to: "/challenges", action: "Play now", displayTitle: "Chall\u00adenges" },
  { id: "match-center", title: "Match Center", to: "/match-center", action: "Watch replay", displayTitle: "Match Center" },
  { id: "your-team", title: "Your Team", to: "/profile?tab=team", action: "View team", displayTitle: "Your Team" },
  { id: "leaderboard", title: "Leaderboard", to: "/challenges?tab=leaderboard", action: "View rankings", displayTitle: "Leader\u00adboard" },
] as const;

function QuestCard({ card, index, team, destination, action }: { card: typeof CARDS[number]; index: number; team: TeamId | null; destination: string; action: string }) {
  return <Link to={destination} className="quest-card" style={{ animationDelay: `${index * 75}ms` }}>
    <QuestPhoto team={team} kind={card.id} alt="" />
    <span className="quest-card-number" aria-hidden="true">{String(index + 1).padStart(2, "0")}</span>
    <div className="quest-card-content">
      <h2 className="display" aria-label={card.title}>{card.displayTitle}</h2>
      <div className="quest-card-bottom">
        <span className="quest-card-cta">{action}<span className="quest-card-arrow" aria-hidden="true">→</span></span>
      </div>
    </div>
  </Link>;
}

export default function HomePage() {
  const [profile] = useState(readFanProfile);
  const theme = getFanTheme(profile.team);
  const signedIn = useSignedIn();
  return <FanQuestLayout profile={profile} pageId="home">
    <div className="fanquest-body quest-home">
      <section className="quest-intro" aria-labelledby="quest-heading">
        <div className="quest-intro-copy">
          <h1 id="quest-heading" className="display quest-page-title"><span className="quest-heading-group">Your team.</span>{" "}<span className="quest-heading-group quest-heading-accent">Your quest.</span></h1>
          <p>Welcome back, {profile.nickname}.</p>
        </div>
        <Link to={fanProfileDestination(profile)} className="quest-team" aria-label={profile.team ? `View ${theme.name}` : "Choose your team"}>
          <img src={profile.team ? `/images/logos/${profile.team}_logo.png` : CUP_LOGO} alt="" />
          <span className="display">{profile.team ? theme.name : "Choose your team"}</span>
        </Link>
      </section>
      <section className="quest-card-grid" aria-label="Explore your Fan Quest">
        {CARDS.map((card, index) => <QuestCard key={card.id} card={card} index={index} team={profile.team} action={card.id === "challenges" && !signedIn ? "Log in to play" : card.id === "your-team" && !profile.hasProfile ? "Choose team" : card.action} destination={card.id === "challenges" && !signedIn ? "/register?mode=login&next=%2Fchallenges" : card.id === "your-team" && !profile.hasProfile ? fanProfileDestination(profile) : card.to} />)}
      </section>
      <section className="quest-stats" aria-label="Your quest at a glance">
        <Link to={fanProfileDestination(profile)}><span>Your points</span><strong aria-label="Points not available yet">—</strong></Link>
        <Link to="/challenges?tab=leaderboard"><span>Team rank</span><strong aria-label="Team rank not available yet">—</strong></Link>
        <Link to="/schedule"><span>Next game</span><strong>View schedule <span aria-hidden="true">↗</span></strong></Link>
      </section>
      <QuestFooter note="Points & rankings coming soon" />
    </div>
  </FanQuestLayout>;
}
