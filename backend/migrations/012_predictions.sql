-- Prediction of the Day: the Spengler Cup 2026 games and the fans' score predictions.
-- Knockout games start with placeholders ("Loser Game 1"); the admin sets the real teams,
-- and after each game the final score, which scores the predictions.
CREATE TABLE IF NOT EXISTS matches (
    match_id          INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    game_number       SMALLINT NOT NULL UNIQUE,
    starts_at         TIMESTAMPTZ NOT NULL,
    home_placeholder  TEXT NOT NULL,
    away_placeholder  TEXT NOT NULL,
    home_team         TEXT,                    -- NULL = not known yet, placeholder is shown
    away_team         TEXT,
    home_score        SMALLINT CHECK (home_score >= 0),  -- NULL = no result yet
    away_score        SMALLINT CHECK (away_score >= 0)
);

CREATE TABLE IF NOT EXISTS predictions (
    fan_id      INTEGER NOT NULL REFERENCES fans(fan_id) ON DELETE CASCADE,
    match_id    INTEGER NOT NULL REFERENCES matches(match_id),
    home_score  SMALLINT NOT NULL CHECK (home_score >= 0),
    away_score  SMALLINT NOT NULL CHECK (away_score >= 0),
    points      SMALLINT CHECK (points >= 0),  -- NULL = game not scored yet
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (fan_id, match_id)              -- one prediction per fan and game
);

-- Times are local time in Davos (CET, UTC+1).
INSERT INTO matches (game_number, starts_at, home_placeholder, away_placeholder, home_team, away_team)
VALUES
    (1,  '2026-12-26 15:10+01', 'SCL Tigers',         'Adler Mannheim',          'SCL Tigers',    'Adler Mannheim'),
    (2,  '2026-12-26 20:15+01', 'Frölunda HC',        'U.S. Collegiate Selects', 'Frölunda HC',   'U.S. Collegiate Selects'),
    (3,  '2026-12-27 15:10+01', 'Ilves Tampere',      'Loser Game 1',            'Ilves Tampere', NULL),
    (4,  '2026-12-27 20:15+01', 'HC Davos',           'Loser Game 2',            'HC Davos',      NULL),
    (5,  '2026-12-28 15:10+01', 'Winner Game 1',      'Ilves Tampere',           NULL,            'Ilves Tampere'),
    (6,  '2026-12-28 20:15+01', 'Winner Game 2',      'HC Davos',                NULL,            'HC Davos'),
    (7,  '2026-12-29 15:10+01', '2. Group Torriani',  '3. Group Cattini',        NULL,            NULL),
    (8,  '2026-12-29 20:15+01', '2. Group Cattini',   '3. Group Torriani',       NULL,            NULL),
    (9,  '2026-12-30 15:10+01', '1. Group Cattini',   'Winner Game 7',           NULL,            NULL),
    (10, '2026-12-30 20:15+01', '1. Group Torriani',  'Winner Game 8',           NULL,            NULL),
    (11, '2026-12-31 12:10+01', 'Winner Game 10',     'Winner Game 9',           NULL,            NULL)
ON CONFLICT (game_number) DO NOTHING;
