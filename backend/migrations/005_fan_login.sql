-- Gast-Fans können zu einem Account mit E-Mail und Passwort hochgestuft werden.
ALTER TABLE fans ADD COLUMN email_normalized TEXT;
ALTER TABLE fans ADD COLUMN password_hash TEXT;

ALTER TABLE fans ADD CONSTRAINT fans_login_complete
    CHECK ((email_normalized IS NULL) = (password_hash IS NULL));

CREATE UNIQUE INDEX fans_email_normalized_uq
    ON fans (email_normalized)
    WHERE email_normalized IS NOT NULL;

CREATE TABLE fan_sessions (
    session_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    fan_id     INTEGER NOT NULL REFERENCES fans(fan_id) ON DELETE CASCADE,
    token_hash CHAR(64) UNIQUE NOT NULL,
    expires_at TIMESTAMPTZ NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX fan_sessions_fan_id_idx
    ON fan_sessions (fan_id);
