# Hitsch Fan Quest

A second-screen companion for ice hockey fans at the Spengler Cup in Davos. During the breaks of
a game, fans play short challenges, score points for their team and learn the game along the
way, guided by Hitsch, the ibex mascot. Every challenge has a beginner and an expert mode.

The prototype is built around one real game, HC Davos vs. U.S. Collegiate Selects on
31 December 2025, using its Wisehockey event and tracking export.

## The challenges

| Challenge | What the fan does |
|---|---|
| Goal or Not? | Watches a scene that stops just before the shot and calls how it ends |
| Tempo Check | Guesses the speed of a shot |
| Rule Flash | Answers a quick question about an ice hockey rule |
| Period Quiz | Answers questions about the period that just ended |
| Fan Duel | Plays five scenes during a break; the fans of two teams compete on average points |
| Game Chronicle | Puts the goals and penalties of the game back in order |
| Prediction of the Day | Predicts the result of the day's games |

Around them: a match replay with player positions, player cards, a fan pass with stamps, a
team leaderboard and a chat with Hitsch.

## How it is built

- **Pipeline** (`src/spengler_pipeline/`): reads the Wisehockey CSV export, cleans and enriches
  the events, computes player statistics and builds the rounds for each challenge.
- **Backend** (`backend/`): FastAPI on PostgreSQL. Accounts, rounds, answers and scoring.
  Points are always calculated on the server.
- **Frontend** (`frontend/`): React, TypeScript, Vite and Tailwind CSS.

## What is not in this repository

The match data and media are not public and are not included:

- the Wisehockey export and everything derived from it (`data/raw/` is empty),
- the video clips of the game scenes (`assets/clips/`),
- the designed player card artwork and some photos.

The code runs without them, but most challenges are built from the match data and the
clips. Without them, Rule Flash and Prediction of the Day are the ones with something to play.

## Running it locally

You need Docker.

```bash
cp .env.example .env          # then choose a database password in .env
docker compose up -d --build
```

The app is then at http://127.0.0.1:8000. The Rule Flash questions are written by hand and
need no match data:

```bash
docker compose exec -e PYTHONPATH=/app/src app python -c "
from backend.app.database import get_engine
from spengler_pipeline.games.rule_flash import build_k3_rounds
print(build_k3_rounds(get_engine()))"
```

With your own Wisehockey export in `data/raw/`, the pipeline and the other challenges can be
built as described in [`docs/SETUP.de.md`](docs/SETUP.de.md) (in German), which also covers
the frontend dev server, the database migrations and the API.

## Tests

```bash
pip install -e ".[dev]"
pytest
```

The tests use synthetic data; the few that need the real export or the clips skip without them.

## License

The source code is available under the [MIT License](LICENSE). It does not cover the team
logos, the mascot artwork or the photos in `frontend/public/images/`, which belong to their
respective owners.
