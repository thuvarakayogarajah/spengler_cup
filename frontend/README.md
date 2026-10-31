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

Run the profile-state regression checks with `npm run test:profile` (Node 24,
also used by the Docker frontend build).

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
as circles on a 60 × 30 metre rink. Use **Previous**, **Next event**, or the
snapshot slider to explore events. Clicking a circle or roster entry selects
the player. Known jersey numbers are shown; unknown numbers remain dots.
The page loads more snapshots when **Next event** reaches the end of a page.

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
