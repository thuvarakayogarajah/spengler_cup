-- Compatible with both the original Docker volume and the current schema.
-- No account is automatically verified and no historical match data is changed.
ALTER TABLE fans ADD COLUMN IF NOT EXISTS email_normalized TEXT;
ALTER TABLE fans ADD COLUMN IF NOT EXISTS password_hash TEXT;
ALTER TABLE fans ADD COLUMN IF NOT EXISTS email_verified_at TIMESTAMPTZ;
ALTER TABLE fans ADD COLUMN IF NOT EXISTS google_sub TEXT;
ALTER TABLE fans DROP CONSTRAINT IF EXISTS fans_login_complete;
ALTER TABLE fans ADD CONSTRAINT fans_login_complete CHECK (password_hash IS NULL OR email_normalized IS NOT NULL);
CREATE UNIQUE INDEX IF NOT EXISTS fans_email_normalized_uq ON fans (email_normalized) WHERE email_normalized IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS fans_account_nickname_uq ON fans (lower(nickname)) WHERE email_normalized IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS fans_google_sub_uq ON fans (google_sub) WHERE google_sub IS NOT NULL;
CREATE TABLE IF NOT EXISTS fan_sessions (
    session_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    fan_id INTEGER NOT NULL REFERENCES fans(fan_id) ON DELETE CASCADE,
    token_hash CHAR(64) UNIQUE NOT NULL,
    expires_at TIMESTAMPTZ NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS fan_sessions_fan_id_idx ON fan_sessions (fan_id);
CREATE TABLE IF NOT EXISTS email_codes (
    fan_id INTEGER PRIMARY KEY REFERENCES fans(fan_id) ON DELETE CASCADE,
    code_hash CHAR(64) NOT NULL,
    expires_at TIMESTAMPTZ NOT NULL,
    attempts INTEGER NOT NULL DEFAULT 0,
    sent_at TIMESTAMPTZ NOT NULL
);
