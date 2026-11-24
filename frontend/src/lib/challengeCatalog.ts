/** Shared existing challenge descriptions and break configuration. */
export type BreakPhase = "short_break" | "intermission";
// Predictions are made before the game, not in a break, so break mode never shows them.
export type MatchPhase = "pre_game" | BreakPhase;
export const PHASE_LABEL: Record<MatchPhase, string> = { pre_game: "Before the game", short_break: "Short break", intermission: "Intermission" };
export type ChallengeId = "predict" | "goal" | "tempo" | "rules" | "period" | "duel" | "chronicle";
// The most points one round of each game can bring (scoring in backend/app/main.py and predictions.py).
export const MAX_POINTS: Record<ChallengeId, number> = { predict: 10, goal: 10, tempo: 10, rules: 10, period: 100, duel: 0, chronicle: 16 };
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
    id: "predict",
    title: "Prediction of the Day",
    kicker: "DAILY PREDICTION",
    summary: "Predict the final score of today's games.",
    unlock: "pre_game",
    when: "Before each game",
    duration: "1–2 games a day",
    detail: "Predict the final score of every Spengler Cup game, overtime and shootout included. Change it as often as you like until puck drop. 10 points for the exact score, 6 for the right goal difference, 3 for the right winner.",
  },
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
    kicker: "PLAYER BATTLES",
    summary: "Player against player. Go with your instinct, the stats come next.",
    unlock: "intermission",
    when: "Intermissions",
    duration: "3 battles",
    detail: "Three battles between a player of your team and one of the opponent, like who scored the most goals tonight. Pick a player card by instinct, compare the stats while the deciding ones stay hidden, then hold the card to bet how sure you are. The result shows the stats and how all fans voted.",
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


/** Where each playable challenge lives. */
export const CHALLENGE_ROUTES: Partial<Record<ChallengeId, string>> = {
  predict: "/challenges/predictions",
  goal: "/challenges/goal-or-not", tempo: "/challenges/tempo-check",
  rules: "/challenges/rule-flash",
  duel: "/challenges/fan-duel", chronicle: "/challenges/game-chronicle",
  period: "/challenges/period-quiz",
};

/** The game suggested after each one, so a fan can go straight on (idea from the Paper redesign). */
export const NEXT_CHALLENGE: Record<ChallengeId, ChallengeId> = {
  rules: "goal", goal: "tempo", tempo: "rules", period: "chronicle", chronicle: "duel", duel: "period", predict: "goal",
};
