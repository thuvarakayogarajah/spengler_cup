-- Apply once to an existing database created before the player cards.
CREATE TABLE IF NOT EXISTS player_stats (
    player_id        TEXT PRIMARY KEY,
    full_name        TEXT NOT NULL,
    jersey_number    SMALLINT CHECK (jersey_number BETWEEN 0 AND 99),
    team_name        TEXT NOT NULL,
    shot_attempts    INTEGER NOT NULL CHECK (shot_attempts >= 0),
    shots_on_goal    INTEGER NOT NULL CHECK (shots_on_goal >= 0),
    goals            INTEGER NOT NULL CHECK (goals >= 0),
    assists          INTEGER NOT NULL CHECK (assists >= 0),
    points           INTEGER NOT NULL CHECK (points >= 0),
    xg_total         REAL NOT NULL CHECK (xg_total >= 0)
);
CREATE INDEX IF NOT EXISTS player_stats_team_idx ON player_stats (team_name);
