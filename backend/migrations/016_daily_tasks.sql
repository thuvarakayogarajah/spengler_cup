-- Today on the home page: daily tasks that earn points (for now the "Learn" read with its question).
-- One row per fan, task and day in Davos; the primary key makes every task count once per day.
CREATE TABLE IF NOT EXISTS daily_tasks (
    fan_id      INTEGER NOT NULL REFERENCES fans(fan_id) ON DELETE CASCADE,
    task        TEXT NOT NULL,                 -- 'learn', later also 'goalscorer'
    day         DATE NOT NULL,                 -- calendar day in Davos
    topic       TEXT,                          -- which Learn topic was shown
    answer      TEXT,                          -- the option the fan picked
    points      SMALLINT NOT NULL CHECK (points >= 0),
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (fan_id, task, day)
);
