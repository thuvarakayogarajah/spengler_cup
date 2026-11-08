/** Shared existing challenge descriptions and break configuration. */
export type MatchPhase = "short_break" | "intermission";
export type ChallengeId = "goal" | "tempo" | "rules" | "period" | "duel" | "chronicle";
export const CHALLENGES: {
  id: ChallengeId;
  title: string;
  kicker: string;
  summary: string;
  unlock: MatchPhase;
  when: string;
  duration: string;
  detail: string;
}[] = [
  {
    id: "goal",
    title: "Goal or Not?",
    kicker: "QUICK CHALLENGE",
    summary: "See a shot situation. Predict whether the puck goes in.",
    unlock: "short_break",
    when: "Short breaks",
    duration: "30–90 sec concept",
    detail: "A shot scene is displayed on an ice rink. Choose Goal or No Goal, then discover the result and why the moment mattered.",
  },
  {
    id: "tempo",
    title: "Tempo Check",
    kicker: "QUICK CHALLENGE",
    summary: "Watch a shot. Guess how fast the puck flew.",
    unlock: "short_break",
    when: "Short breaks",
    duration: "30–90 sec concept",
    detail: "A shot is shown without its speed. Set your guess on a slider from 60 to 180 km/h, then see the real speed. The closer you are, the more points you earn.",
  },
  {
    id: "rules",
    title: "Rule Flash",
    kicker: "QUICK CHALLENGE",
    summary: "One quick question about an ice hockey rule.",
    unlock: "short_break",
    when: "Short breaks",
    duration: "1 question",
    detail: "A rule question with four answers and no clock. Your first tap locks the answer, then a sentence or two explains the rule. Beginners get the basics; experts get finer points like the Coach's Challenge.",
  },
  {
    id: "period",
    title: "Period Quiz",
    kicker: "INTERMISSION QUIZ",
    summary: "How well did you follow the last period?",
    unlock: "intermission",
    when: "Intermissions",
    duration: "8–10 questions",
    detail: "Answer questions about the period that just ended. Your first tap locks the answer, and every question shows the solution with a short explanation. Beginners get goals, shots and penalties; experts also get xG and team strength.",
  },
  {
    id: "duel",
    title: "Fan Duel",
    kicker: "INTERMISSION QUIZ",
    summary: "Call five shot scenes and play for your team.",
    unlock: "intermission",
    when: "Intermissions",
    duration: "5 scenes",
    detail: "Five shot scenes during the break. Your points go into your team's average, so the team with the most fans doesn't win automatically. At the end of the break: winning team, top player and the top 20 of each team.",
  },
  {
    id: "chronicle",
    title: "Game Chronicle",
    kicker: "INTERMISSION QUIZ",
    summary: "Put the goals and penalties back in the right order.",
    unlock: "intermission",
    when: "Intermissions",
    duration: "2–5 cards",
    detail: "Goals and penalties from the periods that have ended, as cards without their time. Sort them from first to last, then see the period and clock of each one. Points for every card in the right place, a bonus for a perfect order. Beginners only decide which of two moments came first.",
  },
];

