"""Hitsch Fan Quest: Import von Wisehockey-Event-Snapshots in PostgreSQL.

Nur lokal verwenden; Matchdaten sind vertraulich.

Voraussetzungen:
    - PostgreSQL 16 in Docker-Container 'fan_quest_db'
    - SQL-Schema + Migration 003_match_replay.sql bereits angewandt
    - Original-Event-CSV mit unveraenderter Zeilenreihenfolge

Beispiele:
    python src/spengler_pipeline/export/replay_players.py --csv /lokaler/pfad/events.csv
    python src/spengler_pipeline/export/replay_players.py --verify-db
    python src/spengler_pipeline/export/replay_players.py --csv /lokaler/pfad/events.csv --apply

Standardmodus mit --csv: Daten nur pruefen, NICHT importieren.
--apply ist nur in vollstaendig leere Replay-Zieltabellen erlaubt.

WICHTIG: Bei einer bereits befuellten Datenbank NUR --verify-db verwenden.
Dieses Skript ist eigenstaendig und wird nicht von --save-to-db aufgerufen.

Das Skript legt keine Tabellen an und veraendert weder Docker noch APIs.
"""

from __future__ import annotations

import argparse
import csv
import io
import json
import math
import re
import subprocess
from collections import Counter
from datetime import date
from decimal import Decimal, InvalidOperation
from pathlib import Path
from typing import Any

REQUIRED = {"Period", "MatchClock", "Timestamp", "EventType", "EventPrimaryTeam"}
TARGET_TABLES = (
    "events",
    "replay_frames",
    "replay_players",
    "replay_event_details",
    "replay_match_info",
)
PLAYER_NAME_WITH_JERSEY = re.compile(r"^#(\d{1,2})\s+(.+)$")
Row = tuple[Any, ...]


def optional_text(value: Any) -> str | None:
    if value is None:
        return None
    value = str(value).strip()
    return None if value.lower() in {"", "nan", "none", "null"} else value


def optional_int(value: Any) -> int | None:
    value = optional_text(value)
    if value is None:
        return None
    try:
        numeric = Decimal(value)
    except InvalidOperation:
        raise ValueError("Ungueltiger ganzzahliger Wert") from None
    if not numeric.is_finite() or numeric != numeric.to_integral_value():
        raise ValueError("Ungueltiger ganzzahliger Wert")
    return int(numeric)


def optional_float(value: Any) -> float | None:
    value = optional_text(value)
    if value is None:
        return None
    try:
        result = float(value)
    except ValueError:
        raise ValueError("Ungueltige Kommazahl") from None
    if not math.isfinite(result):
        raise ValueError("Ungueltige Kommazahl")
    return result


def xy(value: Any) -> tuple[float | None, float | None]:
    value = optional_text(value)
    if value is None:
        return None, None
    parts = value.split(",")
    if len(parts) != 2:
        raise ValueError("Koordinate ist nicht im Format x,y")
    return optional_float(parts[0]), optional_float(parts[1])


def prepare(csv_path: Path) -> tuple[list[Row], list[Row], list[Row], list[Row]]:
    """Wandelt die Roh-CSV lokal in SQL-COPY-Tabellen um; keine DB-Zugriffe."""
    events: list[Row] = []
    frames: list[Row] = []
    details: list[Row] = []
    players: dict[str, Row] = {}
    event_types: Counter[str] = Counter()
    player_position_count = 0

    with csv_path.open("r", encoding="utf-8-sig", newline="") as handle:
        reader = csv.DictReader(handle)
        if reader.fieldnames is None:
            raise ValueError("CSV enthaelt keine Kopfzeile")
        missing = REQUIRED - set(reader.fieldnames)
        if missing:
            raise ValueError("Pflichtspalten fehlen: " + ", ".join(sorted(missing)))
        for n in range(1, 13):
            needed = {
                f"StartPlayerId{n}",
                f"StartPlayerName{n}",
                f"StartPlayerTeam{n}",
                f"StartPlayerCoordinates{n}",
            }
            if not needed.issubset(reader.fieldnames):
                raise ValueError(f"Spieler-Spaltengruppe {n} unvollstaendig")

        for index, row in enumerate(reader):
            try:
                ts = optional_int(row.get("Timestamp"))
                period = optional_int(row.get("Period"))
                game_clock = optional_float(row.get("MatchClock"))
                event_type = optional_text(row.get("EventType"))
                primary_team = optional_text(row.get("EventPrimaryTeam"))

                if ts is None or not 1_000_000_000_000 < ts < 3_000_000_000_000:
                    raise ValueError("Timestamp muss Unix-Millisekunden sein")
                if period is None or period < 1:
                    raise ValueError("Ungueltiges Drittel")
                if event_type is None:
                    raise ValueError("EventType fehlt")
                if primary_team not in (None, "Home", "Away"):
                    raise ValueError("Unbekanntes EventPrimaryTeam")

                # Die vorhandene events-Tabelle speichert ganze Sekunden.
                # Wie im bereits ausgefuehrten Notebook-Erstimport: abschneiden.
                clock_s = int(game_clock) if game_clock is not None else None
                events.append(
                    (
                        index,
                        period,
                        clock_s,
                        event_type,
                        primary_team,
                        optional_text(row.get("TeamStrength")),
                        optional_text(row.get("ShotResult")),
                        optional_text(row.get("StoppageOfPlayReason")),
                        optional_text(row.get("PenaltyReason")),
                        optional_text(row.get("EventPrimaryPlayerName")),
                        optional_int(row.get("GoalAssist1Id")),
                        optional_int(row.get("GoalAssist2Id")),
                    )
                )
                event_types[event_type] += 1

                snapshot: list[dict[str, Any]] = []
                for n in range(1, 13):
                    pid_num = optional_int(row.get(f"StartPlayerId{n}"))
                    team = optional_text(row.get(f"StartPlayerTeam{n}"))
                    px, py = xy(row.get(f"StartPlayerCoordinates{n}"))
                    if pid_num is None or team is None or px is None or py is None:
                        continue
                    if team not in ("Home", "Away"):
                        raise ValueError("Unbekanntes Spielerteam")
                    if abs(px) > 31 or abs(py) > 16:
                        raise ValueError("Spielerposition ausserhalb der erwarteten Eisflaeche")
                    pid = str(pid_num)
                    snapshot.append({"id": pid, "team": team, "x": px, "y": py})
                    player_position_count += 1
                    raw_name = optional_text(row.get(f"StartPlayerName{n}"))
                    match = PLAYER_NAME_WITH_JERSEY.match(raw_name or "")
                    jersey = int(match.group(1)) if match else None
                    name = match.group(2) if match else raw_name
                    if pid not in players:
                        # Nicht aus der ID auf die Trikotnummer schliessen.
                        # stats_player_id bleibt bis zum verifizierten Abgleich NULL.
                        players[pid] = (pid, team, name, jersey, None)
                    else:
                        old = players[pid]
                        if old[1] != team:
                            raise ValueError("Widerspruechliche Teamzuordnung fuer Spieler-ID")
                        # Spaetere Eintraege koennen zusaetzliche Namens-/Trikotinfos liefern.
                        players[pid] = (
                            pid,
                            team,
                            old[2] or name,
                            old[3] if old[3] is not None else jersey,
                            None,
                        )

                sx, sy = xy(row.get("EventStartCoordinate"))
                ex, ey = xy(row.get("EventEndCoordinate"))
                frames.append((index, ts, json.dumps(snapshot, ensure_ascii=False), sx, sy, ex, ey))
                details.append(
                    (
                        index,
                        # Spieler-IDs wie im bereits ausgefuehrten Notebook-Erstimport.
                        str(primary_id)
                        if (primary_id := optional_int(row.get("EventPrimaryPlayerId"))) is not None
                        else None,
                        str(secondary_id)
                        if (secondary_id := optional_int(row.get("EventSecondaryPlayerId")))
                        is not None
                        else None,
                        optional_text(row.get("EventSecondaryPlayerName")),
                        optional_text(row.get("EventSecondaryTeam")),
                        optional_text(row.get("PassResult")),
                        optional_float(row.get("PassSpeed")),
                        optional_text(row.get("PuckControlState")),
                        optional_text(row.get("TeamStrengthType")),
                        optional_text(row.get("EventPosition")),
                        optional_text(row.get("FaceoffSpot")),
                    )
                )
            except (ValueError, TypeError, OverflowError) as exc:
                # Keine Rohdaten in Logs/Fehlerausgaben zeigen.
                raise ValueError(f"Ungueltige Daten in CSV-Zeile {index + 2}: {exc}") from None

    if not events:
        raise ValueError("Die CSV enthaelt keine Events")

    # Keine Rohdaten oder einzelnen Spielernamen ausgeben.
    print(f"Events: {len(events)}")
    print(f"Replay-Frames: {len(frames)}")
    print(f"Spieler-IDs: {len(players)}")
    print(f"Spielerpositionen: {player_position_count}")
    print(f"Goal-Events: {event_types['Goal']}")
    print("Spieler mit unbekannter Trikotnummer:", sum(p[3] is None for p in players.values()))
    return events, frames, details, list(players.values())


def run_psql(args: argparse.Namespace, sql: str | None = None, *, script: str | None = None) -> str:
    command = [
        "docker",
        "exec",
        *(["-i"] if script is not None else []),
        args.container,
        "psql",
        "-X",
        "-U",
        args.db_user,
        "-d",
        args.db_name,
        "-v",
        "ON_ERROR_STOP=1",
        "-P",
        "pager=off",
    ]
    command.extend(["-f", "-"] if script is not None else ["-At", "-c", sql or ""])
    try:
        response = subprocess.run(
            command,
            input=script,
            capture_output=True,
            text=True,
            check=False,
        )
    except FileNotFoundError as exc:
        raise RuntimeError("Docker-Befehl nicht gefunden") from exc
    if response.returncode != 0:
        # stderr kann SQL-CSV-Datenausschnitte enthalten: nicht ausgeben.
        raise RuntimeError(
            "PostgreSQL-Aufruf fehlgeschlagen. Details nur lokal pruefen; keine Rohdaten teilen."
        )
    return response.stdout.strip()


def check_db(args: argparse.Namespace) -> dict[str, int]:
    query = "SELECT " + ",".join(f"(SELECT COUNT(*) FROM {name})" for name in TARGET_TABLES) + ";"
    counts = [int(value) for value in run_psql(args, query).split("|")]
    return dict(zip(TARGET_TABLES, counts, strict=True))


def verify_db(args: argparse.Namespace) -> None:
    counts = check_db(args)
    print("Datenbank-Tabellen (Anzahl Zeilen):")
    for name, count in counts.items():
        print(f"  {name}: {count}")
    row = run_psql(
        args,
        """
        SELECT COUNT(*), COALESCE(MAX(home_score),0), COALESCE(MAX(away_score),0)
        FROM replay_timeline;
    """,
    )
    total, home, away = map(int, row.split("|"))
    print(f"Replay-Timeline: {total} Events; Home {home} Tore, Away {away} Tore")
    print("Hinweis: Home/Away-Zuordnung und Trikotnummern vor dem Frontend validieren.")


def as_copy_rows(rows: list[Row]) -> str:
    buffer = io.StringIO(newline="")
    for row in rows:
        fields = []
        for value in row:
            if value is None:
                fields.append(r"\N")
                continue
            value = str(value)
            # psql treats a standalone \\. line as the COPY terminator, even
            # inside a quoted multiline field. Do not allow script injection.
            if r"\." in value.splitlines():
                raise ValueError("Ungueltiger COPY-Endmarker in einem Textfeld")
            # Quote every non-NULL field, so literal \\N stays text, not SQL NULL.
            fields.append('"' + value.replace('"', '""') + '"')
        buffer.write(",".join(fields) + "\n")
    return buffer.getvalue()


def build_copy_script(
    events: list[Row],
    frames: list[Row],
    details: list[Row],
    players: list[Row],
    args: argparse.Namespace,
) -> str:
    data = [
        (
            "events",
            "event_index period game_clock_s event_type primary_team team_strength "
            "shot_result stoppage_reason penalty_reason primary_player assist1_id assist2_id",
            events,
        ),
        ("replay_players", "player_id team full_name jersey_number stats_player_id", players),
        (
            "replay_frames",
            "event_index timestamp_ms players event_start_x event_start_y event_end_x event_end_y",
            frames,
        ),
        (
            "replay_event_details",
            "event_index primary_player_id secondary_player_id secondary_player "
            "secondary_team pass_result pass_speed_kmh puck_control_state team_strength_type "
            "event_position faceoff_spot",
            details,
        ),
        (
            "replay_match_info",
            "match_id match_date home_team_name away_team_name",
            [(1, args.match_date, args.home_team, args.away_team)],
        ),
    ]
    # Recheck emptiness while holding write locks, in the same transaction as COPY.
    # This closes the race between the preliminary check_db() and the import.
    tables = ", ".join(f"public.{name}" for name in TARGET_TABLES)
    occupied = " OR ".join(f"EXISTS (SELECT 1 FROM public.{name})" for name in TARGET_TABLES)
    chunks = [
        "BEGIN;\n",
        f"LOCK TABLE {tables} IN SHARE ROW EXCLUSIVE MODE;\n",
        "DO $import_guard$ BEGIN\n",
        f"IF {occupied} THEN\n",
        "RAISE EXCEPTION 'Import nur in leere Zieltabellen erlaubt';\n",
        "END IF; END; $import_guard$;\n",
    ]
    for table, fields, rows in data:
        chunks.append(
            f"COPY public.{table} ({', '.join(fields.split())}) "
            "FROM STDIN WITH (FORMAT CSV, NULL '\\N');\n"
        )
        chunks.append(as_copy_rows(rows))
        chunks.append("\\.\n")
    chunks.append("COMMIT;\n")
    return "".join(chunks)


def main() -> None:
    parser = argparse.ArgumentParser(
        description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter
    )
    parser.add_argument("--csv", type=Path, help="Pfad zur vertraulichen Event-CSV (nur lokal)")
    parser.add_argument(
        "--apply", action="store_true", help="Import nur in leere Zieltabellen schreiben"
    )
    parser.add_argument(
        "--verify-db", action="store_true", help="Bereits importierte Daten in PostgreSQL pruefen"
    )
    parser.add_argument("--container", default="fan_quest_db")
    parser.add_argument("--db-user", default="fan_quest")
    parser.add_argument("--db-name", default="fan_quest")
    parser.add_argument("--match-date", default="2025-12-31")
    parser.add_argument("--home-team", default="HC Davos")
    parser.add_argument("--away-team", default="U.S. Collegiate Selects")
    args = parser.parse_args()

    if args.verify_db:
        if args.apply:
            parser.error("--verify-db und --apply nicht gemeinsam verwenden")
        verify_db(args)
        return

    if args.csv is None:
        parser.error("Bitte --csv angeben oder --verify-db verwenden")
    if not args.csv.is_file():
        parser.error("CSV-Datei nicht gefunden")
    date.fromisoformat(args.match_date)
    events, frames, details, players = prepare(args.csv)
    if not args.apply:
        print("VALIDIERUNG ERFOLGREICH. Keine Datenbankveraenderung (Standardmodus).")
        print("Zum bereits durchgefuehrten Erstimport: bitte NICHT erneut --apply verwenden.")
        return

    counts = check_db(args)
    if any(counts.values()):
        raise SystemExit(
            "Import abgebrochen: Mindestens eine Zieltabelle enthaelt Daten. Nichts ueberschrieben."
        )
    script = build_copy_script(events, frames, details, players, args)
    # Der gesamte COPY-Import laeuft in EINER Transaktion.
    run_psql(args, script=script)
    print("Import erfolgreich abgeschlossen.")
    verify_db(args)


if __name__ == "__main__":
    main()
