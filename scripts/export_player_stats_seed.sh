#!/usr/bin/env sh
# Writes backend/seeds/player_stats_seed.sql from the local database, for deployments where the
# pipeline never runs (Render). Contains only processed aggregates per player (player_stats) and
# the link from the replay players to them; no raw match data.
#
# Run from the project folder with the local database up (docker compose up -d db):
#   sh scripts/export_player_stats_seed.sh
# Render loads the file once at startup (backend/app/replay_seed.py, ensure_player_stats_seed).
set -eu

OUT=backend/seeds/player_stats_seed.sql
TMP="$OUT.tmp"

docker compose exec -T db sh -c \
  'pg_dump --data-only --column-inserts --table=public.player_stats -U "$POSTGRES_USER" -d "$POSTGRES_DB"' \
  > "$TMP"

# Links that exist locally are kept as they are; missing ones are added at startup by name
# (backend/app/replay_seed.py, link_replay_players).
docker compose exec -T db sh -c 'psql -v ON_ERROR_STOP=1 -At -U "$POSTGRES_USER" -d "$POSTGRES_DB"' \
  >> "$TMP" <<'SQL'
SELECT format('UPDATE public.replay_players SET stats_player_id = %L WHERE player_id = %L;',
              stats_player_id, player_id)
FROM public.replay_players
WHERE stats_player_id IS NOT NULL
ORDER BY player_id;
SQL

if ! grep -q "INSERT INTO public.player_stats" "$TMP"; then
  rm -f "$TMP"
  echo "No player stats found in the local database; nothing written." >&2
  exit 1
fi
mv "$TMP" "$OUT"
echo "Wrote $OUT ($(grep -c 'INSERT INTO public.player_stats' "$OUT") players, $(grep -c 'UPDATE public.replay_players' "$OUT") replay links)."
