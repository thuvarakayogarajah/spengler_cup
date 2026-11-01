# Match Replay: Eisfläche mit Spielerkreisen im Frontend anzeigen

Status: Lokal unter `/replay` umgesetzt. Noch kein GitHub-Issue angelegt und
kein eigener Frontend-Branch erstellt; die Änderungen liegen im bestehenden
Checkout zur Prüfung vor.

Die Replay-Daten sind über lesende API-Endpunkte verfügbar. Im Frontend soll
ein Event-Snapshot als 2D-Eisfläche mit Spielern aus beiden Mannschaften
angezeigt werden. Ein eigener Branch ist nach dem Replay-API-Commit vorgesehen:
`feature/replay-ice-rink`.

## Umsetzung

- Eine responsive Eisfläche im Verhältnis 60 × 30 Metern zeichnen,
  beispielsweise als SVG mit Mittellinie, blauen Linien und Toren.
- Matchnamen aus `GET /api/v1/replay/match` und Spielerinformationen aus
  `GET /api/v1/replay/players` beziehen.
- Einen Snapshot aus `GET /api/v1/replay/frames?limit=1` laden und dessen
  `players` als Kreise auf der Eisfläche anzeigen.
- Meterkoordinaten mit Ursprung in der Eismitte auf die Zeichenfläche abbilden:
  `screen_x = (x + 30) / 60 * width`,
  `screen_y = (15 - y) / 30 * height`.
- Home und Away anhand verschiedener Farben und einer Legende unterscheiden.
- Spieler über die Frame-ID dem Spieler-Endpunkt zuordnen. Verifizierte
  Trikotnummern anzeigen, wenn vorhanden; ansonsten einen neutralen Kreis
  verwenden und keine Nummer aus der Tracking-ID ableiten.
- Ladezustand, API-Fehler, fehlenden Matchdatensatz und leere Snapshots darstellen.

## Akzeptanzkriterien

- Die Eisfläche lässt sich über eine Frontend-Route aufrufen und bleibt auf
  schmalen Bildschirmen vollständig sichtbar.
- Positionen aus einem künstlichen Test-Frame erscheinen an den erwarteten
  Stellen, einschließlich Mittelpunkt und Randpositionen.
- Beide Mannschaften sind anhand der Legende unterscheidbar.
- Fehlende Namen, Trikotnummern oder Positionen führen zu keinem Fehler.
- Es werden keine vertraulichen Matchdateien oder echten Datensätze ins
  Frontend-Repository übernommen. Tests verwenden erfundene Werte.
- Die Darstellung wird als historischer Event-Snapshot bezeichnet. Sie
  behauptet keine Live-Daten oder lückenlose Bewegung zwischen Events.

## Abgrenzung

Playback, Interpolation, Videosynchronisation und zusätzliche Datenbankimporte
sind mögliche Folgeaufgaben. Dieses Issue behandelt zunächst die Eisfläche mit
Spielerkreisen aus einem vorhandenen Snapshot.
