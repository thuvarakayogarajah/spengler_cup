-- K3 Rule Flash now also has expert questions (finer points of the rules).
UPDATE games
SET levels = '{beginner,expert}'
WHERE game_code = 'K3';
