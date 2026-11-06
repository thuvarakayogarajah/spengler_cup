-- L3 is now the Game Chronicle: sort goals and penalties in time. Both levels play it;
-- experts also see the score on the cards.
UPDATE games
SET name = 'Spiel-Chronik', levels = '{beginner,expert}'
WHERE game_code = 'L3';
