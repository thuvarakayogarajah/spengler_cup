# Spengler-Cup-Datenpipeline

Rohdaten (Events, Spieler) → Validierung → fachliche Anreicherung (Zone, xG)
→ aggregierte Spielerstatistiken + Szenen-Export als JSON. Gebaut für die
Thinksport Datahack Challenge 2026 (Spengler Cup), FH Graubünden.

## Architektur

```
config/column_mapping.yaml     Einzige Stelle mit Wissen über Wisehockey-Spaltennamen,
                               Teamnamen und Eisflächen-Geometrie
data/raw/               Wisehockey-Export (nicht im Git, lokal hineinkopieren)
data/processed/                Pipeline-Output (JSON), git-ignoriert
data/fan_quest.sqlite          Lokale Datenbank (git-ignoriert)
docs/                          Projektdokumentation
backend/app/                   Backend für Fan-Duell und Rangliste
frontend/                      React/Vite-Frontend aus demo_sprengler_cup, jetzt mit K1-API-Anbindung

src/spengler_pipeline/
  cleaning/                    Datenbereinigung (z.B. shots.py)
  domain/models.py             Typisierte, validierte Entitäten (pydantic)
  adapters/
    base.py                    Protocol: EventSource, PlayerSource
    wisehockey_source.py       Liest den Wisehockey-CSV-Export (Koordinaten,
                               IDs, Duplikate, Spielernamen "#19 Name")
  services/
    enrichment.py              Zone aus Teamsicht + xG pro Schuss
    xg_model.py                Ersatz-xG, nur wenn Wisehockey keins liefert
    aggregation.py             Szenen (Schüsse, Tore mit Assists) + Spielerstatistik
  export/json_exporter.py      pydantic -> JSON
  config.py                    Lädt + validiert column_mapping.yaml
  pipeline.py                  Orchestriert alles (Dependency Injection)
  cli.py                       Einstiegspunkt (click)
  exceptions.py                Eigene Exception-Hierarchie
```

**Warum so aufgeteilt:** `domain/` kennt keine Dateiformate, `adapters/` kennt
keine Fachlogik, `services/` kennt kein I/O. Ein Wechsel der Datenquelle
(CSV → API) betrifft nur `adapters/`. Die Pipeline bekommt ihre Datenquellen
per Dependency Injection, dadurch lassen sich Tests ohne Dateien schreiben.

## Was die Pipeline mit den Wisehockey-Daten macht

- **Einlesen:** alles als Text (sonst werden Spieler-IDs zu Kommazahlen wie `123456789.0`),
  Koordinaten `"x,y"` → zwei Zahlen (Meter, Ursprung Eismitte), exakte
  Duplikat-Zeilen werden entfernt.
- **Spieler:** es gibt keine eigene Spielerdatei – die Spielerliste wird aus
  den Spalten `EventPrimary…` und `EventSecondary…` gebaut.
- **Zone:** Wisehockey liefert `HomeTeamZone`/`AwayTeamZone` absolut, die
  Pipeline rechnet das in defensiv/neutral/offensiv aus Sicht des Teams um.
- **xG:** `ShotXG` von Wisehockey wird übernommen. Fehlt es, springt ein
  Ersatzmodell (Distanz + Winkel) ein – ausser bei Schüssen aufs leere Tor.
  Das Feld `xg_source` zeigt, woher der Wert stammt.
- **Tore:** kommen im Export doppelt vor (Shot mit `ShotResult=Goal` + eigenes
  `Goal`-Event mit den Assists). Die Pipeline zählt nur den Shot und hängt die
  Assists aus dem Goal-Event an.

## Schnellstart

Wisehockey-Dateien nach `data/raw/` kopieren, dann im Repo-Ordner:

```bash
pip install -e ".[dev]"
spengler-pipeline
```

Mit eigenen Pfaden (z.B. für ein anderes Spiel – dann auch `match:` in
`config/column_mapping.yaml` anpassen):

```bash
spengler-pipeline \
  --events-path "data/raw/<Match_Events-Datei>.csv" \
  --output-dir data/processed
```

Oder mit Docker (Daten werden hineingemountet, nicht ins Image kopiert):

```bash
docker build -t spengler-pipeline .
docker run --rm -v "$(pwd)/data:/app/data" spengler-pipeline
```

## Backend (MVP)

Das FastAPI-Backend stellt Fan-Sitzungen, K1-Runden, Antwortauswertung und
Teamranglisten bereit. Es nutzt dieselbe PostgreSQL-Datenbank wie die Pipeline.
Die SQL-Datei wird beim allerersten Start eines frischen Postgres-Volumes geladen;
bei einer bereits initialisierten Datenbank müssen neue Schemaänderungen als
Migration angewendet werden. Für eine bestehende Datenbank dieses Update einmal
ausführen: `psql "$DATABASE_URL" -f backend/migrations/001_api_mvp.sql`.

Für Login und K1-Clips braucht eine bestehende Datenbank die Migrationen
`001_api_mvp.sql`, `005_fan_login.sql` und `006_login_nickname.sql` (Login per
E-Mail oder Nickname; Nicknames von Accounts sind deshalb eindeutig). Ohne lokales `psql` geht es über den
Container (Zugangsdaten aus `.env`):

```bash
docker exec -i fan_quest_db sh -c 'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB"' \
  < backend/migrations/001_api_mvp.sql
docker exec -i fan_quest_db sh -c 'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB"' \
  < backend/migrations/005_fan_login.sql
docker exec -i fan_quest_db sh -c 'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB"' \
  < backend/migrations/006_login_nickname.sql
docker exec -i fan_quest_db sh -c 'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB"' \
  < backend/migrations/007_email_verification_google.sql
docker exec -i fan_quest_db sh -c 'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB"' \
  < backend/migrations/008_fan_duel.sql
docker exec -i fan_quest_db sh -c 'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB"' \
  < backend/migrations/009_game_chronicle.sql
docker exec -i fan_quest_db sh -c 'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB"' \
  < backend/migrations/011_rule_flash.sql
docker exec -i fan_quest_db sh -c 'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB"' \
  < backend/migrations/012_predictions.sql
```

### L2 Fan-Duell anlegen

Ein Duell läuft während einer Pause: zwei Teams, ein Zeitfenster und je fünf Szenen
für Neulinge und Experten. Die Szenen sind Kopien von K1-Runden mit `game_code = 'L2'`,
damit Fans eine Szene aus K1 im Duell trotzdem tippen können. Teamnamen müssen genau
`fans.team` entsprechen. Gewertet wird der Durchschnitt pro Teilnehmer; ein Team braucht
mindestens 5 Spieler (`MIN_DUEL_PLAYERS` in `backend/app/main.py`).

```sql
WITH duel AS (
    INSERT INTO duel_sessions (team_left, team_right, opens_at, closes_at)
    VALUES ('HC Davos', 'Team Canada', now(), now() + interval '17 minutes')
    RETURNING session_id
), picked AS (
    SELECT level, question, solution,
           row_number() OVER (PARTITION BY level ORDER BY random()) AS position
    FROM rounds WHERE game_code = 'K1'
), copies AS (
    INSERT INTO rounds (game_code, level, question, solution)
    SELECT 'L2', level, question, solution FROM picked WHERE position <= 5
    RETURNING round_id, level
)
INSERT INTO duel_rounds (session_id, round_id, position)
SELECT duel.session_id, copies.round_id,
       row_number() OVER (PARTITION BY copies.level ORDER BY copies.round_id)
FROM copies CROSS JOIN duel;
```

Endpunkte: `GET /api/v1/duels/current`, `GET /api/v1/duels/{id}/next`,
`GET /api/v1/duels/{id}/standings` (während der Pause) und `GET /api/v1/duels/{id}/result`
(erst nach `closes_at`). Antworten laufen über `POST /api/v1/rounds/{round_id}/answers`;
der Server erkennt die Duell-Runde selbst und wertet sie wie K1.

### Demo-Fans und Ranglisten

Für eine befüllte Demo-Ansicht erzeugt das folgende Skript ausschließlich klar
benannte `Demo …`-Fans und Demo-Antworten. Es verwendet keine Rohdaten, erstellt
keine Login-Konten und überschreibt keine echten Antworten. Zuerst ohne Änderung
prüfen, dann bewusst mit `--apply` schreiben:

```bash
DATABASE_URL="$DATABASE_URL" python scripts/seed_demo_fans.py
DATABASE_URL="$DATABASE_URL" python scripts/seed_demo_fans.py --apply
```

Falls ein geöffnetes Fan Duel mit bereits vorhandenen Duel-Runden existiert,
werden dafür ebenfalls Demo-Antworten ergänzt. Die Demo-Fans tragen das Präfix
`Demo` und sind damit in Fan Duel und API-Ranglisten eindeutig erkennbar.

### Login über Supabase (E-Mail und Google)

Registrierung, Login, Google-Login und die Bestätigungs-E-Mail laufen über
[Supabase Auth](https://supabase.com/docs/guides/auth). Nach dem Login tauscht das
Frontend das Supabase-Token einmal gegen das eigene Session-Cookie der App
(`POST /api/v1/auth/session`); alle anderen Endpunkte, Gäste und Punkte bleiben
unverändert. Supabase gibt erst nach dem Klick auf den Bestätigungslink eine
Session heraus, deshalb gilt jeder so angemeldete Account als bestätigt. Ein
Gast, der sich im selben Browser anmeldet, behält seine Punkte. Bestehende
Accounts werden beim ersten Supabase-Login über ihre E-Mail verknüpft (neues
Passwort nötig, Punkte bleiben). Login mit Nickname gibt es nicht mehr.

| Variable | Zweck |
|---|---|
| `SUPABASE_URL` | Project URL, z.B. `https://<ref>.supabase.co` (Project Settings → API). |
| `SUPABASE_ANON_KEY` | Öffentlicher anon/publishable Key. Nie den `service_role`-Key eintragen. |

Einrichten im Supabase-Dashboard:

1. **Authentication → Providers → Email**: aktiviert, „Confirm email“ an,
   minimale Passwortlänge **10** (wie im Frontend).
2. **Authentication → URL Configuration**: Site URL = öffentliche Adresse der
   App; unter „Redirect URLs“ `https://<deine-app>/signed-in**` und lokal
   `http://localhost:5173/signed-in**` und `http://localhost:8000/signed-in**`.
3. **Google** (optional): Authentication → Providers → Google mit Client-ID und
   Secret aus der Google Cloud Console; dort als „Authorized redirect URI“
   `https://<ref>.supabase.co/auth/v1/callback` eintragen. Ohne Google bleibt
   der Button deaktiviert.
4. **E-Mail-Versand**: Der eingebaute Versand von Supabase stellt nur an
   Mitglieder des Supabase-Projekts zu und ist stark limitiert. Für echte
   Nutzer unter Authentication → Emails → SMTP einen eigenen Anbieter
   eintragen (z.B. Resend mit verifizierter Domain).

`POSTGRES_PASSWORD` gilt nur beim ersten Anlegen des Volumes. Bei einer
bestehenden Datenbank deshalb `DATABASE_URL` aus `.env` bilden:
`set -a; source .env; set +a` und danach
`export DATABASE_URL="postgresql+psycopg://$POSTGRES_USER:$POSTGRES_PASSWORD@localhost:5432/$POSTGRES_DB"`.

K1-Runden mit Videoclips aus `assets/clips/` erzeugt `build_k1_rounds(engine)`.
Achtung: Es ersetzt alle K1-Runden und löscht dabei die Antworten darauf.

### Frontend, Backend und Datenbank gemeinsam mit Docker

Im Projektordner einmalig die lokale Konfiguration vorbereiten:

```bash
cp -n .env.example .env
```

In `.env` die beim ersten Datenbankstart verwendeten Zugangsdaten eintragen.
Eine bestehende Datenbank behält ihr ursprüngliches Passwort. Bereits im
Terminal exportierte `POSTGRES_*`-Variablen haben Vorrang vor `.env`.

Dann alle Dienste starten:

```bash
docker compose up -d --build
```

Öffne **http://127.0.0.1:8000/replay** für das Spielfeld oder
**http://127.0.0.1:8000/** für die Startseite. Die API-Doku liegt unter `/docs`.
`app` baut über die vorhandene `Dockerfile.web` Frontend und Backend in einem
Container und verbindet sich mit der Datenbank über den Compose-Dienst `db`.
Ein separates `npm run dev` oder `uvicorn` ist bei diesem Start nicht nötig.
Ein bereits lokal laufendes Backend auf Port 8000 vorher beenden.

Die vorhandene Datenbank bleibt im selben `pgdata`-Volume erhalten. Beim
App-Start ergänzt `010_auth_bootstrap` einmalig fehlende Auth-Spalten,
Indizes und Sitzungstabellen. Das behebt den Login-Fehler `500` bei älteren
Docker-Volumes (`password_hash` fehlt). Matchdaten und Antworten bleiben
erhalten; Datenimporte werden nicht ausgeführt. Replay-Daten müssen bereits
in dieser Datenbank vorhanden sein. Das Volume dafür nicht löschen.

```bash
docker compose ps           # Status der Dienste
docker compose logs app     # Meldungen von Frontend/Backend
docker compose stop         # Dienste stoppen, Daten bleiben gespeichert
```

Nach Codeänderungen erneut `docker compose up -d --build` ausführen.
Diese lokale Variante benötigt kein Render-Deployment und kann vollständig
auf dem aktuellen Feature-Branch verwendet werden.

#### Freischaltung der Challenges

Der frühere Admin Mode wurde entfernt, einschließlich direkter `?preview=1`-Zugänge.
Auch ein Build-Flag kann diesen Zugang nicht mehr aktivieren. Synthetische
Beispieldaten werden ausschließlich noch von isolierten automatisierten Tests verwendet.

Zum Antworten und Punkten sind ein registriertes Konto und eine bestätigte
E-Mail-Adresse erforderlich. Gäste können vorhandene Situationen ansehen.
„Short breaks“ und „Intermissions“ filtern die Übersicht und simulieren eine
Benachrichtigung; sie sind noch nicht an einen Live-Spielstatus gekoppelt.

- Prediction of the Day: beide Teams bekannt, noch kein Spielbeginn und kein Ergebnis.
- Goal or Not?, Tempo Check, Rule Flash, Period Quiz und Game Chronicle:
  passende Datenbankrunde für das Wissenslevel, noch nicht beantwortet und
  ohne abgelaufene `closes_at`-Frist. Eine echte Pausenerkennung gibt es noch nicht.
- Fan Duel: eine angelegte Session mit erreichtem `opens_at` und künftigem
  `closes_at`; pro Fan die noch nicht beantworteten Szenen dieser Session.

### Frontend und Backend separat zur Entwicklung starten

Zugangsdaten nur in `.env` eintragen, nie in Befehle oder Dateien im Repo:

```bash
set -a; source .env; set +a
docker compose up -d db
export DATABASE_URL="postgresql+psycopg://$POSTGRES_USER:$POSTGRES_PASSWORD@localhost:5432/$POSTGRES_DB"
pip install -e .
uvicorn backend.app.main:app --reload
```

Die API-Doku ist anschliessend unter `http://127.0.0.1:8000/docs` erreichbar.
Das Frontend startest du in einem zweiten Terminal:

```bash
cd frontend
npm ci
npm run dev
```

Öffne `http://127.0.0.1:5173/`. Der Vite-Proxy leitet `/api` an das Backend auf
Port 8000 weiter. Im Fan-Quest unter Challenges → Goal or Not wird beim ersten
Spielstart die anonyme Fansitzung angelegt. Antwort, Auflösung und Teamwertung
kommen danach aus der API und PostgreSQL. Für echte Runden müssen vorher
Szenendaten und K1-Runden in derselben Datenbank vorhanden sein.
Der Ablauf: `POST /api/v1/fans` erzeugt eine Sitzung und gibt einmalig ein Token
zurück. Dieses Token bei Folgeaufrufen als `X-Fan-Token` senden. Danach
`GET /api/v1/rounds/next?game_code=K1` laden, mit
`POST /api/v1/rounds/{round_id}/answers` und Body `{"answer":{"is_goal":true}}`
(Neulinge) bzw. `{"answer":{"shot_result":"Saved"}}` mit `Goal`, `Saved`, `Blocked`
oder `Missed` (Experten) antworten und die zurückgegebene Auflösung anzeigen. Für K1 gibt es 10 Punkte
für richtig und 0 für falsch. `GET /api/v1/leaderboard/teams` liefert die
Teamwertung, `/api/v1/leaderboard/teams/{team}/top` die Top 20 des Teams.

Die K1-Runden müssen vorher aus den bereinigten Szenen erzeugt und in die
Datenbank geschrieben werden. Das bestehende `build_k1_rounds(engine)` erledigt
diesen Teil; die API lädt selbst keine Rohdaten.

K2 „Tempo-Check“ funktioniert gleich: `build_k2_rounds(engine)` aus
`spengler_pipeline.games.tempo_check` erzeugt die Runden aus denselben Clips.
Szenen ohne `shot_speed_kmh` oder mit Tempo ausserhalb der Skala (60–180 km/h)
fallen weg; das Protokoll zeigt, wie viele es sind. Antwort:
`{"answer":{"speed_kmh":120}}`. Punkte nach Abweichung: bis 5 km/h 10, bis 10
km/h 7, bis 20 km/h 4, sonst 0. Neulinge bekommen eine Skala in
10er-Schritten und einen Vergleichswert, Experten 0,1er-Schritte und nach der
Auflösung das Tempo des schnellsten Schusses im Spiel.

L3 „Spiel-Chronik“: `build_l3_rounds(engine)` aus `spengler_pipeline.games.game_chronicle`
baut die Runden aus Toren und Strafen in `events` (ohne Video). Pro beendetem Drittel gibt es
eine Runde je Niveau, die nur Ereignisse bis zu diesem Drittel enthält und mindestens eines aus
dem gerade beendeten. Beide Niveaus sortieren 5 Karten, Experten sehen zusätzlich den
Spielstand als Hinweis. Tore kommen aus dem Shot mit `ShotResult=Goal` (Schütze, xG,
Schussort, Stärke), nicht aus dem Goal-Event. Die API liefert die Chroniken in
Drittel-Reihenfolge; `GET /api/v1/rounds/next?game_code=L3&period=2` holt gezielt die nach
dem 2. Drittel. Zwei Ereignisse in derselben Sekunde
desselben Drittels kommen nie zusammen in eine Runde; reichen die Ereignisse nicht, fällt die
Runde weg. Sind die Strafen in den Events unsauber, `INCLUDE_PENALTIES = False` setzen: dann
bestehen die Karten nur aus Toren. Antwort: `{"answer":{"order":["c3","c1","c2"]}}` von zuerst
bis zuletzt, jede Karte genau einmal. Punkte: 2 pro richtig platzierter Karte plus 6 Bonus für
die perfekte Reihenfolge (perfekt = 16). Eine bestehende Datenbank
braucht dafür `backend/migrations/009_game_chronicle.sql`.

L1 „Drittel-Quiz“: `build_l1_rounds(engine)` aus `spengler_pipeline.games.period_quiz`
baut Multiple-Choice-Fragen aus Schüssen und Strafen in `events` (xG aus `shot_scenes`).
Jede Frage ist eine eigene Runde: pro beendetem Drittel 8 Fragen für Neulinge (Tore,
Schüsse, Strafen) und 10 für Experten (zusätzlich xG und Spielstärke). Die API liefert sie
in Drittel- und Fragenreihenfolge (`question.position`). Wer abbricht, behält die Punkte
und macht bei der nächsten offenen Frage weiter. Schüsse aufs Tor = Tore plus gehaltene
Schüsse. Fragen ohne eindeutige Antwort fallen weg (kein Tor, xG nach Rundung gleich,
Spielstärke unbekannt); Zahlen-Antworten liegen mindestens einen Schritt auseinander.
Ein Drittel ohne Schuss aufs Tor oder mit weniger als 5 Fragen bekommt kein Quiz.
Antwort: `{"answer":{"choice":"b"}}`, 10 Punkte pro richtiger Antwort.
`GET /api/v1/quiz/periods/{period}/summary` gibt die Punkte, den Platz des Teams und den
Vergleich mit den anderen Fans desselben Niveaus. Keine Migration nötig: `L1` steht schon
in `games`.

K3 „Regel-Blitz“: `build_k3_rounds(engine)` aus `spengler_pipeline.games.rule_flash`
schreibt die von Hand verfassten Regelfragen als Runden (liest keine Matchdaten): 4 Grundregeln
für Neulinge, 4 Feinheiten für Experten, je vier Antworten. Die Fragen stehen in
`QUESTIONS` in derselben Datei; nach einer Änderung die Funktion erneut ausführen (löscht
auch die Antworten auf alte K3-Runden). Antwort wie bei L1: `{"answer":{"choice":"b"}}`,
10 Punkte pro richtiger Antwort; die Auflösung nennt die IIHF-Regel. Eine passende Spielszene
fehlt noch, weil die Events keine Regelverstösse benennen. Eine bestehende Datenbank braucht
`backend/migrations/011_rule_flash.sql` (K3 auch für Experten).

### Prediction of the Day (Tippspiel)

Fans tippen das Endresultat jedes Spengler-Cup-Spiels (inkl. Verlängerung und Penaltyschiessen,
also nie unentschieden) und können den Tipp bis zum Anpfiff ändern. Punkte: exaktes Resultat 10,
richtige Tordifferenz 6, richtiger Sieger 3. Die Punkte zählen nur in der eigenen Tipp-Rangliste,
nicht im Fan-Duell. `backend/migrations/012_predictions.sql` legt die Tabellen `matches` und
`predictions` an und trägt die 11 Spiele ein. Sie wird beim App-Start einmalig
automatisch ausgeführt, auch für bestehende Docker- und Render-Datenbanken.
Vorhandene Spielzuordnungen, Ergebnisse und Tipps bleiben erhalten.
SCL Tigers–Adler Mannheim und Frölunda HC–U.S. Collegiate Selects sind bereits
gesetzt und bis zum jeweiligen Spielbeginn tippbar. Weitere Spiele zeigen Platzhalter
(„Loser Game 1“), bis beide Teams gesetzt sind.

Falls Render auf `/api/v1/predictions/matches` und `/api/v1/predictions/leaderboard`
mit `500` antwortet, prüfen, ob diese Startup-Migration im deployten Stand enthalten
ist. Bei weiterhin auftretenden Fehlern ist der Server-Traceback zu diesen Requests
nötig, insbesondere eine Meldung wie `UndefinedTable: relation "matches" does not
exist` oder die entsprechende Meldung für `predictions`.

Teams und Resultate trägt ein Admin über die API ein. Dafür `ADMIN_API_KEY` setzen (in `.env`
bzw. im Render-Dashboard); ohne Schlüssel ist der Endpunkt aus.

```bash
# Team eines K.-o.-Spiels setzen (nur solange noch niemand getippt hat)
curl -X PATCH http://127.0.0.1:8000/api/v1/admin/matches/3 \
  -H "X-Admin-Key: $ADMIN_API_KEY" -H "Content-Type: application/json" \
  -d '{"away_team": "SCL Tigers"}'
# Endresultat eintragen: wertet alle Tipps dieses Spiels; erneut senden korrigiert
curl -X PATCH http://127.0.0.1:8000/api/v1/admin/matches/3 \
  -H "X-Admin-Key: $ADMIN_API_KEY" -H "Content-Type: application/json" \
  -d '{"result": {"home_score": 3, "away_score": 2}}'
```

Die `3` ist die `match_id` (= Spielnummer bei frisch angelegter Tabelle).

### Match Replay

**Render: Final-Replay-Seed.** Beim Start einer PostgreSQL-Deployment-Datenbank
wird `backend/seeds/final_replay_seed.sql` genau einmal eingespielt. Sie enthält
nur die freigegebenen, bereits verarbeiteten Final-Replay-Tabellen; Roh-CSV-Dateien
und Notebooks werden weder in das Image kopiert noch auf Render ausgeführt.
Der Eintrag `015_final_replay_seed` in `fanquest_schema_migrations` verhindert
Duplikate bei späteren Deployments. Voraussetzung sind die bereits vorhandenen
verarbeiteten Basistabellen `events`, `shot_scenes` und `player_stats`.

Abschnitt 6 von `src/spengler_pipeline/db/schema.sql` enthält die Replay-Tabellen
und die View `replay_timeline`. Bei einer bestehenden Datenbank mit bereits
vorhandener `replay_frames` ergänzt `backend/migrations/003_match_replay.sql`
nur die fehlenden Objekte; vorhandene Tabellen und Daten bleiben erhalten.

Der Replay-Import ist ein eigenständiges lokales Skript:

```bash
# Nur lokal prüfen, noch nicht importieren:
python src/spengler_pipeline/export/replay_players.py --csv /lokaler/pfad/events.csv

# Nur beim Erstimport in vollständig leere Zieltabellen:
python src/spengler_pipeline/export/replay_players.py --csv /lokaler/pfad/events.csv --apply

# Vorhandenen Import prüfen (nur Zeilenzahlen und aggregierter Spielstand):
python src/spengler_pipeline/export/replay_players.py --verify-db
```

Es verwendet standardmäßig den Container `fan_quest_db`, Benutzer und Datenbank
`fan_quest`. Optionen: `--container`, `--db-user`, `--db-name`, `--match-date`,
`--home-team`, `--away-team`. Die Teamzuordnung vor dem Import lokal verifizieren.
Für das aktuelle Match gilt: **Home = U.S. Collegiate Selects, Away = HC Davos**
(mit der umgekehrten Zuordnung standen in den Spielen alle Spieler beim falschen Team).
`backend/migrations/004_replay_team_names.sql` hatte die Namen in `replay_match_info`
auf Home = HC Davos gedreht; `backend/migrations/014_replay_team_names_swap.sql` dreht
sie zurück. Weil der Replay-Seed noch die Namen von 004 enthält, führt der App-Start
dieselbe Korrektur bei jedem Start aus (`fix_replay_team_names` in
`backend/app/replay_seed.py`), auch auf Render. Beide ändern ausschließlich die Teamnamen in `replay_match_info`. Die
gespeicherten Home/Away-Kennzeichen von Events und Positionen bleiben unverändert.
Spielerstatistiken und bereits erzeugte Runden (K1, K2, L1, L3) tragen den Teamnamen
vom Zeitpunkt ihrer Erzeugung und müssen neu erzeugt werden.
Vertrauliche CSV-Dateien bleiben lokal. Das Skript führt weder Migrationen noch
einen Reset aus und verweigert den Import in bereits befüllte Zieltabellen.

Der Import befüllt `events`, `replay_frames`, `replay_players`,
`replay_event_details` und `replay_match_info` gemeinsam in einer Transaktion.
`shot_scenes` wird nicht befüllt; entsprechende Timeline-Felder bleiben ohne
separaten Schussimport `null`. `stats_player_id` bleibt bis zu einer verifizierten
Zuordnung zu `player_stats` ebenfalls `null`.

`spengler-pipeline --save-to-db` speichert weiterhin nur `player_stats` und ruft
den Replay-Import nicht auf. Der Replay-Import verwendet die ursprüngliche
CSV-Zeilenreihenfolge für `event_index`; der bestehende Pipeline-Adapter entfernt
dagegen Duplikate. Event-IDs dieser beiden Wege dürfen daher nicht ungeprüft
miteinander verknüpft werden.

Nach dem Start des Backends sind diese lesenden Endpunkte verfügbar:

| Endpunkt | Ergebnis |
| --- | --- |
| `GET /api/v1/replay/match` | Datum und Home/Away-Teamnamen; 404 ohne Matchdatensatz |
| `GET /api/v1/replay/players` | Tracking-Spieler mit optionaler Trikotnummer und Statistik-ID |
| `GET /api/v1/replay/frames` | Event-Snapshots mit gemessenen Spielerpositionen |
| `GET /api/v1/replay/timeline` | Events und kumulierter Home/Away-Spielstand |

Spieler lassen sich mit `?team=Home` oder `?team=Away` filtern. Frames und Timeline
akzeptieren `from_timestamp_ms`, `to_timestamp_ms` (inklusive Unix-Millisekunden)
und `limit` (Standard 200, maximal 1000). Sie liefern
`{"items": [...], "next_cursor": {...}}`. Für die nächste Seite beide Werte aus
`next_cursor` als `after_timestamp_ms` und `after_event_index` mitsenden und einen
gegebenen Zeitbereich beibehalten. `next_cursor: null` bedeutet Ende. Die
Sortierung nach Zeitstempel und Event-ID verhindert ausgelassene Events bei
gleichen Zeitstempeln. Ohne Frames ist `items` leer.

`players` in einem Frame ist ein JSON-Array mit `id`, `team`, `x`, `y`.
Koordinaten sind Meter relativ zur Eismitte, keine Bildschirmkoordinaten.
Frames sind Event-Snapshots, keine lückenlose Aufzeichnung. Fehlende Positionen
bleiben ein leeres Array. Die Timeline zählt nur `Goal`-Events für den Spielstand,
nicht zusätzlich Schüsse mit `ShotResult=Goal`.

Beispiel: `http://127.0.0.1:8000/api/v1/replay/frames?limit=100`.
Alle Endpunkte sind auch unter `/docs` sichtbar. Die Frontend-Darstellung der
Eisfläche und Spielerkreise ist unter `/replay` oder über
**My Team → Open match replay** erreichbar. Sie lädt die Replay-API, erlaubt
Spielerauswahl und das schrittweise Wechseln zwischen Event-Snapshots.
Lokale Startbefehle, auch bei bereits belegtem Port 5173, stehen im
[`frontend/README.md`](frontend/README.md).

### Spielerkarten

Die Seite `/players` (Link auf „My Team“) zeigt pro Spieler eine Karte mit
Toren, Assists, Punkten, Schüssen und xG. Die Werte kommen aus
`GET /api/v1/players` (optional `?team=HC%20Davos`), die API liest dafür die
Tabelle `player_stats`. Befüllen mit:

```bash
psql "$DATABASE_URL" -f backend/migrations/002_player_stats.sql   # bestehende DB, einmalig
spengler-pipeline --save-to-db
```

Karten gibt es nur für Spieler mit mindestens einem Schuss oder Assist.

Beispiel Fan anlegen:

```bash
curl -X POST http://127.0.0.1:8000/api/v1/fans \
  -H 'Content-Type: application/json' \\
  -d '{"nickname":"Hockeyfan","team":"HC Davos","level":"beginner"}'
```

## Entwicklung

```bash
make install     # Dependencies inkl. dev-tools
make test        # pytest mit Coverage
make lint        # ruff
make typecheck   # mypy
make check       # alle drei zusammen
```

CI (`.github/workflows/ci.yml`) führt `check` bei jedem Push/PR automatisch aus.

## Tests

`tests/test_pipeline_integration.py` enthält einen Test, der die Pipeline auf
dem echten Export laufen lässt und Tore/Assists jedes Spielers mit der
offiziellen Wisehockey-Statistik (`…_Match_Statistics_… All.csv`) vergleicht.
Liegen die Daten nicht lokal vor (z.B. in CI), wird er übersprungen.

## Offene Punkte

- **Mehrere Spiele:** Teamnamen und `match_id` stehen aktuell im YAML, weil
  Wisehockey nur Home/Away liefert. Für mehrere Spiele: pro Spiel eine
  Config oder die Namen aus der Match-Statistics-Datei lesen.
- **Tracking-Daten** (Spielerpositionen über Zeit, `StartPlayer…`-Spalten)
  sind im Schema noch nicht abgebildet – nötig für Heatmaps im Frontend.
- **Video-Zeitstempel-Abgleich:** `timestamp_ms` ist UNIX-Zeit in ms. Der
  Video-Dateiname enthält den Aufnahmestart (`JJJJMMTT_hhmmss`), daraus lässt
  sich der Offset berechnen – Zeitzone der Kamera noch prüfen.
