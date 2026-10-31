# Hitsch Fan Quest Frontend

React/Vite frontend. The existing onboarding and Fan Quest pages are retained;
the **Goal or Not?** route now talks to the FastAPI MVP in the repository root.
Other pages still contain the original local demo content.

All Fan Quest pages share the same seven design variants: six team themes
and the neutral Spengler Cup look with near-black backgrounds, yellow/ice
accents and the Cup mascot wherever a mascot is shown. Home, Challenges,
Leaderboard, My Team, Knowledge Level, About, player cards, schedule and replay
switch to the chosen team theme only after a non-empty nickname, a valid team
and a knowledge level have been saved. A partial profile or a saved team
alone stays neutral. Team selection starts without a preselected team.
My Team and the leaderboard do not assign a team to guests. Colours belonging
to actual match teams, player cards and standings still describe those teams.
This is demo-profile personalization, not account authentication.

Team themes use dark tinted backgrounds, subtle ambient gradients and translucent
glass panels. The shared palette in `src/lib/fanProfile.ts` supplies surfaces,
accents and glow colours; `src/themeGlass.css` applies the treatment only below
`data-team-theme` roots. `fan-glass` marks content panels, and `fan-glass-nav`
marks navigation. HCD uses blue/yellow accents aligned with its mascot. Neutral
Cup pages keep their matte black/yellow/ice look. Rink surfaces and team-specific
player-card data colours are retained. Reduced-transparency preferences and
browsers without backdrop blur get opaque panel backgrounds.

Colour roles are consistent across the themes: `accentSoft` supplies readable
team-colour labels such as **Next challenge** (blue for HCD/MAN/USC, red for SCL,
green for FHC/ILV). `accent` supplies action buttons, the hero question mark and
the fan-name highlight: yellow for HCD/SCL/ILV, red for MAN/USC/FHC. Older `volt`
utilities inside a team-themed page inherit this action accent rather than
forcing Cup yellow. The neutral Cup palette and welcome page retain their
yellow/ice colours. The Home **Goal or Not?** hero keeps square corners.

Run the profile-state regression checks with `npm run test:profile` (Node 24,
also used by the Docker frontend build).

Beginner and Expert are both available from the start in onboarding and on
the Knowledge Level page. There is no minimum score, 300-point unlock or
automatic promotion. The saved level can be changed at any time and is kept
even for a neutral guest without a completed team profile. Points-based
progression is deferred until the team agrees its rules.

## Run everything with Docker

From the repository root, copy `.env.example` to `.env` if it does not exist
yet, and set the credentials used to initialize your existing database:

```bash
cp -n .env.example .env
docker compose up -d --build
```

Open **http://127.0.0.1:8000/replay** or **http://127.0.0.1:8000/**.
This builds the frontend and backend together using `Dockerfile.web` and
connects them to the existing database volume. No separate Vite or Uvicorn
process is needed. Stop any separately running backend on port 8000 first.
After source changes, run the same build/start command again.

The database credentials can also come from exported `POSTGRES_*` variables;
these take precedence over `.env`. No migrations or match imports run on
startup, and existing data is retained. Without replay data the rink stays empty.

## Run locally with Vite

Start PostgreSQL and the API from the repository root as described in the root
README. Then:

```bash
npm ci
npm run dev
```

Open `http://127.0.0.1:5173/`. Vite forwards `/api/*` requests to
`http://127.0.0.1:8000`, so the browser does not need direct database access.

If an older Docker frontend already occupies port 5173, start this checkout on
a separate port:

```bash
npm run dev -- --host 127.0.0.1 --port 5174 --strictPort
```

Open `http://127.0.0.1:5174/replay` for the match replay, or choose
**My Team → Open match replay**. This page displays recorded player positions
as circles on a 60 × 30 metre rink. **Play/Pause** is directly above the ice;
the speed selector offers 0.25× through 16×. At 1×, one second of recorded
time takes one second, including recorded gaps and breaks. Replay time starts
at 0:00 at the first snapshot; the scoreboard separately shows the recorded
event clock. The time slider covers the entire recording and can be used
while playing or paused. All snapshot/timeline pages load before playback.
The segmented selector above the playback controls offers **Full Game**,
**1st**, **2nd**, **3rd**, and any recorded extra periods. Switching sections pauses playback and resets the
slider to that section's first recorded event; it stops at the last recorded
event. A period view excludes the breaks between periods but preserves its
recorded stoppages. Match scores stay cumulative across periods. Periods
without recordings are disabled; recorded extra periods are included when
available. The timer is labelled **Recording Time** (relative to the selected
section), and the scoreboard **Game Clock**. Both labels have an info icon
that opens the shared clock explanation, with an optional expert text selected
using the existing profile level, directly beside the clocks.

**Who's on the ice?** lists only players in the current position snapshot,
not the complete roster. Clicking a circle or list entry selects the same
player in both views. Shared name/jersey formatting uses only valid recorded
jersey numbers (integers 0–99), never player identifiers. Unknown numbers remain dots.

### Reusable Info Quests

`src/components/InfoQuest.tsx` provides an on-demand explanation using a native
dialog for Escape, keyboard focus containment and returning focus to the info
button. Desktop uses a compact panel anchored to the button; mobile uses a
bottom sheet. Background clicks and the close button dismiss it. Opening an
explanation does not change replay time or start another timer.

Texts are registered centrally in `src/lib/infoQuests.ts`. Every topic has a
required `default` explanation and optional `variants.beginner` and
`variants.expert` texts. `InfoQuest` reuses `readFanProfile().level` and refreshes
it when opened. Missing variants always fall back to `default`; visitors without
a saved level default to Beginner. The clocks topic includes the previously
specified expert explanation. Topics without specialized text remain shared.
Onboarding and the Knowledge Level page keep their existing behaviour. No new mode selection,
automatic opening, quiz, points or badge system is introduced. For example:

```tsx
<InfoQuest topic="clocks" label="Explain Game Clock and Recording Time" />
```

The first topics are `clocks` (used by both clock labels) and `rinkMarkers`
(beside **Who's on the ice?**). Add another topic centrally with a standard explanation,
then use its typed topic key wherever the explanation is needed.

Run `npm run test:info` for synthetic-only content/profile, jersey-number and
team-colour checks, optional-text fallbacks and snapshot-based player selection.
Existing profile, replay and timeline checks remain
`test:profile`, `test:replay` and `test:timeline`; `npm run build` also runs TypeScript.

### One replay for both levels

`MatchReplayPage` keeps the same rink, event timeline, controls and single
playback clock for every level. `ReplayPlayersPanel` displays the current
snapshot using the page's shared player selection and recorded metadata.
It accepts an optional `renderExpertDetails(selection)` callback for future
approved statistics. That callback is used only for an expert profile and a
player present in the current snapshot. The page does not supply it yet,
so no expert statistics are shown or fetched and no placeholder values exist.

Before expanding Expert, agree which additional explanations and statistics
are useful, their verified data fields and whether they describe the selected
event, period or whole match. Then supply the player-details callback and add
optional topic texts. More demanding challenges can use the existing level
setting and shared challenge pages once the team has agreed the content.
No second replay player, additional timer, rewards system or database schema
is introduced by this preparation.

Replay team labels still come from `/api/v1/replay/match`; colours follow the
team names independently of Home/Away. Existing migration `004_replay_team_names.sql`
sets HC Davos as Home and USC as Away following the earlier confirmed mapping.
This UI update does not reverse that mapping or change the migration; a conflicting
dataset assignment needs separate confirmation without guessing from screen order.

A black puck marks the available location of a puck-related event. Shot
arrows connect recorded shot start/end coordinates, with gold highlighting
for goal shots. Missing coordinates produce no marker or arrow. Players
hold their recorded positions until the next snapshot; there is no continuous
puck tracking or invented movement between events.

Run `npm run test:replay` for clock, seeking, coordinate and pagination checks
using artificial test records only.

### Event timeline

The event timeline below the rink shows up to six highlights around the current
replay event. **See all events** expands a separate browser with combined period,
multiple event-type and case-insensitive text filters. Search includes primary
and secondary players, roster names/numbers, both teams, event types and recorded
results/descriptions. Reset clears all filters. Results render 25 rows per page.
The compact view follows the replay section; the expanded filters can search the
whole match without moving the replay.

Select an event row to seek to its exact recorded moment and pause. Use its
**▶** button to play from up to three seconds before the event and scroll back
to the ice. A highlighted selection identifies the chosen event while the rink,
clock and cumulative score follow the existing playback clock. When viewing a
single period, selecting an event in another period opens that period; lead-in
is clamped to the first available snapshot in that section. Events with equal
timestamps are ordered by event ID and can be individually selected while paused.

The existing `/api/v1/replay/timeline` response already contains the optional
detail fields needed here; no new endpoint or database change is required.
Missing names/details stay absent rather than being filled with mockup content.

Run `npm run test:timeline` for synthetic-only filter, ordering, lead-in and
seek/pause tests, including 0.5×, 1×, 2×, 4× and restoring the score when rewinding.
To try the UI locally with the Docker backend already running, use `npm run dev`
from `frontend/` and open `/replay` on the URL Vite prints. Expand **See all
events**, combine two type chips with a period and player search, reset the
filters, then compare a row click (pause) with its **▶** button (play). Also try
seeking backwards and selecting events from a different period.

The backend must run separately on port 8000 using the same local PostgreSQL
database as the replay import. From the repository root, in another terminal:

```bash
# First-time setup in your Python environment:
pip install -e .

# Use the password originally set for your Docker database:
export DATABASE_URL='postgresql+psycopg://fan_quest:lokales-passwort@127.0.0.1:5432/fan_quest'
uvicorn backend.app.main:app --reload --host 127.0.0.1 --port 8000
```

PostgreSQL must already be running (`docker compose up -d db`, with the
`POSTGRES_*` variables set as described in the root README). The replay page
uses `/api/v1/replay/match`, `/players`, `/frames`, and `/timeline` under the
same `/api/v1/replay` prefix. Without imported frames it shows an empty rink;
failed requests show an error and a retry action. It does not substitute
invented positions or interpolate missing snapshots.

The Render website uses its deployed code and hosted database. Local source
changes and Docker data do not automatically appear on Render.

For the connected K1 challenge, the database must contain open `K1` rounds for
the fan's selected level. Without those rounds, the UI explains that setup is
missing. Anonymous session tokens are stored in browser local storage; the API
stores only their hashes.
