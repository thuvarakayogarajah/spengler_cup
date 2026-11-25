import type { TeamId } from "./fanProfile";

// The stamps and badges of the tournament pass (Pass tab of the profile, thank-you window after a game).

// title, how and earned feed the detail sheet that opens when a stamp is tapped: how to unlock it,
// and for a collected one how and when it was unlocked (example data like the rest of the pass).
export type Stamp = { id: string; top: string; main: string; bottom: string; collected: boolean; image?: string; title: string; how: string; earned?: string; on?: string };
export type Tone = "red" | "blue" | "gold";

export const STAMPS: Stamp[] = [
  { id: "d1", top: "Game day", main: "26", bottom: "Dec", collected: true, title: "Game day · 26 Dec", how: "Open Fan Quest on 26 December, the opening day of the Spengler Cup.", earned: "You opened Fan Quest on the opening day and followed the first games.", on: "26 Dec 2026" },
  { id: "d2", top: "Game day", main: "27", bottom: "Dec", collected: true, title: "Game day · 27 Dec", how: "Open Fan Quest on 27 December.", earned: "You came back on day two and played along.", on: "27 Dec 2026" },
  { id: "d3", top: "Game day", main: "28", bottom: "Dec", collected: false, title: "Game day · 28 Dec", how: "Open Fan Quest on 28 December." },
  { id: "d4", top: "Game day", main: "29", bottom: "Dec", collected: false, title: "Game day · 29 Dec", how: "Open Fan Quest on 29 December." },
  { id: "d5", top: "Semi-final", main: "30", bottom: "Dec", collected: false, title: "Semi-final · 30 Dec", how: "Open Fan Quest on semi-final day, 30 December." },
  { id: "d6", top: "Final", main: "31", bottom: "Dec", collected: false, title: "Final · 31 Dec", how: "Open Fan Quest on 31 December, the day of the final." },
  { id: "predict", top: "First", main: "3:2", bottom: "Prediction", collected: false, title: "First prediction", how: "Make your first Prediction of the Day before a game starts." },
  { id: "break", top: "First", main: "+10", bottom: "Break game", collected: false, title: "First break game", how: "Play a break game during a game: Goal or Not?, Tempo Check or Rule Flash." },
  { id: "streak", top: "Check-in", main: "7", bottom: "Day streak", collected: false, title: "7-day streak", how: "Open Fan Quest seven days in a row while signed in." },
  { id: "quiz", top: "Perfect", main: "10/10", bottom: "Period Quiz", collected: false, title: "Perfect Period Quiz", how: "Answer all 10 questions of a Period Quiz correctly." },
  { id: "duel", top: "Won", main: "VS", bottom: "Fan Duel", collected: false, title: "Fan Duel won", how: "Match the stats in most battles of a Fan Duel." },
  { id: "sniper", top: "Level", main: "03", bottom: "Sniper", collected: false, title: "Level 03 · Sniper", how: "Collect 1,000 Fan Quest points to reach the Sniper level." },
];

// Second page: badges for what a fan achieves. Artwork from the Figma file (public/images/badges);
// the two team badges count for fans of that team. Stamps and badges listed in EARNED_STAMPS (fanStamps.ts)
// are earned by playing; the rest are example data.
// Badge artwork is a PNG from Figma; a badge drawn in code (Christmas Hitsch) is an SVG.
const art = (id: string, type: "png" | "svg" = "png") => `/images/badges/${id}.${type}`;
export function badgesFor(team: TeamId | null, teamName: string): Stamp[] {
  return [
    { id: "rookie", top: "Rookie", main: "", bottom: "Graduate", collected: true, image: art("rookie-graduate"), title: "Rookie Graduate", how: "Finish setting up your profile and play your first challenge.", earned: "You set up your profile and played Prediction of the Day.", on: "26 Dec 2026" },
    { id: "matchday", top: "", main: "", bottom: "Matchday", collected: true, image: art("matchday"), title: "Matchday", how: "Follow a whole game in Fan Quest, from puck drop to the final whistle.", earned: "You followed HC Davos vs. U.S. Collegiate Selects all the way through.", on: "26 Dec 2026" },
    { id: "first-pick", top: "First", main: "", bottom: "Pick", collected: true, image: art("first-pick"), title: "First Pick", how: "Choose the team you play for.", earned: `You picked ${teamName} as your team.`, on: "26 Dec 2026" },
    { id: "hattrick", top: "Hat", main: "", bottom: "Trick", collected: false, image: art("hattrick"), title: "Hat Trick", how: "Get three break-game answers right in a row." },
    { id: "sharp-shooter", top: "Sharp", main: "", bottom: "Shooter", collected: false, image: art("sharp-shooter"), title: "Sharp Shooter", how: "In Tempo Check, guess the puck speed within 5 km/h." },
    { id: "final-call", top: "Final", main: "", bottom: "Call", collected: false, image: art("final-call"), title: "Final Call", how: "Predict the exact score of the final on 31 December." },
    { id: "card-collector", top: "Card", main: "", bottom: "Collector", collected: false, image: art("card-collector"), title: "Card Collector", how: "Collect five player cards." },
    { id: "full-roster", top: "Full", main: "", bottom: "Roster", collected: false, image: art("full-roster"), title: "Full Roster", how: "Collect every player card of your team." },
    { id: "hcd-supporter", top: "HCD", main: "", bottom: "Supporter", collected: team === "hcd", image: art("hcd-supporter"), title: "HCD Supporter", how: "Play for HC Davos.", earned: "You chose HC Davos as your team.", on: "26 Dec 2026" },
    { id: "usc-college-crew", top: "USC", main: "", bottom: "College Crew", collected: team === "usc", image: art("usc-college-crew"), title: "USC College Crew", how: "Play for U.S. Collegiate Selects.", earned: "You chose U.S. Collegiate Selects as your team.", on: "26 Dec 2026" },
    { id: "duels", top: "Won", main: "3×", bottom: "Fan Duels", collected: false, title: "3 Fan Duels won", how: "Win three Fan Duels." },
    { id: "top10", top: "Top", main: "10", bottom: "Leaderboard", collected: false, title: "Top 10", how: "Finish in the top 10 of your team's leaderboard." },
  ];
}

/** Booklet colour of a stamp: red game days, blue milestones, gold badges. */
export function toneOf(id: string): Tone {
  const index = STAMPS.findIndex((stamp) => stamp.id === id);
  return index < 0 ? "gold" : index < 6 ? "red" : "blue";
}

/** Secret badge from the easter egg in the Hitsch chat. It only appears in the pass once unlocked. */
export const CHRISTMAS_STAMP: Stamp = {
  id: "christmas-hitsch", top: "", main: "", bottom: "", collected: false, image: art("christmas-hitsch", "svg"),
  title: "Christmas Hitsch", how: "A secret. Hitsch likes it when you say hello more than once.",
};

export function findStamp(id: string): Stamp | undefined {
  if (id === CHRISTMAS_STAMP.id) return CHRISTMAS_STAMP;
  return STAMPS.find((stamp) => stamp.id === id) ?? badgesFor(null, "").find((stamp) => stamp.id === id);
}
