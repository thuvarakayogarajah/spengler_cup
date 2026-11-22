import { teamIdFor } from "../lib/matchTeams";

/** Resolve known tournament teams; keep an honest neutral mark for unknown teams. */
export default function ReplayTeamMark({ name, size = 40 }: { name: string; size?: number }) {
  const team = teamIdFor(name);
  return team
    ? <img className="replay-team-logo" src={`/images/logos/${team}_logo.png`} alt="" width={size} height={size} />
    : <span className="replay-team-placeholder" style={{ width: size, height: size }} aria-hidden="true" />;
}
