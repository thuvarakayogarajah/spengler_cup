-- Zuordnung des Replay-Matches: Home = U.S. Collegiate Selects, Away = HC Davos.
-- 004_replay_team_names.sql hatte die Namen auf Home = HC Davos gedreht; damit standen
-- alle Spieler beim falschen Team. Hier werden nur die Teamnamen im einen Matchdatensatz
-- zurückgedreht. Home/Away-Kennzeichen, Spielerpositionen und Torzählung bleiben unverändert.
-- Kein erneuter Import, kein Löschen und kein Zurücksetzen bestehender Daten.

BEGIN;

UPDATE public.replay_match_info
SET home_team_name = 'U.S. Collegiate Selects',
    away_team_name = 'HC Davos'
WHERE match_id = 1
  AND (match_date IS NULL OR match_date = DATE '2025-12-31')
  AND home_team_name = 'HC Davos'
  AND away_team_name = 'U.S. Collegiate Selects';

COMMIT;
