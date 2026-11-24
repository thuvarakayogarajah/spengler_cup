# Hitsch Fan Quest

A mobile-first web app that fans use during Spengler Cup games. It explains why a
scene, a rule or a player mattered, and adapts to the team a fan supports and to how
much they know about ice hockey.

Built by Team 1 (FH Graubünden) for the Thinksport Datahack Challenge 2026.
Submission on Agorize: 24 November 2026.

## The problem

Spengler Cup crowds mix long-time hockey fans with people who rarely watch the sport.
Broadcasts and stats apps speak to the experts. Newcomers miss why a moment mattered,
and the gap between games and intermissions is dead time on their phone.

## Who it is for

| Fan | What they want |
|---|---|
| **Newcomer** (`beginner`) | Short explanations without jargon, few numbers, something fun to do in breaks |
| **Expert** (`expert`) | Detailed stats (xG, shot location, strength), rule references, comparison values |
| **Team fan** | To help their own team win something, not only collect personal points |
| **Neutral fan** | To play along without picking a side |

The same game situation is shown to both levels. Only the explanation and the amount of
detail change; questions and points stay the same, so neither level has an advantage.

## Core idea in one sentence

> Answer questions about the game, collect points and help your team in the Fan Duel.

## How it works

1. **Onboarding:** registration, nickname, team (one of the six Spengler Cup teams or
   neutral) and knowledge level. The colour scheme follows the chosen team.
2. **Challenges** appear at the right moment of a game day:
   - **Before the game:** Prediction of the Day
   - **Short breaks:** Goal or Not?, Tempo Check, Rule Flash
   - **Intermissions:** Period Quiz, Fan Duel, Game Chronicle
3. **Points** are calculated on the server and count toward the fan's team.
4. **Leaderboards** rank teams by average points per participating fan, plus a top 20
   per team.

### Challenges

| Challenge | Code | When | What the fan does | Max points |
|---|---|---|---|---|
| Prediction of the Day | – | Before the game | Predict the final score; editable until puck drop | 10 |
| Goal or Not? | K1 | Short break | Watch a shot clip and call the result | 10 |
| Tempo Check | K2 | Short break | Guess the puck speed in km/h | 10 |
| Rule Flash | K3 | Short break | Answer one question about a hockey rule | 10 |
| Period Quiz | L1 | Intermission | 8 (newcomer) or 10 (expert) questions about the last period | 100 |
| Fan Duel | L2 | Intermission | Call five shot scenes for your team against another team | 50 |
| Game Chronicle | L3 | Intermission | Put the goals and penalties so far in order | 16 |

Prediction points only count in their own leaderboard, not in the Fan Duel.

### Engagement around the challenges

- **Fan pass** with stamps (game days, milestones), badges and a frame that unlocks with
  the fan's level: Rookie (0), Regular (250), Superfan (1000), Legend (2500 points).
- **Daily check-in:** 5, 10, 15, 20, then 25 points per day in a row.
- **Match Center:** replay of a past game on an ice rink, with player positions per event.
- **Player cards:** goals, assists, points, shots and xG per player.
- **Schedule** of all 11 games, 26–31 December 2026 in Davos.
- **Hitsch chatbot:** the ibex mascot answers questions about the app, the schedule and
  hockey rules. It never sees solutions or results, so it cannot give answers away.

## Product principles

| Principle | What it means in the product |
|---|---|
| **Data fidelity** | Every number comes from the match data or the rulebook. Demo values are labelled as such (`Demo …` fans). |
| **Fairness** | One answer per fan and challenge, points calculated on the server, team score as an average so more accounts do not mean more points. |
| **Transparency** | Every points rule is visible and can be explained in one sentence. |
| **Clarity for newcomers** | A newcomer understands the task, how to answer, how points work and how they help their team without help. |
| **Mobile-first** | Usable on a phone next to the TV or in the stadium. |
| **Rights** | No player photos. Mascot, logos, team colours, match data and livestream cleared with the organisers. |

## Data

The prototype uses the real Wisehockey data of the 2025 final
(U.S. Collegiate Selects – HC Davos, 3:6). A Python pipeline validates and enriches the
raw events (zone from the team's view, xG per shot) and writes scenes and player stats
to PostgreSQL. The API never loads raw data. Raw files stay local and are not in Git.

## Current state

**Built**

- Onboarding with team, level and team colour schemes
- All seven challenges, end to end: question, answer, resolution, points
- Team leaderboard, top 20 per team, prediction leaderboard
- Fan pass, levels, daily check-in, player cards, match replay, schedule, chatbot
- Admin endpoint to set knockout teams and final scores
- Demo seed script so leaderboards and Fan Duel are not empty in a demo

**In progress**

- Login through Supabase Auth (email and Google) replacing the app's own email login
  (branch `feat/supabase-login`)

**Not yet done**

- Real break detection: "short break" and "intermission" filter the overview and
  simulate a notification, but are not linked to a live game state yet
- Support for several matches (team names and match ID are still in the config)
- Video timestamp alignment with event times
- A matching game scene for Rule Flash (events do not name rule violations)

## Out of scope

- Livestream integration (until rights are cleared)
- Real prizes
- Player photos

## Ideas for later

From the project plan, not committed: xG tension curve as a live stat, "What if…?" table
calculator, search over players, moments and terms, "invisible work" (key players
without a goal), invitations and play groups, community missions, more game modes
(Build Your Shift, Player Duel).

## Further reading

- [README.md](README.md): setup, pipeline, API endpoints and scoring details
- [docs/vision/projektplan.md](docs/vision/projektplan.md): project plan with MoSCoW priorities (German)
- [docs/vision/protokoll_feedback_buenner.md](docs/vision/protokoll_feedback_buenner.md): feedback meeting notes (German)
