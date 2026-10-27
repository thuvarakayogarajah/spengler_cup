-- Apply once to an existing database created before the Fan Quest API MVP.
ALTER TABLE rounds ADD COLUMN IF NOT EXISTS closes_at TIMESTAMPTZ;
ALTER TABLE fans ADD COLUMN IF NOT EXISTS session_token_hash CHAR(64);

-- Invalidate prior anonymous sessions; their clients must register again.
UPDATE fans
SET session_token_hash = md5(gen_random_uuid()::text) || md5(gen_random_uuid()::text)
WHERE session_token_hash IS NULL;

ALTER TABLE fans ALTER COLUMN session_token_hash SET NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS fans_session_token_hash_idx
    ON fans (session_token_hash);
