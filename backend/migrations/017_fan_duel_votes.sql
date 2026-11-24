-- L2 Fan Duel as player battles: one vote per fan and battle, checked against player_stats.
-- battle_key = '<battle>:<player a>:<player b>' (ids sorted). No points; the team bar ranks
-- teams by the share of votes that matched the stats.
CREATE TABLE IF NOT EXISTS fan_duel_votes (
    fan_id          INTEGER NOT NULL REFERENCES fans(fan_id) ON DELETE CASCADE,
    battle_key      TEXT NOT NULL,
    pick_player_id  TEXT NOT NULL,
    matched         BOOLEAN NOT NULL,
    team            TEXT NOT NULL,                 -- the fan's team when voting
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (fan_id, battle_key)
);
CREATE INDEX IF NOT EXISTS fan_duel_votes_team_idx ON fan_duel_votes (team);
