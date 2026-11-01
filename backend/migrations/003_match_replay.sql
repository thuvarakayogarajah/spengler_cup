-- Ergänzt fehlende Objekte aus Abschnitt 6 von db/schema.sql.
-- Voraussetzung: public.events, public.shot_scenes, public.player_stats und
-- public.replay_frames existieren bereits mit den Spalten aus schema.sql.
-- replay_frames und dessen Index werden hier weder angelegt noch verändert.
-- Keine Datenübernahme: Die neuen Tabellen bleiben zunächst leer.
-- Vorhandene Objekte werden übersprungen, nicht ersetzt oder angepasst.
-- Bei abweichenden vorhandenen Definitionen ist eine separate Prüfung nötig.
-- Alle Ergänzungen erfolgen gemeinsam in einer Transaktion.

BEGIN;

CREATE TABLE IF NOT EXISTS public.replay_match_info (
    match_id         SMALLINT PRIMARY KEY CHECK (match_id = 1),
    match_date       DATE,
    home_team_name   TEXT NOT NULL,
    away_team_name   TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS public.replay_players (
    player_id        TEXT PRIMARY KEY,
    team             TEXT NOT NULL CHECK (team IN ('Home', 'Away')),
    full_name        TEXT,
    jersey_number    SMALLINT CHECK (jersey_number BETWEEN 0 AND 99),
    stats_player_id  TEXT UNIQUE REFERENCES public.player_stats(player_id)
);
CREATE INDEX IF NOT EXISTS replay_players_team_idx ON public.replay_players (team);

CREATE TABLE IF NOT EXISTS public.replay_event_details (
    event_index         INTEGER PRIMARY KEY REFERENCES public.events(event_index) ON DELETE CASCADE,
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

-- PostgreSQL bietet kein CREATE VIEW IF NOT EXISTS.
-- Deshalb nur bei fehlendem Objekt anlegen, ohne CREATE OR REPLACE.
DO $migration$
BEGIN
    IF to_regclass('public.replay_timeline') IS NULL THEN
        CREATE VIEW public.replay_timeline AS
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
        FROM public.events e
        JOIN public.replay_frames r USING (event_index)
        LEFT JOIN public.replay_event_details d USING (event_index)
        LEFT JOIN public.shot_scenes s USING (event_index);
    END IF;
END;
$migration$;

COMMIT;
