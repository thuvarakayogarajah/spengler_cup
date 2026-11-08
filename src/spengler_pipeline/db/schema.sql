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

-- Schussszenen (K1, K2, L2)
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
    ('K3', 'Regel-Blitz',       'short', '{beginner,expert}'),
    ('L1', 'Drittel-Quiz',      'long',  '{beginner,expert}'),
    ('L2', 'Fan-Duell-Runde',   'long',  '{beginner,expert}'),
    ('L3', 'Spiel-Chronik',     'long',  '{beginner,expert}');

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
    team_left        TEXT NOT NULL,
    team_right       TEXT NOT NULL,
    opens_at         TIMESTAMPTZ NOT NULL,
    closes_at        TIMESTAMPTZ NOT NULL      -- end of the break
);

-- 5 beginner + 5 expert rounds per duel. Duel rounds are their own L2 rounds (copies of
-- K1 scenes), so a fan who already called a scene in K1 can still play it in the duel.
CREATE TABLE duel_rounds (
    session_id       INTEGER NOT NULL REFERENCES duel_sessions(session_id) ON DELETE CASCADE,
    round_id         INTEGER NOT NULL UNIQUE REFERENCES rounds(round_id),
    position         SMALLINT NOT NULL CHECK (position BETWEEN 1 AND 5),
    PRIMARY KEY (session_id, round_id)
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
    email_normalized TEXT,                    -- NULL = Gast ohne Account
    password_hash    TEXT,                    -- Argon2, nie das Klartext-Passwort; NULL bei Google
    email_verified_at TIMESTAMPTZ,            -- NULL = Code noch nicht bestätigt
    google_sub       TEXT,                    -- Google-Konto-ID bei "Sign in with Google"
    created_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT fans_login_complete
        CHECK (password_hash IS NULL OR email_normalized IS NOT NULL)
);

CREATE UNIQUE INDEX fans_email_normalized_uq
    ON fans (email_normalized)
    WHERE email_normalized IS NOT NULL;

-- Fans can log in with their nickname: unique per account, guests may share one.
CREATE UNIQUE INDEX fans_account_nickname_uq
    ON fans (lower(nickname))
    WHERE email_normalized IS NOT NULL;

CREATE UNIQUE INDEX fans_google_sub_uq
    ON fans (google_sub)
    WHERE google_sub IS NOT NULL;

CREATE TABLE answers (
    fan_id           INTEGER NOT NULL REFERENCES fans(fan_id) ON DELETE CASCADE,
    round_id         INTEGER NOT NULL REFERENCES rounds(round_id),
    session_id       INTEGER REFERENCES duel_sessions(session_id),
    answer           JSONB,                   -- NULL = Zeit abgelaufen
    points           SMALLINT NOT NULL DEFAULT 0 CHECK (points >= 0),
    answered_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (fan_id, round_id)            -- genau eine Antwort pro Fan und Runde
);

-- One pending email verification code per account, stored as a hash.
CREATE TABLE email_codes (
    fan_id     INTEGER PRIMARY KEY REFERENCES fans(fan_id) ON DELETE CASCADE,
    code_hash  CHAR(64) NOT NULL,
    expires_at TIMESTAMPTZ NOT NULL,
    attempts   INTEGER NOT NULL DEFAULT 0,
    sent_at    TIMESTAMPTZ NOT NULL
);

CREATE TABLE fan_sessions (
    session_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    fan_id     INTEGER NOT NULL REFERENCES fans(fan_id) ON DELETE CASCADE,
    token_hash CHAR(64) UNIQUE NOT NULL,
    expires_at TIMESTAMPTZ NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX fan_sessions_fan_id_idx
    ON fan_sessions (fan_id);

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


-- ---------------------------------------------------------------
-- 6) Prediction of the Day: Spielplan und Tipps der Fans
-- ---------------------------------------------------------------

CREATE TABLE matches (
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

CREATE TABLE predictions (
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

-- ---------------------------------------------------------------
-- 7) Match Replay: Metadaten, Spieler und Event-Snapshots
-- ---------------------------------------------------------------
-- Ergänzung zu den Abschnitten 1–5. Die bestehenden Tabellen
-- events, shot_scenes und player_stats bleiben UNVERÄNDERT.
-- Dieses CREATE-Schema ist für neue Datenbanken gedacht.
-- Bei bereits laufender DB nur die fehlenden Objekte migrieren.

-- Namen der Mannschaften für das eine aktuelle Replay-Match.
-- Der Datensatz wird erst nach Prüfung der Home/Away-Zuordnung befüllt.
CREATE TABLE replay_match_info (
    match_id         SMALLINT PRIMARY KEY CHECK (match_id = 1),
    match_date       DATE,
    home_team_name   TEXT NOT NULL,
    away_team_name   TEXT NOT NULL
);

-- Wisehockey-Tracking-IDs und – falls verifiziert – Trikotnummern.
-- stats_player_id nur setzen, wenn die Zuordnung zu player_stats
-- sicher festgestellt wurde. Fehlende Trikotnummern bleiben NULL.
CREATE TABLE replay_players (
    player_id        TEXT PRIMARY KEY,
    team             TEXT NOT NULL CHECK (team IN ('Home', 'Away')),
    full_name        TEXT,
    jersey_number    SMALLINT CHECK (jersey_number BETWEEN 0 AND 99),
    stats_player_id  TEXT UNIQUE REFERENCES player_stats(player_id)
);
CREATE INDEX replay_players_team_idx ON replay_players (team);

-- Ein Snapshot pro Event; Original-Zeitstempel in Unix-Millisekunden.
-- players enthält ein JSON-Array mit Wisehockey-PlayerId, Team und
-- gemessener x/y-Position (Meter). Optional auch Geschwindigkeit
-- und Richtung. Keine interpolierten Positionen speichern.
-- Für Events ohne Positionsdaten gilt players = [].
CREATE TABLE replay_frames (
    event_index      INTEGER PRIMARY KEY REFERENCES events(event_index) ON DELETE CASCADE,
    timestamp_ms     BIGINT NOT NULL,
    players          JSONB NOT NULL DEFAULT '[]'::jsonb
                     CHECK (jsonb_typeof(players) = 'array'),
    event_start_x    REAL,
    event_start_y    REAL,
    event_end_x      REAL,
    event_end_y      REAL
);
CREATE INDEX replay_frames_timestamp_idx
    ON replay_frames (timestamp_ms, event_index);

-- Zusätzliche Event-Felder für die Replay-Timeline.
-- Diese gehören absichtlich NICHT in die bestehende events-Tabelle,
-- um vorhandene APIs und Mini-Games unverändert zu lassen.
CREATE TABLE replay_event_details (
    event_index         INTEGER PRIMARY KEY REFERENCES events(event_index) ON DELETE CASCADE,
    primary_player_id   TEXT,
    secondary_player_id TEXT,
    secondary_player    TEXT,
    secondary_team      TEXT CHECK (secondary_team IN ('Home', 'Away')),
    pass_result         TEXT,
    pass_speed_kmh      REAL CHECK (pass_speed_kmh IS NULL OR pass_speed_kmh >= 0),
    puck_control_state  TEXT,
    team_strength_type  TEXT,
    event_position      TEXT,
    faceoff_spot        TEXT
);

-- Timeline für den Replay-Player, mit zeitabhängigem Spielstand.
-- Ein Tor wird ausschliesslich bei EventType = 'Goal' gezählt;
-- ShotResult = 'Goal' darf nicht zusätzlich mitzählen.
-- Zeitliche Sortierung nach Timestamp + event_index.
CREATE VIEW replay_timeline AS
SELECT
    e.event_index,
    r.timestamp_ms,
    e.period,
    e.game_clock_s,
    e.event_type,
    e.primary_team,
    e.primary_player,
    d.primary_player_id,
    d.secondary_player,
    d.secondary_player_id,
    d.secondary_team,
    e.team_strength,
    d.team_strength_type,
    e.shot_result,
    d.pass_result,
    d.pass_speed_kmh,
    e.penalty_reason,
    e.stoppage_reason,
    d.puck_control_state,
    d.event_position,
    d.faceoff_spot,
    r.event_start_x,
    r.event_start_y,
    r.event_end_x,
    r.event_end_y,
    s.xg AS shot_xg,
    s.shot_speed_kmh,
    SUM(CASE WHEN e.event_type = 'Goal' AND e.primary_team = 'Home'
             THEN 1 ELSE 0 END)
        OVER (ORDER BY r.timestamp_ms, e.event_index
              ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW) AS home_score,
    SUM(CASE WHEN e.event_type = 'Goal' AND e.primary_team = 'Away'
             THEN 1 ELSE 0 END)
        OVER (ORDER BY r.timestamp_ms, e.event_index
              ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW) AS away_score
FROM events e
JOIN replay_frames r USING (event_index)
LEFT JOIN replay_event_details d USING (event_index)
LEFT JOIN shot_scenes s USING (event_index);
