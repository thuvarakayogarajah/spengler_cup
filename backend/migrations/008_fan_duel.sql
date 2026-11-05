-- L2 Fan-Duell: a duel has two teams, a time window (the break) and 5 rounds per level.
-- No code wrote duel_sessions before this migration, so leftover test rows are dropped.
DELETE FROM duel_sessions;

ALTER TABLE duel_sessions DROP COLUMN round_ids;
ALTER TABLE duel_sessions
    ADD COLUMN team_left  TEXT NOT NULL,
    ADD COLUMN team_right TEXT NOT NULL,
    ADD COLUMN opens_at   TIMESTAMPTZ NOT NULL,
    ADD COLUMN closes_at  TIMESTAMPTZ NOT NULL;   -- end of the break

-- 5 beginner + 5 expert rounds per duel; each L2 round belongs to exactly one duel.
CREATE TABLE duel_rounds (
    session_id INTEGER NOT NULL REFERENCES duel_sessions(session_id) ON DELETE CASCADE,
    round_id   INTEGER NOT NULL UNIQUE REFERENCES rounds(round_id),
    position   SMALLINT NOT NULL CHECK (position BETWEEN 1 AND 5),
    PRIMARY KEY (session_id, round_id)
);
