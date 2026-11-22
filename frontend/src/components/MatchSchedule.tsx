import { useEffect, useState } from "react";
import { isTeamId, TEAM_GROUPS, TEAM_THEMES } from "../lib/fanProfile";
import { TEAM_SHORT_NAMES } from "../lib/matchTeams";
import { matchStart, preliminaryMatches, type Match, type TeamToken } from "../lib/schedule";
import "./MatchCenter.css";

const preSemiMatches: Match[] = [
  { dateLabel: "Tuesday", date: "29.12.2026", time: "15:10", gameNumber: "07", left: { key: "torriani", label: "2. Group Torriani" }, right: { key: "cattini", label: "3. Group Cattini" } },
  { dateLabel: "Tuesday", date: "29.12.2026", time: "20:15", gameNumber: "08", left: { key: "cattini", label: "2. Group Cattini" }, right: { key: "torriani", label: "3. Group Torriani" } },
];
const semiFinalMatches: Match[] = [
  { dateLabel: "Wednesday", date: "30.12.2026", time: "15:10", gameNumber: "09", left: { key: "cattini", label: "1. Group Cattini" }, right: { key: "winner", label: "Winner Game 7" } },
  { dateLabel: "Wednesday", date: "30.12.2026", time: "20:15", gameNumber: "10", left: { key: "torriani", label: "1. Group Torriani" }, right: { key: "winner", label: "Winner Game 8" } },
];
const finalMatches: Match[] = [
  { dateLabel: "Thursday", date: "31.12.2026", time: "12:10", gameNumber: "11", left: { key: "final", label: "Winner Game 10" }, right: { key: "final", label: "Winner Game 9" } },
];
const ROUNDS: { name: string; matches: Match[] }[] = [
  { name: "Group stage", matches: preliminaryMatches },
  { name: "Pre-semifinals", matches: preSemiMatches },
  { name: "Semifinals", matches: semiFinalMatches },
  { name: "Final", matches: finalMatches },
];
/** A game counts as live for about two and a half hours after the face-off. */
const LIVE_MS = 150 * 60 * 1000;

const dayLabel = (match: Match) => matchStart(match).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: "Europe/Zurich" });

function TeamLine({ team, own }: { team: TeamToken; own: boolean }) {
  const known = isTeamId(team.key);
  return <span className={`mc-schedule-team${own ? " is-own" : ""}`}>
    {known ? <img src={`/images/logos/${team.key}_logo.png`} alt="" width={22} height={22} /> : <span className="mc-schedule-logo-slot" aria-hidden="true" />}
    <span>{known ? TEAM_SHORT_NAMES[team.key as keyof typeof TEAM_SHORT_NAMES] : team.label}</span>
    {own && <span className="sr-only"> (your team)</span>}
  </span>;
}

/** Tournament schedule as hairline rows grouped by day; shared by /schedule and the Match Center side column. */
export default function MatchSchedule({ ownTeam, showGroups = true }: { ownTeam: string | null; showGroups?: boolean }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 60_000);
    return () => window.clearInterval(timer);
  }, []);

  return <div className="mc-schedule">
    {ROUNDS.map((round) => {
      const days = [...new Set(round.matches.map((match) => match.date))];
      return days.map((date) => {
        const matches = round.matches.filter((match) => match.date === date);
        return <section key={`${round.name}-${date}`} className="mc-schedule-day" aria-label={`${dayLabel(matches[0])}, ${round.name}`}>
          <h3 className="mc-schedule-date">{dayLabel(matches[0])}<span>{round.name}</span></h3>
          <ul>
            {matches.map((match) => {
              const start = matchStart(match).getTime();
              const live = now >= start && now < start + LIVE_MS;
              return <li key={match.gameNumber} className="mc-schedule-row">
                <span className="mc-schedule-when">
                  {live ? <span className="mc-live"><i aria-hidden="true" />Live</span> : <span>{match.time}</span>}
                  <span className="mc-schedule-game">Game {Number(match.gameNumber)}</span>
                </span>
                <span className="mc-schedule-teams">
                  <TeamLine team={match.left} own={match.left.key === ownTeam} />
                  <TeamLine team={match.right} own={match.right.key === ownTeam} />
                </span>
              </li>;
            })}
          </ul>
        </section>;
      });
    })}
    {showGroups && <section className="mc-schedule-day" aria-label="Groups">
      <h3 className="mc-schedule-date">Groups</h3>
      <ul>
        {TEAM_GROUPS.map((group) => <li key={group.name} className="rd-row">
          <span className="rd-row-main"><span className="rd-row-title">{group.name}</span>
            <span className="rd-row-meta">{group.teams.map((id) => TEAM_THEMES[id].name).join(" · ")}</span></span>
        </li>)}
      </ul>
    </section>}
    <p className="mc-schedule-note">Eisstadion Davos · Times in CET · Subject to change.{ownTeam ? " Your team is shown in yellow." : ""}</p>
  </div>;
}
