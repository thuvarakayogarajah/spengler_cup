# Hitsch Fan Quest — GitHub Issue Drafts

Derived from the Hitsch Fan Quest project plan. These drafts have not been
published as GitHub issues because the GitHub authentication token was invalid.

## [MVP] Complete two personalized views of the same game situation

**Labels:** `enhancement`, `frontend`, `priority: high`

As a fan, I want to view the same game situation tailored to my team and hockey
knowledge level so I can compare the personalized experiences.

### Scope

- Present the power-play scene from the 2025 final in two versions: HC Davos in
  Beginner mode and U.S. Collegiate Selects in Expert mode.
- Use the same question, answer options, and scoring in both versions.
- Adapt team colors, tone, and explanation depth to the selected profile.
- Show statistics only when they come from verified game data. Omit unavailable
  statistics or clearly label them as demo values.

### Acceptance criteria

- Both views show the same scene and challenge.
- The Beginner view briefly explains the situation without assuming prior hockey
  knowledge.
- The Expert view shows additional available statistics with clear labels.
- Switching views does not change the question, answers, or score.

## [MVP] Explain challenge rules and scoring in the challenge flow

**Labels:** `enhancement`, `ux`, `priority: high`

As a new fan, I want to understand what to do and how scoring works before and
during a challenge so I can play without additional help.

### Acceptance criteria

- Before a challenge starts, a plain-language explanation describes the task
  and how to submit an answer.
- The scoring rules (10 points for a correct answer, 2 points for participating)
  are visible on every challenge.
- Once submitted, an answer cannot be changed; the reveal explains the result.
- The experience explains how personal points contribute to the selected
  team's score.
- A short explanation is visible by default, with a longer explanation
  available on demand.

## [MVP] Serve team standings and the top 20 fans from backend data

**Labels:** `enhancement`, `backend`, `frontend`, `priority: high`

Replace the generated sample data used by `LeaderboardPage` with data from the
backend API. The API endpoints for team standings and the top 20 fans are
documented in the README. Clearly distinguish seeded or demo data from live
results.

### Acceptance criteria

- The team standings and top-20 list are fetched from the API; the frontend does
  not calculate or fabricate these results locally.
- Team standings use the agreed metric: average points per active fan.
- Ranking and tie-breaking behavior are consistent and documented.
- The UI handles loading, empty, and API error states.
- Seeded or demo data is clearly identified in the UI.

## [MVP] Document and reproducibly export the challenge-scene data contract

**Labels:** `enhancement`, `backend`, `data`, `priority: high`

Define a stable JSON contract for game scenes and challenge statistics so the
data pipeline and application can be developed independently.

### Acceptance criteria

- The schema contains only fields required by the challenge and its views,
  including game time, scene, teams, question/answer references, and available
  statistics.
- Required and optional fields, units, and value provenance are documented.
- The export is reproducible and contains no raw source data.
- Missing values are explained or omitted; they are not represented as zero.
- The frontend can consume a sample export without access to raw data.

## [MVP] Align team and knowledge-level selection with confirmed product rules

**Labels:** `enhancement`, `frontend`, `ux`, `priority: high`

As a fan, I want to select my team and hockey knowledge level when I start so
the interface and explanations match my preferences.

### Product decisions from the project plan

- HC Davos is the default team; all six tournament teams are available.
- A neutral mode is not planned, according to the meeting notes.
- Team switching during a game should be prevented to reduce score manipulation.
- The knowledge level can be changed. The point at which Expert mode unlocks
  still needs confirmation.

### Acceptance criteria

- Onboarding offers all six teams and Beginner/Expert levels, with HC Davos
  selected by default.
- The selection is stored for the session and used by challenges and team
  standings.
- Switching teams during an active game is blocked or resets the session in a
  clear, consistent way.
- The team confirms the Expert-mode unlock rule before implementation; until
  then, the selection behavior is clearly communicated.

## [MVP] Ensure the challenge is readable and usable on mobile

**Labels:** `enhancement`, `accessibility`, `frontend`, `priority: high`

As a fan using the app alongside a game on my phone, I want the challenge,
answer options, and score to be easy to read and operate.

### Acceptance criteria

- Core challenge content fits typical phone screens without horizontal
  scrolling.
- Answer controls are easy to tap and have visible focus states.
- Text and controls remain readable in bright surroundings; contrast and font
  sizes are reviewed.
- The challenge remains usable on desktop.
- A brief phone and desktop review records usability issues and their fixes.

## [Before release] Confirm usage rights for data, logos, and mascots

**Labels:** `legal`, `project`, `priority: high`

Before public release, confirm and document usage rights for Wisehockey
analytics, team logos, team colors, and mascots.

### Acceptance criteria

- Owners and responses from rights holders are documented.
- The public demo contains only approved content.
- Unapproved elements are replaced with neutral placeholders.
- No player photos or unapproved raw data are published.

## [Release] Prepare the deployment, demo seed data, and video backup

**Labels:** `project`, `release`, `priority: medium`

As a project team, we want a stable, clickable demo and a video backup so the
Fan Quest presentation can continue if the network or deployment is unavailable.

### Acceptance criteria

- The web app is available at a public URL and works on phones and desktops.
- Demo data is labeled and provides coherent challenge, team-standing, and
  top-20 examples.
- Credentials and secrets are not committed to the repository.
- A short backup video demonstrates onboarding, a challenge reveal, and the
  team competition.
- The submission and presentation flow is rehearsed before delivery.
