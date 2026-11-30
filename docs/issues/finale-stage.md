# Finale 7.12.: Bühnen-Modus für den Pitch

Bauanleitung für Thuki und Isabelle. Stand 29.11.2026, geschrieben von Adu mit Claude.
**Frist: alles gebaut, getestet und auf dem MacBook lauffähig bis Freitag, 4.12.** Ab dann wird mit dem echten Ablauf geprobt. Das Skript ist am Mittwoch, 2.12., fertig; es braucht bis **Dienstag, 1.12.,** die Angaben aus Teil 5 (gewählte Szene, xG).

---

## 0. Worum es geht

Im Finale haben wir 5 Minuten Pitch und 3 Minuten Fragen. Adu und Michael spielen zwei Fans, live auf ihren Handys:

- **Lena** (Beispielname): zum ersten Mal am Spengler Cup, Fan des **HC Davos**, Stufe **Neuling**, «im Stadion».
- **Jonas** (Beispielname): Fan der **U.S. Collegiate Selects**, Stufe **Experte**, «zuhause auf dem Sofa».

Die Leinwand zeigt über OBS beide Handys und in der Mitte eine **Gemeinschafts-Ansicht**: Wie viele Fans jedes Team hat und wie gut es steht. Die Botschaft an die Jury: **Hinter jedem Team steht eine Fan-Gemeinschaft, und kein einzelner Fan bleibt aussen vor.** Der Ablauf folgt drei Stufen:

1. **Ich:** meine Antwort auf meiner Stufe.
2. **Wir:** direkt nach der Auflösung: meine Punkte zählen für mein Team, so haben meine Mitfans getippt, das ist mein Platz im Team.
3. **Alle:** die Gemeinschaften im Vergleich, am Schluss gewinnt die kleine Gemeinschaft, weil der Durchschnitt pro Fan zählt (z. B. 58 Selects-Fans gegen 312 HCD-Fans).

Ablauf im Pitch (gekürzt), damit ihr seht, wofür jeder Teil gebraucht wird:

| Zeit | Phase | Was die Präsentierenden tun | Was die Gemeinschafts-Ansicht zeigt |
|---|---|---|---|
| 0:00–1:15 | `pregame` | angemeldet, Team und Stufe sichtbar | Fans pro Team zählen hoch, HCD führt |
| 1:15–2:45 | `break` | beide spielen **dieselbe** Szene in Goal or Not?; nach der Auflösung das **Wir-Panel** | Teamstand bewegt sich |
| 2:45–3:30 | `intermission` | Jonas spielt Fan Duel | Selects holen auf |
| 3:30–4:15 | `final` | Schlusssirene | Siegerbild: Selects gewinnen, Hitsch-Trophäe |

Die Menge (312 und 58 Fans) ist **simuliert** und wird auf der Bühne auch so genannt. Alles andere ist der echte Prototyp.

## 1. Teile, Priorität, Verantwortung

| Teil | Was | Priorität | Aufwand | Hängt ab von |
|---|---|---|---|---|
| 1 | Wir-Panel nach der Auflösung von Goal or Not? | **Muss** | klein | – |
| 2 | Bühnen-Modus im Backend: Phase, simulierte Menge, Reset | **Muss** | mittel | – |
| 3 | Gemeinschafts-Ansicht `/stage` | **Muss** | mittel | 2 |
| 4 | Fernbedienung `/stage/control` | **Muss** | klein | 2 |
| 5 | Pitch-Datenbank, gemeinsame Szene, zwei Pitch-Konten | **Muss** | klein | 2 |
| 6 | Betrieb auf dem MacBook, Netzwerk, Technikprobe | **Muss** | mittel | 1–5 |
| 7 | Menge stimmt auch im Fan Duel ab | Soll | klein | 2, 5 |

Vorschlag Aufteilung: **Thuki** Teile 2, 5, 6 · **Isabelle** Teile 1, 3, 4 · Teil 7 wer zuerst frei ist. [Bitte untereinander bestätigen.]

Vorschlag Zeitplan: Mo 30.11. Teile 1 und 2 · Di 1.12. Teil 5 (Szene an Adu) und Netzwerk-Test aus Teil 6 · Mi 2.12. Teile 3 und 4 · Do 3.12. Teil 7, alles auf dem MacBook · **Fr 4.12. Abnahme** (Abschnitt 10).

## 2. Regeln für alle Teile

- `CLAUDE.md` gilt, auch für Claude: keine Datendateien lesen oder ausgeben, keine Skripte, die Daten laden und Inhalte ausgeben. **Szenenauswahl und alles, was echte Spieldaten zeigt, macht ihr selbst, nicht Claude** (Teil 5).
- Pro Teil ein Branch von `develop` (`feat/stage-…`), ein Pull Request, CI grün (`ruff check src/ tests/`, `mypy src/`, `pytest`), im Frontend `npm run build` und `npm run lint`.
- UI-Texte, Code-Kommentare, Commits auf Englisch. Keine Co-Author-Zeilen.
- **Bühnen-Funktionen sind nur mit `STAGE_MODE=1` aktiv.** Ohne diese Variable antworten alle neuen Stage-Endpunkte mit 404, und `/stage` zeigt nichts an. Auf Render (Produktion) wird `STAGE_MODE` nie gesetzt.
- Punkteberechnung, bestehende Endpunkte und bestehende Seiten bleiben unverändert, ausser wo hier ausdrücklich genannt.
- Tests ohne echte Daten: Backend mit SQLite wie `tests/test_leaderboard.py` (Dependency-Overrides für `get_engine` und `registered_fan`), Frontend-Logik als `node --test` in `frontend/tests/`.
- Die simulierte Menge ist erkennbar: Nicknames beginnen mit `Demo `, die Gemeinschafts-Ansicht zeigt klein «Simulated crowd».

---

## 3. Teil 1: Wir-Panel nach der Auflösung (Muss)

**Ziel:** Direkt nach der Auflösung sieht der Fan sich selbst *und* seine Gemeinschaft. Beispiel:

```
✓ GOAL. You called it.          ← gibt es schon (RATINGS + RevealLine)
+10 for HC Davos                 ← neu
71% of HC Davos fans said goal   ← neu, mit Balken
You: 14th of 312 HC Davos fans · 6 points to 13th   ← neu
```

### 3.1 Backend: neuer Endpunkt

`GET /api/v1/rounds/{round_id}/crowd`, nur für angemeldete Fans (`registered_fan`), **nur wenn dieser Fan die Runde schon beantwortet hat** (sonst 403), damit die Mehrheit vor der Antwort kein Hinweis ist.

Gezählt wird **dieselbe Szene über beide Stufen**: Neulings- und Expertenrunde sind eigene `rounds`, gehören aber über `solution ->> 'clip_scene'` zur selben Szene. Nur `game_code = 'K1'` (die `L2`-Kopien nicht mitzählen). Eine Antwort «sagt Tor», wenn `answer.is_goal = true` (Neuling) oder `answer.shot_result = 'Goal'` (Experte). Antworten ohne diese Felder (z. B. `{"demo": true}` aus `scripts/seed_demo_fans.py`) zählen nicht.

Antwort (Beispiel):

```json
{
  "team": "HC Davos",
  "team_answers": 288,
  "team_said_goal_pct": 71,
  "all_answers": 401,
  "all_said_goal_pct": 66
}
```

- Prozent als ganze Zahl gerundet.
- Hat das Team weniger als 3 Antworten auf diese Szene: `team_said_goal_pct: null`. Das Frontend zeigt dann stattdessen «You're one of the first HC Davos fans to call this scene.» (Kein Fan soll sich allein fühlen.)
- Kein Endpunkt verrät, *wer* wie getippt hat.

Dateien: `backend/app/main.py` (neben `submit_answer`, gleiche Muster: `text()`-SQL, `Depends(get_engine)`). Ein Index ist bei der Grösse nicht nötig.

### 3.2 Frontend

In `frontend/src/pages/fanquest/challenges/ConnectedGoalOrNotPage.tsx`, im Block mit `resolution` (dort, wo `RATINGS[...]` und `RevealLine` stehen), nach erfolgreicher Antwort:

1. **«+{points} for {team}»**: Werte sind schon da (`resolution.points`, `team`). Bei 0 Punkten: «Next one counts for {team}.»
2. **Mitfans:** `GET /api/v1/rounds/{round_id}/crowd`, dann Satz und schmaler Balken in Teamfarbe (`var(--accent)`).
3. **Mein Platz:** `GET /api/v1/leaderboard/me` gibt es schon (`in_team.place`, `in_team.of`, `in_team.ahead.points_needed`). Text wie auf der Leaderboard-Seite (`LeaderboardPage.tsx`, Funktion um Zeile 207).

Lädt etwas nicht, fällt nur diese Zeile weg, die Auflösung bleibt. Beide Stufen bekommen das Panel. Auf dem Handy gut lesbar, weil OBS das Handy auf die Leinwand bringt (Schrift nicht kleiner als die bestehende Reveal-Zeile).

Optional, wenn Zeit bleibt: dasselbe Panel in Tempo Check und Rule Flash. Nicht nötig fürs Finale.

**Fertig, wenn:** pytest deckt ab: 403 vor der Antwort, Zählung über beide Stufen, Experten-Antworten korrekt als Tor/kein Tor, `L2` und Demo-Antworten zählen nicht, `null` unter 3 Antworten. Im Browser: Nach einer Antwort erscheinen die drei Zeilen; ein Fehler beim Laden blendet nur die Zeile aus.

---

## 4. Teil 2: Bühnen-Modus im Backend (Muss)

### 4.1 Schalter und Zustand

- Umgebungsvariable `STAGE_MODE=1` (Default aus). Ohne sie: alle Endpunkte dieses Teils 404.
- Neue Tabelle für den Zustand, z. B. `stage_state` (eine Zeile: `phase`, `updated_at`) per neuer Migration `backend/migrations/018_stage.sql`, idempotent (`CREATE TABLE IF NOT EXISTS`). Den Zustand in der Datenbank halten, nicht im Speicher: ein Neustart darf die Phase nicht verlieren.
- Phasen in dieser Reihenfolge: `pregame` → `break` → `intermission` → `final`.

### 4.2 Konfiguration an *einer* Stelle

Eine Python-Konstante (z. B. `backend/app/stage.py`), die Adu später anpassen kann, ohne Logik zu verstehen:

```python
STAGE_TEAMS = ("HC Davos", "U.S. Collegiate Selects")   # links, rechts auf der Leinwand
CROWD_FANS = {"HC Davos": 312, "U.S. Collegiate Selects": 58,
              "SCL Tigers": 140, "Adler Mannheim": 95, "Frölunda HC": 70, "Ilves Tampere": 45}
# Durchschnittliche Punkte pro Fan je Phase (Beispielwerte, Adu stimmt sie ab):
CROWD_AVG = {
    "pregame":      {"HC Davos": 38.4, "U.S. Collegiate Selects": 36.9, ...},
    "break":        {"HC Davos": 40.1, "U.S. Collegiate Selects": 39.6, ...},
    "intermission": {"HC Davos": 41.0, "U.S. Collegiate Selects": 41.3, ...},
    "final":        {"HC Davos": 41.2, "U.S. Collegiate Selects": 43.8, ...},
}
# Anteil «sagt Tor» der Menge auf der gemeinsamen Szene (Teil 5), pro Team:
CROWD_SAID_GOAL = {"HC Davos": 0.71, "U.S. Collegiate Selects": 0.64}
PITCH_ACCOUNTS = ("<email Lena>", "<email Jonas>")          # Teil 5
FAN_DUEL_BATTLE_KEYS: list[str] = []                         # Teil 7
```

Die Zahlen sind Beispiele. Wichtig ist nur der Bogen: HCD führt am Anfang, die Selects gewinnen in `final`.

`CROWD_FANS` ist die **angezeigte Gesamtzahl** pro Team, wie sie `/api/v1/leaderboard/teams` als `participants` liefert. Die Menge füllt nur auf: Anzahl simulierter Fans = Zielzahl minus Fans, die schon im Team sind (Pitch-Konten, allfällige Demo-Fans aus `seed_demo_fans.py`). So zeigt die Leinwand genau 312 und 58, auch wenn Lena und Jonas mitzählen. Ebenso gilt `CROWD_AVG` für **alle** Fans eines Teams, wie die Rangliste rechnet.

### 4.3 Simulierte Menge

Wie `scripts/seed_demo_fans.py`, aber eigene Kennung, damit sich beide nie stören:

- Fans mit deterministischem Token-Präfix `fanquest-stage:` (Hash wie `demo_token`), Nicknames `Demo HCD 001` usw., Anzahl so, dass die Teams auf `CROWD_FANS` kommen (siehe 4.2).
- **Beim Wechsel in eine Phase** werden die Punkte der Menge so gesetzt, dass der Teamdurchschnitt den Werten aus `CROWD_AVG` entspricht. Vorschlag: Zeilen in `daily_tasks` mit `task = 'stage'` pro Fan ersetzen (wie `spread_totals` mit `task = 'demo'`), mit Streuung zwischen den Fans, damit die Top 20 natürlich aussehen. Die Pitch-Konten zählen im Durchschnitt mit; die Abweichung ist bei diesen Mengen klein.
- **Beim Wechsel in `break`** beantwortet die Menge zusätzlich die gemeinsame Szene (Teil 5): Antworten in `answers` auf die zwei K1-Runden der Szene (Stufen etwa 70 % Neuling / 30 % Experte), echte Antwortformen (`{"is_goal": …}` bzw. `{"shot_result": …}`), Anteil «Tor» nach `CROWD_SAID_GOAL`, Punkte wie bei echter Auswertung (10 bei richtig, sonst 0). Diese Punkte zählen in den Durchschnitt; der Rest kommt über `daily_tasks`.
- Mehrfach dieselbe Phase setzen ergibt denselben Stand (idempotent).

### 4.4 Reset für die Proben

Reset löscht die Menge (Fans mit `fanquest-stage:`-Token, die Antworten, Aufgaben und Stimmen gehen per `ON DELETE CASCADE` mit), löscht **alle Antworten, Fan-Duel-Stimmen und Tagesaufgaben der zwei Pitch-Konten** (sonst können sie die Szene kein zweites Mal beantworten) und setzt die Phase auf `pregame` inklusive Menge. Nach einem Reset muss ein kompletter Durchlauf wieder genau gleich aussehen.

### 4.5 Endpunkte

| Methode | Pfad | Wer | Was |
|---|---|---|---|
| GET | `/api/v1/stage` | alle (nur mit `STAGE_MODE=1`) | `{"phase": "break", "teams": [...]}`, die zwei Bühnen-Teams aus `STAGE_TEAMS` |
| POST | `/api/v1/admin/stage/phase` | `X-Admin-Key` | Body `{"phase": "final"}`: Phase setzen und Menge anpassen |
| POST | `/api/v1/admin/stage/reset` | `X-Admin-Key` | Reset wie 4.4 |

Admin-Prüfung mit der vorhandenen Funktion `require_admin` aus `backend/app/predictions.py` (503 ohne `ADMIN_API_KEY`, 403 bei falschem Key). Router in `main.py` einbinden wie die anderen.

**Fertig, wenn:** pytest deckt ab: 404 ohne `STAGE_MODE`, 403 mit falschem Key, Phase setzen ergibt die Fanzahlen und Durchschnitte aus der Konfiguration (auf eine Nachkommastelle, inklusive schon vorhandener Fans), `break` erzeugt den Tor-Anteil auf der Szene, Reset entfernt Menge und Antworten der Pitch-Konten, zweimal dieselbe Phase ändert nichts.

---

## 5. Teil 3: Gemeinschafts-Ansicht `/stage` (Muss)

Eine neue Route ausserhalb der Navigation, gedacht für die Leinwand (über OBS als Browser-Quelle, 1920 × 1080). Ohne Login sichtbar. Ohne `STAGE_MODE` (404 von `/api/v1/stage`) zeigt sie nur «Stage mode is off.».

**Aufbau:** OBS legt die Handys links und rechts darüber. Darum gehört der Inhalt in die **Mitte (ca. 50 % der Breite)**; links und rechts je ein ruhiger, leerer Bereich im App-Hintergrund. Parameter `?layout=full` nutzt die ganze Breite (für das Siegerbild als eigene OBS-Szene).

**Daten:** alle 2 Sekunden `GET /api/v1/stage` und `GET /api/v1/leaderboard/teams` (`participants`, `avg_points`). Zahlen, die sich ändern, zählen in etwa 1,5 s zum neuen Wert hoch (bei «Reduced motion» ohne Animation).

**Inhalt je Phase** (Texte Englisch):

- `pregame`: Kopfzeile `HITSCH FAN QUEST · BEFORE PUCK DROP`. Die zwei Bühnen-Teams gross, je Teamname, Logo, `312 fans`, darunter klein die vier anderen Teams. Satz: `Every fan counts for their team.`
- `break`: Kopfzeile `SHORT BREAK`. Pro Bühnen-Team ein Balken mit `avg points per fan`, Rangfolge sichtbar.
- `intermission`: Kopfzeile `1ST INTERMISSION`, wie `break`.
- `final`: Kopfzeile `FINAL SIREN`. Siegerteam gross, mit Teamfarbe, Hitsch und Trophäe, Satz `58 fans beat 312. Because every fan counts the same.` (Zahlen aus den echten Werten, nicht fest im Text).

Immer klein in einer Ecke: `Simulated crowd`. Teamfarben und Logos aus `frontend/src/lib/fanProfile.ts` (`TEAM_THEMES`) und den vorhandenen Logo-Komponenten; Gestaltung im Stil der App (`fanQuestPremium.css`). Lesbar aus 10 m: Teamnamen und Zahlen gross, wenig Text.

**Fertig, wenn:** Route funktioniert ohne Login; Phasenwechsel erscheint spätestens nach 2 s; Siegerbild zeigt das Team mit dem höheren Durchschnitt; Node-Test für die reine Logik (Sortierung, Sieger, Text bei Gleichstand); Ansicht bei 1920 × 1080 in Chrome geprüft.

## 6. Teil 4: Fernbedienung `/stage/control` (Muss)

Eine handytaugliche Seite für die Person, die während des Pitches die Phasen weiterschaltet (Regie, sitzt neben der Bühne).

- Fragt einmal nach dem Admin-Key, speichert ihn nur in `sessionStorage`.
- Zeigt die aktuelle Phase gross und vier grosse Knöpfe (`Before puck drop`, `Short break`, `Intermission`, `Final siren`), dazu `Reset` mit Schutz gegen versehentliches Tippen (z. B. 2 s gedrückt halten). Keine Browser-Dialoge (`alert`/`confirm`).
- Ruft die Admin-Endpunkte aus Teil 2 auf; zeigt Erfolg oder Fehler klar an.

**Fertig, wenn:** auf einem Handy im selben Netz bedienbar; ein Knopf ändert die Gemeinschafts-Ansicht innert 2 s; falscher Key zeigt eine klare Meldung.

---

## 7. Teil 5: Pitch-Datenbank, gemeinsame Szene, Konten (Muss)

**Eigene Datenbank nur für die Bühne**, nie die Render-Datenbank. Aufbau wie eure lokale Entwicklungs-DB (Replay-Seed, `player_stats`, `shot_scenes`, K1-Runden mit Clips aus `assets/clips/`). Am einfachsten: Kopie eurer lokalen DB per `pg_dump` in ein eigenes Docker-Volume (Teil 6).

**Gemeinsame Szene:** Beide Präsentierenden müssen in Goal or Not? **dieselbe Szene** bekommen. Heute mischt `next_round` die Szenen pro Fan (`ORDER BY md5(round_id || fan_id)`). Ohne Codeänderung lösbar: In der Pitch-DB bei allen K1-Runden ausser den zwei Runden (Neuling, Experte) der gewählten Szene `closes_at` in die Vergangenheit setzen. Dann ist nur diese Szene offen.

**Szene auswählen (ihr selbst, nicht Claude):** am besten ein **Tor mit tiefem xG** (überraschende Auflösung, z. B. «only 8 % chance»), mit gutem Clip. **Bis Di 1.12. an Adu:** Szenen-Kennung, Ergebnis, xG, Distanz, Winkel, Drittel und Spielzeit. Das Skript zitiert diese Werte.

**Zwei Pitch-Konten:** echte Konten über Supabase (bestätigte E-Mail), in der Pitch-DB verknüpft:

| Konto | Nickname | Team | Stufe |
|---|---|---|---|
| Lena (Adu oder Michael [Adu entscheidet]) | `Lena` [anpassbar] | HC Davos | beginner |
| Jonas | `Jonas` [anpassbar] | U.S. Collegiate Selects | expert |

E-Mails in `PITCH_ACCOUNTS` (Teil 2) eintragen. [Adu liefert die E-Mail-Adressen der Präsentierenden oder ihr nehmt Team-Testadressen.]

**Fertig, wenn:** beide Konten bekommen in Goal or Not? dieselbe Szene; nach Reset geht es von vorn; die Gemeinschafts-Ansicht zeigt die Menge aus Teil 2.

## 8. Teil 6: Betrieb auf dem MacBook, Netzwerk, Technikprobe (Muss)

### 8.1 Server

- Eigenes Compose-Projekt, damit die normale Entwicklungs-DB unberührt bleibt, z. B. `docker compose -p hfq-stage -f docker-compose.yml -f docker-compose.stage.yml up -d --build`. Die Override-Datei `docker-compose.stage.yml` setzt `STAGE_MODE=1`, `ADMIN_API_KEY`, einen anderen `container_name` für die DB und gibt die App im lokalen Netz frei (`0.0.0.0:8000:8000` statt `127.0.0.1:8000:8000`), damit die Handys sie erreichen.
- Keine Zugangsdaten ins Repo (`.env` bleibt lokal).

### 8.2 Netzwerk: zwei Varianten, bis Di 1.12. testen

| | A: lokal auf dem MacBook (bevorzugt) | B: eigener Render-Dienst nur für die Bühne |
|---|---|---|
| Wie | Handys und MacBook im selben Netz (Saal-WLAN oder eigener Hotspot) | zweiter Render-Web-Dienst mit eigener DB und `STAGE_MODE=1`; Handys über Mobilfunk, MacBook über Hotspot |
| Für | kein Internet nötig, kein Kaltstart, Clips bleiben privat | https, kein lokales Netz nötig |
| Gegen | Login über http im lokalen Netz kann scheitern (siehe unten) | Internet nötig, Kaltstart (Seite 5 Min. vorher öffnen), Clips auf einer erreichbaren Adresse |

⚠️ **Zuerst testen: Login über `http://<IP-des-Macs>:8000`.** Das ist bisher nicht geprüft. Browser schränken ausserhalb von https und `localhost` einige Funktionen ein (z. B. Web Crypto), die der Supabase-Login nutzen kann. Klappt der Login so nicht, gibt es zwei Wege: Variante B, oder eine Bühnen-Anmeldung nur mit `STAGE_MODE=1` und Admin-Key, die für ein Konto aus `PITCH_ACCOUNTS` das normale Sitzungscookie setzt [nur nach Rücksprache mit Adu bauen]. In Supabase unter «Redirect URLs» die verwendete Adresse eintragen (`…/signed-in**`).

Gut zu wissen: Nach dem Login trägt das Handy das app-eigene Sitzungscookie für 7 Tage (`SESSION_TTL` in `backend/app/auth.py`). Am Freitag anmelden reicht also bis Montag, solange die Adresse gleich bleibt (feste IP oder Hostname).

### 8.3 Leinwand-Kette (gemeinsam mit Adu testen)

- MacBook mit OBS Studio. iPhone (Adu) per Kabel als «Video Capture Device». Pixel 9 (Michael) per `scrcpy` (USB-Debugging in den Entwickleroptionen einschalten), OBS nimmt das `scrcpy`-Fenster auf.
- Gemeinschafts-Ansicht als OBS-Browser-Quelle (`http://localhost:8000/stage`).
- Handys: Fokus «Nicht stören», automatische Sperre aus.
- Die Karten (Timeout, Sirene) und die OBS-Szenen baut Adu; ihr braucht nur dafür zu sorgen, dass die Seiten laufen.

## 9. Teil 7: Menge stimmt im Fan Duel ab (Soll)

Nach Jonas' Stimme im Fan Duel zeigt die Seite «so haben alle Fans gewählt» (`/api/v1/fan-duel/split`). Mit nur zwei echten Stimmen sieht das leer aus. Die Battles sind für dasselbe Team und dieselbe Stufe immer gleich (`buildBattles` in `frontend/src/lib/fanDuel.ts`, ohne Zufall).

- In einer Probe die `battle_key`s von Jonas' Stimmen aus `fan_duel_votes` ablesen und in `FAN_DUEL_BATTLE_KEYS` eintragen.
- Beim Wechsel in `intermission` stimmt die Menge auf diesen Keys ab (Spalte `matched` wie im Endpunkt berechnet, aus `player_stats`), mit einem glaubwürdigen Anteil.

## 10. Abnahme am Freitag, 4.12. (Generalprobe)

Auf dem MacBook, mit beiden Handys, OBS und Beamer (oder grossem Bildschirm):

1. Reset über `/stage/control`.
2. `pregame`: Gemeinschafts-Ansicht zeigt beide Teams mit Fans, HCD vorne.
3. `break`: Beide spielen Goal or Not? und bekommen **dieselbe Szene**; nach der Antwort das Wir-Panel mit Teampunkten, Mitfans in Prozent, Platz im Team.
4. `intermission`: Jonas spielt Fan Duel; Verteilung der Stimmen sichtbar (falls Teil 7 gebaut).
5. `final`: Siegerbild mit Selects, Trophäe, «Simulated crowd».
6. Reset und alles noch einmal: zweiter Durchlauf identisch.
7. WLAN aus (Variante A) bzw. Saal-WLAN aus (Variante B): läuft es weiter?

Erst wenn das zweimal hintereinander klappt, gilt der Bau als fertig.

## 11. Nicht Teil dieses Auftrags, aber wichtig

- **Echte Clips für Gäste auf Render:** `/api/v1/rounds/{id}/clip` liefert Gästen die Frage-Clips (`backend/app/main.py:398`), und das Image enthält die Clips (`Dockerfile.web:20`). Laut Organisatoren sind Clips in einer öffentlich erreichbaren Demo nicht erlaubt. Entscheidung im Team, nicht hier.
- **Neutrale Fans:** Die Teamwahl kennt nur die sechs Teams (`backend/app/auth.py:146`); Gäste spielen standardmässig für HC Davos (`frontend/src/lib/fanApi.ts`). Kann im Q&A kommen.

## 12. Entscheidungen, die hier als Default gesetzt sind

| Punkt | Default in dieser Anleitung | Wer entscheidet |
|---|---|---|
| Zweites Team | U.S. Collegiate Selects (Gegner in den Daten; Clip und Fan Duel passen) | Adu |
| Namen Lena / Jonas, wer spielt wen | Beispielnamen, im Skript festgelegt | Adu |
| Zahlen der Menge | Beispielwerte in `stage.py` | Adu stimmt ab |
| Variante A oder B | A, wenn der Login-Test klappt | Thuki, nach Test am Di |
| Wer bedient `/stage/control` | eine Person aus dem Team neben der Bühne | Adu |
