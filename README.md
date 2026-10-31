# Spengler-Cup-Datenpipeline

Rohdaten (Events, Spieler) → Validierung → fachliche Anreicherung (Zone, xG)
→ aggregierte Spielerstatistiken + Szenen-Export als JSON. Gebaut für die
Thinksport Datahack Challenge 2026 (Spengler Cup), FH Graubünden.

## Architektur

```
config/column_mapping.yaml     Einzige Stelle mit Wissen über Wisehockey-Spaltennamen,
                               Teamnamen und Eisflächen-Geometrie
data/tier1_data/               Wisehockey-Export (nicht im Git, lokal hineinkopieren)
data/processed/                Pipeline-Output (JSON), git-ignoriert
data/fan_quest.sqlite          Lokale Datenbank (git-ignoriert)
docs/                          Projektdokumente (vision/, Data Dictionary)
notebooks/                     Explorative Analysen (EDA), lesen aus data/tier1_data/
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

- **Einlesen:** alles als Text (sonst werden Spieler-IDs zu `888057609.0`),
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

Wisehockey-Dateien nach `data/tier1_data/` kopieren, dann im Repo-Ordner:

```bash
pip install -e ".[dev]"
spengler-pipeline
```

Mit eigenen Pfaden (z.B. für ein anderes Spiel – dann auch `match:` in
`config/column_mapping.yaml` anpassen):

```bash
spengler-pipeline \
  --events-path "data/tier1_data/<Match_Events-Datei>.csv" \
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

```bash
export POSTGRES_DB=fan_quest
export POSTGRES_USER=fan_quest
export POSTGRES_PASSWORD='lokales-passwort'
docker compose up -d db
export DATABASE_URL='postgresql+psycopg://fan_quest:lokales-passwort@localhost:5432/fan_quest'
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
antworten und die zurückgegebene Auflösung anzeigen. Für K1 gibt es 10 Punkte
für richtig und 2 fürs Mitmachen. `GET /api/v1/leaderboard/teams` liefert die
Teamwertung, `/api/v1/leaderboard/teams/{team}/top` die Top 20 des Teams.

Die K1-Runden müssen vorher aus den bereinigten Szenen erzeugt und in die
Datenbank geschrieben werden. Das bestehende `build_k1_rounds(engine)` erledigt
diesen Teil; die API lädt selbst keine Rohdaten.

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

## Vision & Projektdokumente

Die Dokumente zur Ausrichtung des Projekts liegen in `docs/vision/`:

| Datei | Inhalt |
| ----- | ------ |
| [`ideen_hackathon.pdf`](docs/vision/ideen_hackathon.pdf) | Ideensammlung und Vision für den Hackathon |
| [`Hitsch_Fan_Quest_Prototyp_v5.pptx`](docs/vision/Hitsch_Fan_Quest_Prototyp_v5.pptx) | Präsentation des Fan-Quest-Prototyps (v5) |
| [`protokoll_feedback_buenner.md`](docs/vision/protokoll_feedback_buenner.md) | Protokoll des Feedbackgesprächs vom 14.10. (Markdown, diffbar) |
| [`protokoll_feedback_buenner.docx`](docs/vision/protokoll_feedback_buenner.docx) | Dasselbe Protokoll als Word-Export aus Google Docs |
| [`projektplan.md`](docs/vision/projektplan.md) | Projektplan Hitsch Fan Quest: Tech Stack, Umfang, Architektur |
| [`zeitplan.md`](docs/vision/zeitplan.md) | Rollen, Aufgabenverteilung und Meilensteine bis zur Abgabe |

Die Markdown-Version ist die Arbeitsgrundlage; `.docx` und die Binärdateien
(PDF, PPTX) sind Momentaufnahmen und werden bei neuen Versionen ersetzt.

## Offene Punkte

- **Mehrere Spiele:** Teamnamen und `match_id` stehen aktuell im YAML, weil
  Wisehockey nur Home/Away liefert. Für mehrere Spiele: pro Spiel eine
  Config oder die Namen aus der Match-Statistics-Datei lesen.
- **Tracking-Daten** (Spielerpositionen über Zeit, `StartPlayer…`-Spalten)
  sind im Schema noch nicht abgebildet – nötig für Heatmaps im Frontend.
- **Video-Zeitstempel-Abgleich:** `timestamp_ms` ist UNIX-Zeit in ms. Der
  Video-Dateiname enthält den Aufnahmestart (`20251231_115035`), daraus lässt
  sich der Offset berechnen – Zeitzone der Kamera noch prüfen.
