-- Google sign-in can create an account before the fan has picked a team. Such an account may
-- choose its team once. Every other account keeps the team fixed at registration.
-- Existing accounts count as chosen, so nothing changes for them.
ALTER TABLE fans ADD COLUMN IF NOT EXISTS team_chosen BOOLEAN NOT NULL DEFAULT TRUE
