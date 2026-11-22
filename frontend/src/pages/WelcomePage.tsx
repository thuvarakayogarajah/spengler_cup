import { Link } from "react-router";
import TopBar from "../components/TopBar";
import { LOGIN_PATH } from "../lib/fanProfileNavigation";
import { CHALLENGES, MAX_POINTS } from "../lib/challengeCatalog";
import "./WelcomePage.css";

const FIRST_GAME = CHALLENGES.find((challenge) => challenge.id === "goal")!;

/** Landing (mobile spec 02): Hitsch and one game to start with, no account needed. */
export default function WelcomePage() {
  return <main className="min-h-svh bg-ink text-paper">
    <TopBar aside={<Link to={LOGIN_PATH} className="landing-login">Log in</Link>} />
    <section className="landing" aria-labelledby="landing-title">
      <img className="landing-mascot" src="/images/mascots/hcd_mascot1.png" alt="Hitsch, the Spengler Cup ibex, in a Davos jersey" width={420} height={420} />
      <div className="landing-copy">
        <p className="landing-kicker">Spengler Cup Davos · 26–31 Dec</p>
        <div className="landing-card">
          <h1 id="landing-title" className="landing-card-title">{FIRST_GAME.title}</h1>
          <p className="landing-card-text">{FIRST_GAME.summary}</p>
          <div className="landing-card-foot">
            <span>+{MAX_POINTS.goal} pts · {FIRST_GAME.duration.replace(/ concept$/, "")}</span>
            <Link to="/challenges/goal-or-not" className="rd-btn is-dark">Play <span aria-hidden="true">→</span></Link>
          </div>
        </div>
        <p className="landing-note">No account needed. Sign up later to keep your points. <Link to="/home" className="rd-link">Look around first</Link></p>
      </div>
    </section>
  </main>;
}
