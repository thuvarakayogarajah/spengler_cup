# Hitsch Fan Quest Frontend

React/Vite frontend. The existing onboarding and Fan Quest pages are retained;
the **Goal or Not?** route now talks to the FastAPI MVP in the repository root.
Other pages still contain the original local demo content.

**Redesign (Nov 2026):** the UI follows the Paper design (pages 06 Mobile and 07 Desktop): one palette for every fan (ink, rink panels, hairlines, volt for the one main action), Archivo only, a top bar with Home / Challenges / Match / Ranking / Profile on desktop and a bottom tab bar on phones. `src/redesign.css` holds the tokens and shared classes and loads last. `fanThemeStyle()` now returns the neutral palette for every team; the team shows in logos, names and the mascot. The team table below describes the team data, not page colours.

Before the redesign, all Fan Quest pages shared the same seven design variants: six team themes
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

`accentSoft` supplies readable labels such as **Next challenge**; `accent`
supplies action buttons, the hero question mark and the fan-name highlight.
The current six palettes are:

| Team | Page background | Action accent | Secondary accent |
| --- | --- | --- | --- |
| HC Davos | `#071B37` | `#FFD633` | `#53B7FF` |
| SCL Tigers | `#260D18` | `#FF445C` | `#FFD044` |
| Adler Mannheim | `#071A2A` | `#33D4FF` | `#7EB8FF` |
| U.S. Collegiate Selects | `#101938` | `#FF566D` | `#A3C9FF` |
| Frölunda HC | `#06241B` | `#FF515A` | `#38DFB0` |
| Ilves Tampere | `#11230F` | `#FFE03C` | `#8BE86F` |

Older `volt` utilities inside a team-themed page inherit the action accent
rather than forcing Cup yellow. The neutral Cup palette and welcome page
retain their yellow/ice colours.

### Shared alpine design for the seven main pages

Home, Challenges, Leaderboard, Match Center, My Team, Knowledge Level and About share
`src/fanQuestPremium.css`: content widths, header placement, active sidebar
navigation, dark glass cards, button treatments and keyboard focus styles.
`FanQuestLayout.tsx` owns the shell on all seven pages and My Fan Pass.
`FanQuestHeader.tsx` supplies the common branding and profile controls;
`FanQuestSidebar.tsx` supplies one shared browser-profile card, and
`FanQuestNavigation.tsx` uses the same seven routes and SVG icons for the sidebar
and mobile bottom navigation. Per-page copies of these layouts have been removed.
`AlpineBackdrop.tsx` supplies layered, theme-coloured SVG mountains and light ribbons.
No new raster backgrounds, image services or dependencies are used in the app.
The existing `/home` route keeps `HomePage.css` for its hero and dashboard layout.
The large rounded challenge hero uses the existing team mascot without cropping;
the three existing points/team/break cards use dark glass surfaces. Existing
profile checks and saved-team behaviour are retained.
The entire **Your Points** card links to My Fan Pass (or existing profile setup
for guests), while **Your Team** links to the leaderboard. Their destination
labels distinguish personal points/profile from team standings. Personal points
and rank within the selected team are unavailable until a session-bound API
provides them; the home card shows a dash and an explicit unavailable-rank note,
without reusing public sample rankings or assuming zero points.
There is no additional team selector. On phones the hero stacks its text and
mascot and the status cards become a single column. Motion and transparency
preferences are respected, and opaque surfaces support browsers without blur.

The shared header has two rows. `EventBrandHeader` renders the same mountain,
wordmark, opening-game countdown and white Cup logo on the landing page and all
app pages. `FanQuestHeader` adds event dates, the Match Schedule link, Back to
Start, notifications and the existing profile destination in a second row.
`TopBar` reuses these components for onboarding pages. The live countdown is
shared in `EventCountdown` and uses the scheduled Davos opening time in CET.
The brand row stays on one line. Container queries use the actual header width
(including in split-screen): all four units, including animated seconds, remain
visible at every width. “Puck drop in” appears from 768 px. Narrower headers use
compact brand sizes and tighter gaps to keep the full countdown on one line.
Page titles remain 30–42 px.
The home hero uses a 48–64 px, two-line title and a 310 px minimum height on
short desktop viewports; dashboard cards start at 176 px. These are minimums,
not fixed heights: long names, larger fonts and small windows can scroll naturally.
The unchanged guest sign-up panel follows the three dashboard cards.
`--dashboard-title-size`, `--dashboard-radius`, `--dashboard-edge`,
`--dashboard-glass`, `--dashboard-reflection` and `--dashboard-shadow` centralize
the presentation within `.fanquest-page`, deriving colours from the existing
team palette. No `TEAM_THEMES` values are changed by these layout rules.
The alpine ridges sit behind the upper page area; the hero and status cards
use translucent surfaces, inner reflections and restrained edge lighting.

Responsive polish keeps the same routes and navigation items. The desktop
sidebar is 200 px wide and appears at 1200 px; below that width, the same seven-item
bottom navigation is used with safe-area-aware content padding. Short desktop
sidebars scroll independently so the profile button remains reachable. Inactive
navigation labels have increased contrast, while the repeated branding is smaller.
The Home dashboard keeps all three status cards in one row from 640 px, using
more compact card padding in split-screen, and one column below 640 px. The hero stacks below
640 px and scales its mascot without cropping. All content can scroll naturally.

The SVG landscape uses two restrained silhouettes with fewer peaks, softer edges
and a single subtle snow contour. Peaks and stronger edge/fill contrast are
concentrated in the open upper centre-right area, fading behind text on the left.
It starts behind the topbar
and welcome area, fading toward the text and lower page. Glass surfaces use
58% of the opaque team surface (38% in the home hero), softer shadows and
layered reflections. The hero gets a secondary-accent edge reflection and the
primary CTA retains its team-action-colour glow. Colours still derive entirely
from the current theme. Reduced-transparency and no-blur fallbacks stay opaque.

Shared page styles are scoped to `.fanquest-page`; mini-games and
onboarding do not opt into this layout. All seven pages retain their existing
content, filters, calculations and navigation handlers. My Team emphasizes the
existing team logo, while the leaderboard adds visual podium highlights without
changing scores or sorting. `KnowledgeModeRing.tsx` displays the existing selected
Beginner/Expert mode with a mountain motif; it introduces no progress percentage,
extra levels or unlock rules. The extra `--glow` CSS variable exposes the existing
`glow` property for SVG use without changing the theme type or IDs.

Run the profile-state regression checks with `npm run test:profile` (Node 24,
also used by the Docker frontend build).

Beginner and Expert are both available from the start in onboarding and on
the Knowledge Level page. There is no minimum score, 300-point unlock or
automatic promotion. The saved level can be changed at any time and is kept
even for a neutral guest without a completed team profile. Points-based
progression is deferred until the team agrees its rules.

### My Fan Pass and existing profile/session boundaries

Both existing profile entries (topbar and sidebar) use
`fanProfileDestination()` from `src/lib/fanProfileNavigation.ts`:

- Incomplete browser profile: existing `/onboarding/nickname` flow.
- Complete browser profile: existing `/onboarding/confirm?view=pass` route.
- **Profile settings**: plain `/onboarding/confirm`, preserving the complete
  existing onboarding form, editing actions and registration flow.

`FanPassPage.tsx` displays only the existing browser-local nickname, team,
team logo/mascot and Beginner/Expert setting. Direct pass access without a
complete profile redirects to onboarding. This is a demo UI prerequisite,
**not authentication or server-side session validation**. Registration is still
a frontend demo. No extra auth, account storage or profile route was introduced.
The existing K1 API-token session and its **Sitzung beenden** action remain in
Goal or Not; **Open game session controls** links there without creating a session.
Ending that game session retains the existing browser-profile behaviour.

The API source was inspected without calling it or opening a database:

| Available interface | Use/limitation for a personal Fan Pass |
| --- | --- |
| `POST /api/v1/fans` | Creates a fan and returns identity/token in K1; not a read-only current-user endpoint. The pass does not create a new fan. |
| `GET /api/v1/rounds/next`, `POST /api/v1/rounds/{id}/answers` | Existing token-protected game actions; not profile/session-validation or history APIs. The pass does not call them. |
| Public team leaderboards | Not used to infer identity, personal totals or history by nickname. Nicknames are not a safe account identifier. |

Missing account requirements: an existing-session-bound current-fan identity
read, personal total points, answered-challenge count and recent answers with
dates/points. There is also no server-backed learning journey or global account
logout endpoint. These need a separately agreed backend/auth integration.
Until then, statistics show **unavailable** (never fabricated zeroes), recent
challenges use an honest empty state, and the mountain ring shows only the saved
knowledge mode. No public ranking data or other fans' information is copied into
the pass, and no personal API requests are made by this view.

## Run everything with Docker

From the repository root, copy `.env.example` to `.env` if it does not exist
yet, and set the credentials used to initialize your existing database:

```bash
cp -n .env.example .env
docker compose up -d --build
```

Open **http://127.0.0.1:8000/match-center** or **http://127.0.0.1:8000/**.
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

Open `http://127.0.0.1:5174/match-center` or choose **Match Center** directly
after **Leaderboard** in the desktop or mobile navigation. The complete replay,
key-moment example and player-card link live here. **My Team** links to this page
instead of duplicating the replay panel. Old `/replay` URLs redirect to `/match-center`.
The Livestream panel is a clearly labelled placeholder with no player or active
stream link; no broadcast is embedded or available in this prototype.
On wide desktops, the workspace uses more of the available width: a compact
scoreboard and compact period selector sit above the rink. Play/restart, the
progress slider and speed selector share a toolbar directly below the rink,
while both on-ice team lists and the livestream placeholder share a right-hand
column, with the livestream below the players. The event
timeline spans the full workspace width below the rink and sidebar. Player
selection highlights the marker and list entry without opening a separate
selected-player panel. Smaller screens stack the panels. Rink markers
retain their original proportional size and have a minimum visible diameter of
28 CSS pixels so jersey numbers remain readable when the rink becomes narrower;
player list circles stay 28 pixels and buttons retain 44-pixel minimum heights. This page displays recorded player positions
as circles on a 60 × 30 metre rink. **Play/Pause** is directly above the ice;
the speed selector offers 0.25× through 16×. At 1×, one second of recorded
time takes one second, including recorded gaps and breaks. The scoreboard shows the recorded Game Clock. A progress slider covers the
entire recording without displaying a separate recording-time clock and can be used
while playing or paused. All snapshot/timeline pages load before playback.
The segmented selector above the playback controls offers **Full Game**,
**1st**, **2nd**, **3rd**, and any recorded extra periods. Switching sections pauses playback and resets the
slider to that section's first recorded event; it stops at the last recorded
event. A period view excludes the breaks between periods but preserves its
recorded stoppages. Match scores stay cumulative across periods. Periods
without recordings are disabled; recorded extra periods are included when
available. The scoreboard **Game Clock** has an info icon that explains playing
time and recorded stoppages, with an optional expert text selected using the
existing profile level.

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
<InfoQuest topic="clocks" label="Explain Game Clock" />
```

The first topics are `clocks` (beside the Game Clock) and `rinkMarkers`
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
from `frontend/` and open `/match-center` on the URL Vite prints. Expand **See all
events**, combine two type chips with a period and player search, reset the
filters, then compare a row click (pause) with its **▶** button (play). Also try
seeking backwards and selecting events from a different period.

The backend must run separately on port 8000 using the same local PostgreSQL
database as the replay import. From the repository root, in another terminal:

```bash
# First-time setup in your Python environment:
pip install -e .

# Credentials come from .env (the password originally set for your Docker database):
set -a; source .env; set +a
export DATABASE_URL="postgresql+psycopg://$POSTGRES_USER:$POSTGRES_PASSWORD@127.0.0.1:5432/$POSTGRES_DB"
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


### Shared dashboard animations

`components/FanQuestMotion.css` applies the existing `rise`/`fade` motion to
cards, statistics and visible leaderboard panels, with consistent button
hover/press transitions and visible keyboard focus. Effects use theme tokens;
replay controls retain their existing interaction styles. No animation dependency
was added. Transforms and opacity avoid reflow; hero text reuses the landing
page's `FillText` component with a static inline outline variant. Outlined words
stay empty on every page; the fill overlay and its animation have been removed.

The existing Home slogan ticker pauses on hover and keyboard focus, without a
visible pause button. With reduced motion it becomes a static, horizontally
scrollable ribbon. Reduced-motion users also receive static outlined text,
static progress arcs and no dashboard entrance/hover movement.

`KnowledgeModeRing` accepts optional real `{ completed, total }` learning totals.
`lib/knowledgeProgress.ts` validates these totals before deriving a percentage.
Only valid supplied totals produce an animated progress arc and accessible
progress value. The current Knowledge Level page provides no learning totals:
Beginner/Expert remain freely selectable modes, with no invented percentages or
progress earned by switching modes. A mode change only fades its label.

Validation: `npm run build` includes the TypeScript project check. Existing tests
are `test:profile`, `test:info`, `test:replay` and `test:timeline`; optional progress
validation runs with `node --test tests/knowledgeProgress.test.mjs` in `frontend/`.


### Simulated break notifications

On Challenges, selecting **Short break** opens the notification panel with
**Goal or Not?**. **Intermission** lists **Period Quiz** and **Fan Duel**, both
labelled Intermission Quiz. The badge counts the currently offered, uncompleted
challenges. Selecting another phase clears the notification when no games open.
The bell reopens the panel; its close button or Escape dismisses it.

The themed panel is portalled to the document body so it stays visible when the
phase controls are scrolled into view on mobile. Links to intermission previews
carry the explicitly simulated phase in router state. These are local demo UI
notifications, not browser push notifications or live match triggers; no backend,
permissions request, scoring or authentication change is involved.
