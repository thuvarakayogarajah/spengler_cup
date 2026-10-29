-- src/spengler_pipeline/db/schema.sql
-- Gemeinsames Schema für alle Mini-Games (K1, K2, K3, L1, L2, L3)

-- ---------------------------------------------------------------
-- 1) Spieldaten (von der Pipeline befüllt, read-only für die App)
-- ---------------------------------------------------------------

-- Alle bereinigten Events (für L1-Fragen, K3-Szenen, Zeitstrahl)
CREATE TABLE events (
    event_index      INTEGER PRIMARY KEY,
    period           SMALLINT NOT NULL,
    game_clock_s     INTEGER,                 -- Sekunden im Drittel, sobald Spalte gefunden
    event_type       TEXT NOT NULL,
    primary_team     TEXT CHECK (primary_team IN ('Home', 'Away')),
    team_strength    TEXT,
    shot_result      TEXT,
    stoppage_reason  TEXT,
    penalty_reason   TEXT,
    primary_player   TEXT,                    -- Schütze/Ausführender, sobald Spalte gefunden
    assist1_id       BIGINT,
    assist2_id       BIGINT
);

-- Schussszenen (K1, K2, L2, L3)
CREATE TABLE shot_scenes (
    event_index      INTEGER PRIMARY KEY REFERENCES events(event_index),
    xg               REAL NOT NULL CHECK (xg BETWEEN 0 AND 1),
    is_goal          BOOLEAN NOT NULL,
    x_norm           REAL,
    y_norm           REAL,
    distance         REAL,
    angle            REAL,
    shot_speed_kmh   REAL CHECK (shot_speed_kmh IS NULL OR shot_speed_kmh BETWEEN 20 AND 200),
    goalie_x_norm    REAL,                    -- Position gegnerischer Goalie (gespiegelt)
    goalie_y_norm    REAL,
    is_empty_net     BOOLEAN NOT NULL DEFAULT FALSE
);

-- Pausen für den simulierten Zeitstrahl
CREATE TABLE breaks (
    break_id         INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    break_type       TEXT NOT NULL CHECK (break_type IN ('timeout', 'stoppage', 'intermission')),
    period           SMALLINT NOT NULL,
    after_event      INTEGER REFERENCES events(event_index),
    duration_s       INTEGER NOT NULL
);

-- ---------------------------------------------------------------
-- 2) Spiele und Runden
-- ---------------------------------------------------------------

CREATE TABLE games (
    game_code        TEXT PRIMARY KEY CHECK (game_code IN ('K1','K2','K3','L1','L2','L3')),
    name             TEXT NOT NULL,
    break_window     TEXT NOT NULL CHECK (break_window IN ('short', 'long')),
    levels           TEXT[] NOT NULL          -- z. B. '{beginner,expert}'
);

INSERT INTO games VALUES
    ('K1', 'Tor oder nicht?',   'short', '{beginner,expert}'),
    ('K2', 'Tempo-Check',       'short', '{beginner,expert}'),
    ('K3', 'Regel-Blitz',       'short', '{beginner}'),
    ('L1', 'Drittel-Quiz',      'long',  '{beginner,expert}'),
    ('L2', 'Fan-Duell-Runde',   'long',  '{beginner,expert}'),
    ('L3', 'Gefahren-Ranking',  'long',  '{expert}');

-- Eine Runde = eine Frage bzw. eine Szene, von der Pipeline vorab erzeugt.
-- question: was der Fan sieht (Szene, Antwortoptionen) – OHNE Lösung
-- solution: nur auf dem Server, nie ans Frontend schicken
CREATE TABLE rounds (
    round_id         INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    game_code        TEXT NOT NULL REFERENCES games(game_code),
    level            TEXT NOT NULL CHECK (level IN ('beginner', 'expert')),
    period           SMALLINT,                -- für L1 (Fragen zum Drittel)
    question         JSONB NOT NULL,
    solution         JSONB NOT NULL,
    closes_at        TIMESTAMPTZ,             -- NULL = manuell/offen bis beantwortet
    created_at       TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX rounds_game_level_idx ON rounds (game_code, level);

-- L2: mehrere Runden bilden ein Duell während einer Pause
CREATE TABLE duel_sessions (
    session_id       INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    break_id         INTEGER REFERENCES breaks(break_id),
    round_ids        INTEGER[] NOT NULL CHECK (cardinality(round_ids) = 5)
);

-- ---------------------------------------------------------------
-- 3) Fans und Antworten
-- ---------------------------------------------------------------

CREATE TABLE fans (
    fan_id           INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    nickname         TEXT NOT NULL,
    team             TEXT NOT NULL,
    level            TEXT NOT NULL DEFAULT 'beginner' CHECK (level IN ('beginner', 'expert')),
    session_token_hash CHAR(64) UNIQUE NOT NULL,
    created_at       TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE answers (
    fan_id           INTEGER NOT NULL REFERENCES fans(fan_id) ON DELETE CASCADE,
    round_id         INTEGER NOT NULL REFERENCES rounds(round_id),
    session_id       INTEGER REFERENCES duel_sessions(session_id),
    answer           JSONB,                   -- NULL = Zeit abgelaufen
    points           SMALLINT NOT NULL DEFAULT 0 CHECK (points >= 0),
    answered_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (fan_id, round_id)            -- genau eine Antwort pro Fan und Runde
);

-- ---------------------------------------------------------------
-- 4) Auswertungen
-- ---------------------------------------------------------------

-- Teamwertung: Durchschnitt pro Teilnehmer, nicht Summe
CREATE VIEW team_leaderboard AS
SELECT f.team,
       COUNT(DISTINCT f.fan_id)        AS participants,
       ROUND(AVG(COALESCE(t.total_points, 0)), 1) AS avg_points
FROM fans f
LEFT JOIN (SELECT fan_id, SUM(points) AS total_points
      FROM answers GROUP BY fan_id) t USING (fan_id)
GROUP BY f.team;

-- L2: Teamstand pro Duell, erst ab 5 Teilnehmern gewertet
CREATE VIEW duel_standings AS
SELECT a.session_id,
       f.team,
       COUNT(DISTINCT a.fan_id)                         AS participants,
       CASE WHEN COUNT(DISTINCT a.fan_id) >= 5
            THEN ROUND(SUM(a.points)::numeric / COUNT(DISTINCT a.fan_id), 1)
       END                                              AS avg_points
FROM answers a
JOIN fans f USING (fan_id)
WHERE a.session_id IS NOT NULL
GROUP BY a.session_id, f.team;

-- Punkte im Neulingsmodus für das Level-up
CREATE VIEW beginner_progress AS
SELECT a.fan_id, SUM(a.points) AS beginner_points
FROM answers a
JOIN rounds r USING (round_id)
WHERE r.level = 'beginner'
GROUP BY a.fan_id;

-- ---------------------------------------------------------------
-- 5) Spielerkarten
-- ---------------------------------------------------------------

-- Spielerstatistik aus der Pipeline (PlayerStats), Grundlage der Spielerkarten
CREATE TABLE player_stats (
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
CREATE INDEX player_stats_team_idx ON player_stats (team_name);
