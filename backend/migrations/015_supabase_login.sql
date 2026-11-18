-- Sign-up, login and Google now go through Supabase Auth; a fan row links to its Supabase user.
-- Existing accounts are linked on their first Supabase sign-in by their (confirmed) email.
ALTER TABLE fans ADD COLUMN IF NOT EXISTS supabase_user_id TEXT;
CREATE UNIQUE INDEX IF NOT EXISTS fans_supabase_user_id_uq
    ON fans (supabase_user_id)
    WHERE supabase_user_id IS NOT NULL;

-- Unverified accounts can no longer confirm with a code, so their open sessions end here.
DELETE FROM fan_sessions
WHERE fan_id IN (SELECT fan_id FROM fans WHERE email_verified_at IS NULL);
