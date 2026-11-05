-- Accounts verify their email with a code, and fans can sign in with Google.
-- An account is now any fan with an email address; Google accounts have no password.
ALTER TABLE fans DROP CONSTRAINT fans_login_complete;
ALTER TABLE fans ADD CONSTRAINT fans_login_complete
    CHECK (password_hash IS NULL OR email_normalized IS NOT NULL);

ALTER TABLE fans ADD COLUMN email_verified_at TIMESTAMPTZ;
ALTER TABLE fans ADD COLUMN google_sub TEXT;

CREATE UNIQUE INDEX fans_google_sub_uq
    ON fans (google_sub)
    WHERE google_sub IS NOT NULL;

-- Accounts from before verification existed keep playing.
UPDATE fans SET email_verified_at = now() WHERE email_normalized IS NOT NULL;

-- One pending code per account, stored as a hash.
CREATE TABLE email_codes (
    fan_id     INTEGER PRIMARY KEY REFERENCES fans(fan_id) ON DELETE CASCADE,
    code_hash  CHAR(64) NOT NULL,
    expires_at TIMESTAMPTZ NOT NULL,
    attempts   INTEGER NOT NULL DEFAULT 0,
    sent_at    TIMESTAMPTZ NOT NULL
);
