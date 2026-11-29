# Prompt-Vorlagen für Claude: Bühnen-Modus Finale

Gehört zu `docs/issues/finale-stage.md`. So nutzt ihr die Vorlagen:

1. Die Anleitung muss im Repo unter `docs/issues/finale-stage.md` liegen (auf `develop` oder in eurem Arbeitsstand). Sonst den Inhalt der Anleitung unter den Prompt einfügen.
2. **Pro Teil eine neue Claude-Sitzung** im Repo-Ordner starten. So bleibt jede Sitzung bei ihrem Teil.
3. Prompt A kopieren, `[TEIL]` und `[BRANCH]` ersetzen, abschicken.
4. Vor dem Pull Request Prompt B in derselben Sitzung schicken.

Teile und Branch-Vorschläge:

| Teil | Titel | Branch |
|---|---|---|
| 1 | Wir-Panel nach der Auflösung | `feat/stage-crowd-panel` |
| 2 | Bühnen-Modus im Backend | `feat/stage-mode-backend` |
| 3 | Gemeinschafts-Ansicht `/stage` | `feat/stage-view` |
| 4 | Fernbedienung `/stage/control` | `feat/stage-control` |
| 5 | Pitch-Datenbank, gemeinsame Szene, Konten | `feat/stage-pitch-db` |
| 6 | Betrieb auf dem MacBook | `feat/stage-compose` |
| 7 | Menge stimmt im Fan Duel ab | `feat/stage-fan-duel-crowd` |

Teile 3, 4 und 7 bauen auf Teil 2 auf: erst starten, wenn Teil 2 auf `develop` ist, oder vom Branch von Teil 2 abzweigen.

---

## Prompt A: einen Teil bauen

```text
Du arbeitest im Repo der Web-App "Hitsch Fan Quest" (Python-Pipeline, FastAPI-Backend
mit PostgreSQL, React/Vite-Frontend).

Lies zuerst CLAUDE.md und halte dich ausnahmslos daran: keine Datendateien lesen oder
ausgeben (notebooks/data/, .csv, .parquet, .xlsx), keine Skripte ausführen, die echte
Spieldaten laden oder ausgeben, keine Profiling-Reports öffnen, keine Co-Author-Zeilen.
Auch backend/seeds/*.sql und assets/clips/ sind echte Daten: nicht öffnen.

Lies dann docs/issues/finale-stage.md vollständig. Deine Aufgabe ist nur Teil [TEIL]
aus dieser Anleitung. Andere Teile baust du nicht, auch wenn sie naheliegen.

So gehst du vor:
1. Lies die Dateien, die die Anleitung für Teil [TEIL] nennt, und das, was sie berühren.
   Erkläre mir danach in höchstens 10 Zeilen, wie du es umsetzt und welche Dateien du
   änderst. Wenn etwas in der Anleitung unklar ist oder nicht zum Code passt, sag es jetzt.
   Warte auf mein OK, bevor du Code schreibst.
2. Arbeite auf dem Branch [BRANCH], abgezweigt von develop.
3. Schreib zuerst die Tests, dann den Code:
   - Backend: pytest mit SQLite und Dependency-Overrides, wie tests/test_leaderboard.py.
   - Frontend: reine Logik als node --test in frontend/tests/, wie die bestehenden Tests.
   Tests nutzen nur erfundene Werte, nie echte Spieldaten.
4. Halte die Regeln aus Abschnitt 2 der Anleitung ein, vor allem:
   - Alles Neue aus dem Bühnen-Modus ist nur mit STAGE_MODE=1 aktiv, sonst 404.
   - Punkteberechnung und bestehende Endpunkte bleiben unverändert, ausser die Anleitung
     sagt ausdrücklich etwas anderes.
   - UI-Texte, Code-Kommentare und Commit-Nachrichten auf Englisch.
   - Keine Zugangsdaten oder .env-Inhalte in Dateien, Befehle oder Ausgaben.
5. Prüfe vor dem Abschluss und zeig mir die Ergebnisse:
   ruff check src/ tests/   ·   mypy src/   ·   pytest
   cd frontend && npm run build && npm run lint   (falls das Frontend betroffen ist)
6. Erfüllt alles die Punkte unter "Fertig, wenn" von Teil [TEIL]? Geh sie einzeln durch
   und sag bei jedem, wie du es geprüft hast. Was du nicht prüfen konntest, nennst du.
7. Committe auf [BRANCH] und schlag mir einen Pull-Request-Text vor (Englisch: was,
   warum, wie testen). Pushe oder öffne den Pull Request erst, wenn ich es sage.
```

## Prompt B: vor dem Pull Request prüfen

```text
Prüfe deinen Diff auf diesem Branch gegen docs/issues/finale-stage.md, Teil [TEIL]:
1. Fehlt etwas aus der Anleitung? Gibt es etwas, das nicht verlangt war?
2. Ist alles Neue ohne STAGE_MODE=1 wirklich aus (404, keine Anzeige)?
3. Kann ein Fan vor seiner Antwort etwas über die Lösung oder die Mehrheit erfahren?
4. Gibt es fest eingetragene Zahlen, Namen oder Zugangsdaten, die in die Konfiguration
   gehören (backend/app/stage.py) oder gar nicht ins Repo?
5. Laufen alle Prüfungen aus Schritt 5 noch grün?
Nenn mir die Funde, behebe die echten, und sag, was du bewusst so gelassen hast.
```

## Prompt C: Szene auswählen (Teil 5)

Die Auswahl macht **ihr selbst**, weil sie echte Spieldaten zeigt. Claude darf euch nur beim Werkzeug helfen:

```text
Hilf mir, eine SQL-Abfrage zu schreiben, die ich selbst in psql gegen die Pitch-Datenbank
ausführe. Sie soll alle K1-Runden mit Clip auflisten: round_id, level, die Szenen-Kennung
aus solution->>'clip_scene', das Ergebnis und das xG aus solution. Führe die Abfrage
nicht selbst aus und lies keine Ergebnisse. Ich wähle die Szene und schicke Adu die Werte.
```
