-- Bestätigte Zuordnung des Replay-Matches: Home = HC Davos, Away = USC.
-- Nur die bisher vertauschten Teamnamen im einen Matchdatensatz korrigieren.
-- Originale Home/Away-Kennzeichen, Spielerpositionen und Torzählung unverändert lassen.
-- Kein erneuter Import, kein Löschen und kein Zurücksetzen bestehender Daten.
-- Bereits korrekte oder andere Match-Metadaten werden nicht geändert.

BEGIN;

UPDATE public.replay_match_info
SET home_team_name = 'HC Davos',
    away_team_name = 'U.S. Collegiate Selects'
WHERE match_id = 1
  AND (match_date IS NULL OR match_date = DATE '2025-12-31')
  AND home_team_name = 'U.S. Collegiate Selects'
  AND away_team_name = 'HC Davos';

COMMIT;
