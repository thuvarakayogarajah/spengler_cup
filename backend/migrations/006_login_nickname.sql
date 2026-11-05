-- Fans can log in with their nickname, so every account needs its own (case-insensitive).
-- Guests without an account may still share a nickname.
CREATE UNIQUE INDEX IF NOT EXISTS fans_account_nickname_uq
    ON fans (lower(nickname))
    WHERE email_normalized IS NOT NULL;
