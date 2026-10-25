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
