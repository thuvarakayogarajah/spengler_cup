import { useState } from "react";
import { Link } from "react-router";
import FanQuestLayout from "../../components/FanQuestLayout";
import QuestFooter from "../../components/QuestFooter";
import { CHALLENGES, MAX_POINTS, PHASE_LABEL, type ChallengeId } from "../../lib/challengeCatalog";
import { fanMascot, isTeamId, readFanProfile } from "../../lib/fanProfile";
import { matchStart, preliminaryMatches, type Match, type TeamToken } from "../../lib/schedule";
import { useSignedIn } from "../../lib/useSignedIn";
import "./HomePage.css";

// The challenge that is open now, and the other open ones listed beside it.
const FEATURED: ChallengeId = "goal";
const ALSO_OPEN: ChallengeId[] = ["predict", "tempo", "duel"];
const GAME_ROUTES: Partial<Record<ChallengeId, string>> = {
  predict: "/challenges/predictions", goal: "/challenges/goal-or-not", tempo: "/challenges/tempo-check",
  rules: "/challenges/rule-flash", duel: "/challenges/fan-duel", chronicle: "/challenges/game-chronicle",
  period: "/challenges/period-quiz",
};
// A match still counts as "next" until roughly its final buzzer.
const MATCH_LENGTH_MS = 3 * 60 * 60 * 1000;

const loginPath = (next: string) => `/register?mode=login&next=${encodeURIComponent(next)}`;
const challenge = (id: ChallengeId) => CHALLENGES.find((item) => item.id === id)!;
const zurichDay = (date: Date) => date.toLocaleDateString("en-CA", { timeZone: "Europe/Zurich" });

function nextMatch(now: Date): Match | null {
  return preliminaryMatches.find((match) => matchStart(match).getTime() + MATCH_LENGTH_MS > now.getTime()) ?? null;
}

/** "Tonight" / "Today" on match day, otherwise the weekday and date. */
function matchDay(match: Match, now: Date) {
  const start = matchStart(match);
  if (zurichDay(start) === zurichDay(now)) return { heading: Number(match.time.slice(0, 2)) >= 18 ? "Tonight" : "Today", day: "" };
  return { heading: "Next match", day: start.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: "Europe/Zurich" }) };
}

function TeamSide({ team }: { team: TeamToken }) {
  return <span className="home-team">
    {isTeamId(team.key)
      ? <img src={`/images/logos/${team.key}_logo.png`} alt="" width={40} height={40} />
      : <span className="home-team-blank" aria-hidden="true" />}
    <span className="home-team-name">{team.label}</span>
  </span>;
}

export default function HomePage() {
  const [profile] = useState(readFanProfile);
  const [now] = useState(() => new Date());
  const signedIn = useSignedIn();
  const playTo = (id: ChallengeId) => {
    const route = GAME_ROUTES[id] ?? "/challenges";
    return signedIn ? route : loginPath(route);
  };

  const featured = challenge(FEATURED);
  const match = nextMatch(now);
  const day = match ? matchDay(match, now) : null;

  return <FanQuestLayout profile={profile} pageId="home">
    <div className="rd-page home">
      <h1 className="sr-only">{signedIn ? `Welcome, ${profile.nickname}` : "Your team. Your quest."}</h1>
      <div className="rd-two-col home-grid">
        <section className="home-open" aria-labelledby="home-open-title">
          <p className="home-open-kicker">Open now · {PHASE_LABEL[featured.unlock]}</p>
          <h2 id="home-open-title" className="home-open-title">{featured.title}</h2>
          <p className="home-open-text">{featured.summary}</p>
          <div className="home-open-actions">
            <Link to={playTo(FEATURED)} className="rd-btn is-dark home-play">
              {signedIn ? "Play" : "Log in to play"} <span aria-hidden="true">→</span>
            </Link>
            <p className="home-open-meta"><span>+{MAX_POINTS[FEATURED]} pts</span><span>{featured.duration.replace(/ concept$/, "")}</span></p>
          </div>
          <img className="home-open-mascot" src={fanMascot(profile.team)} alt="" />
        </section>

        <aside className="home-side">
          {match && day && <section aria-labelledby="home-match-title">
            <h2 id="home-match-title" className="rd-section-title home-side-title">{day.heading}</h2>
            <Link to="/schedule" className="home-match" aria-label={`${match.left.label} vs ${match.right.label}, ${day.day ? `${day.day}, ` : ""}${match.time}`}>
              <TeamSide team={match.left} />
              <span className="home-match-time">
                <strong>{match.time}</strong>
                {day.day && <small>{day.day}</small>}
              </span>
              <TeamSide team={match.right} />
            </Link>
          </section>}

          <section aria-labelledby="home-also-title" className="home-also">
            <h2 id="home-also-title" className="rd-section-title home-side-title">Also open</h2>
            <ul>
              {ALSO_OPEN.map((id) => {
                const item = challenge(id);
                const meta = id === "predict" && match ? `Closes ${day?.day ? `${day.day.split(" ")[0]} ` : ""}${match.time}` : item.when;
                return <li key={id}>
                  <Link to={playTo(id)} className="rd-row home-row">
                    <span className="rd-row-main">
                      <span className="rd-row-title">{item.title}</span>
                      <span className="rd-row-meta">{meta}</span>
                    </span>
                    <span className="rd-points-plus" aria-label={`Up to ${MAX_POINTS[id]} points`}>+{MAX_POINTS[id]}</span>
                  </Link>
                </li>;
              })}
            </ul>
          </section>
        </aside>
      </div>
      <QuestFooter />
    </div>
  </FanQuestLayout>;
}
