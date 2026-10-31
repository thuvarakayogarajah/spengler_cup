# Hitsch Fan Quest Frontend

React/Vite frontend. The existing onboarding and Fan Quest pages are retained;
the **Goal or Not?** route now talks to the FastAPI MVP in the repository root.
Other pages still contain the original local demo content.

## Run locally

Start PostgreSQL and the API from the repository root as described in the root
README. Then:

```bash
npm ci
npm run dev
```

Open `http://127.0.0.1:5173/`. Vite forwards `/api/*` requests to
`http://127.0.0.1:8000`, so the browser does not need direct database access.

For the connected K1 challenge, the database must contain open `K1` rounds for
the fan's selected level. Without those rounds, the UI explains that setup is
missing. Anonymous session tokens are stored in browser local storage; the API
stores only their hashes.
