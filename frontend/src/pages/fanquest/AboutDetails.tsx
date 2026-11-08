import { Link } from "react-router";

const FAQ = [
  ["Is this showing live Spengler Cup 2026 data?", "Not yet. This hackathon prototype uses historical 2025 match data to preview the 2026 fan experience. No live 2026 feed is connected."],
  ["Can I explore without an account?", "Yes. Guests can explore and watch historical scenes. Create an account and verify your email to submit answers and earn points for your team."],
  ["Why are some challenges locked?", "The concept opens quick games during stoppages and longer rounds during intermissions. Break Mode lets you simulate those phases in this demo."],
  ["Do beginner and expert fans get different situations?", "Both explore the same hockey moments. Beginner uses everyday language and simpler choices; Expert adds terminology and statistics when available. Scoring balance will be tested before a real launch."],
  ["Are the current rankings and points official?", "No. The leaderboard overview contains generated sample accounts and scores. Playable challenges use server-scored demo points. Neither is an official tournament ranking."],
];

/** Content recovered from the pre-redesign About page, with current scoring clarified. */
export default function AboutDetails() {
  return <div className="about-details">
    <section className="about-section" aria-labelledby="when-to-play">
      <p className="tag">Game-day experience</p><h2 id="when-to-play" className="display">When can you play?</h2>
      <div className="about-section-grid"><article><h3>Short Break</h3><p>Quick predictions such as Goal or Not? and Tempo Check fit short stoppages in play.</p></article><article><h3>Intermission</h3><p>Longer breaks leave time for quizzes, Fan Duel and Game Chronicle. The prototype simulates match phases; live timing still needs a live feed.</p></article></div>
    </section>
    <section className="about-section" aria-labelledby="personalized-learning">
      <p className="tag">Personalized learning</p><h2 id="personalized-learning" className="display">One moment. Two perspectives.</h2>
      <p>The hockey moment stays the same. Hitsch adapts the explanation to your selected level.</p>
      <div className="about-section-grid"><article><h3>Beginner</h3><p>“One player is sent to the penalty box, so the other team has one extra player on the ice.”</p></article><article><h3>Expert</h3><p>“A penalty creates a 5-on-4 power play. Context can include shot quality and positioning.”</p></article></div>
      <Link to="/profile?tab=knowledge">Compare knowledge levels <span aria-hidden="true">↗</span></Link>
    </section>
    <section className="about-section" aria-labelledby="intended-points">
      <p className="tag">Fair & transparent</p><h2 id="intended-points" className="display">How points are intended to work.</h2>
      <div className="about-section-grid about-scoring-grid"><article><h3>Goal or Not?</h3><p><strong>Proposal:</strong> 5 base points plus an xG surprise bonus for a correct call; 0 for an incorrect call.</p><p><strong>Current demo:</strong> 10 for a correct call, 0 for a miss. The earlier 2-point participation proposal is not active.</p></article><article><h3>Quizzes</h3><p><strong>Proposal:</strong> usually 10 per correct answer, with possible adjustments for harder questions.</p><p><strong>Current status:</strong> Period Quiz is a concept preview; it does not award account points.</p></article><article><h3>Fan Duel</h3><p>Teams are compared by average points per participating fan, so a larger fan base alone does not win.</p><p><strong>Current demo:</strong> five shot scenes, 10 points per correct answer, 0 per miss. At least five participants are needed for a team's score to count.</p></article></div>
      <Link to="/challenges?tab=leaderboard">Explore the leaderboard <span aria-hidden="true">↗</span></Link>
    </section>
    <section className="about-section" aria-labelledby="data-and-transparency">
      <p className="tag">The data behind the experience</p><h2 id="data-and-transparency" className="display">Built on real hockey. Designed for 2026.</h2>
      <div className="about-section-grid"><article><h3>2025 · Historical match data</h3><p>Replay scenes and match examples come from the Spengler Cup Final: HC Davos vs. U.S. Collegiate Selects. They are recorded moments, not live tracking.</p></article><article><h3>2026 · Intended fan experience</h3><p>Timely challenges, explanations and team engagement are the goal. Live triggers, broadcasts and official rankings are separate integrations; the current leaderboard overview remains simulated.</p></article></div>
      <Link to="/match-center">Explore the match center <span aria-hidden="true">↗</span></Link>
    </section>
    <section className="about-section about-faq" aria-labelledby="faq-title">
      <p className="tag">Good to know</p><h2 id="faq-title" className="display">Frequently asked questions.</h2>
      {FAQ.map(([question, answer]) => <details key={question}><summary><h3>{question}</h3><span aria-hidden="true" className="about-faq-toggle" /></summary><div className="about-faq-answer"><p>{answer}</p></div></details>)}
    </section>
    <section className="about-section about-closing" aria-labelledby="about-closing-title">
      <div><p className="tag">Your quest starts here.</p><h2 id="about-closing-title" className="display">Ready to see hockey differently?</h2><p>Explore the challenges and learn what makes every moment matter.</p></div>
      <Link to="/challenges" className="about-cta">Explore Challenges</Link>
    </section>
  </div>;
}
