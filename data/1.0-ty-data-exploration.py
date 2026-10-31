# %% [markdown]
# # EDA – Spengler Cup Events & Match-Statistik

# %% 0) Setup – HIER ANPASSEN
from pathlib import Path

import matplotlib.pyplot as plt
import numpy as np
import pandas as pd

pd.set_option("display.max_columns", None)
pd.set_option("display.max_rows", 200)
plt.rcParams["figure.figsize"] = (9, 4)

RAW = Path("/Users/thuvarakayograjah/Downloads/spengler-pipeline/data/raw")
EVENTS_FILE = RAW / "U.S. Collegiate Selects_HC Davos_Wisehockey_Match_Events_31_12_2025.csv"            # anpassen
STATS_FILE = RAW / "U.S. Collegiate Selects_HC Davos_Wisehockey_Match_Statistics_31_12_2025 All.csv"   # anpassen
SEP = ","                                   # bei Bedarf ";"

FIG_DIR = Path("../reports/figures")
FIG_DIR.mkdir(parents=True, exist_ok=True)

# Spaltennamen, sobald bekannt (None = noch nicht gefunden)
X, Y = None, None
SPEED = None
CLOCK = None
PLAYER = None
GOAL_VALUE = "Goal"
SLOTS = range(1, 13) 


def save(name: str) -> None:
    """Grafik speichern, damit sie in Doku und Präsentation landen kann."""
    plt.tight_layout()
    plt.savefig(FIG_DIR / f"{name}.png", dpi=150)
    plt.show()


 
# %% 1) Laden
events = pd.read_csv(EVENTS_FILE, sep=SEP)
stats = pd.read_csv(STATS_FILE, sep=SEP)
 
for name, d in [("events", events), ("stats", stats)]:
    print(f"=== {name}: {d.shape[0]} Zeilen × {d.shape[1]} Spalten")
 
# %% 1b) Rohformat der wichtigen Spalten anschauen
raw_shots = events[events["ShotResult"].notna()]
raw_shots[["EventPrimaryPlayerName", "EventStartCoordinate", "EventEndCoordinate",
           "StartPlayerCoordinates1", "ShotSpeed", "MatchClock", "Timestamp"]].head(10)
 
# %% 1c) Spieler-IDs vereinheitlichen (Zahl statt 143575.0 oder Text)
id_cols = (["EventPrimaryPlayerId", "EventSecondaryPlayerId"]
           + [f"StartPlayerId{i}" for i in SLOTS])
events[id_cols] = events[id_cols].apply(pd.to_numeric, errors="coerce").astype("Int64")
 
# %% 1d) Hilfsfunktionen für Koordinaten
def split_coordinate(s: pd.Series) -> pd.DataFrame:
    """Holt die ersten zwei Zahlen aus Text wie '(12.3, -4.5)' oder '12.3;-4.5'."""
    nums = s.astype("string").str.extractall(r"(-?\d+(?:\.\d+)?)")[0].unstack()
    out = pd.DataFrame(index=s.index, columns=["x", "y"], dtype=float)
    if nums.shape[1] >= 2:
        out.loc[nums.index, ["x", "y"]] = nums.iloc[:, :2].astype(float).values
    return out
 
 
def coordinates_of(player_ids: pd.Series, d: pd.DataFrame) -> pd.Series:
    """Koordinaten-Text des angegebenen Spielers, gesucht in den 12 Slots."""
    result = pd.Series(pd.NA, index=d.index, dtype="object")
    for i in SLOTS:
        match = (player_ids == d[f"StartPlayerId{i}"]).fillna(False).astype(bool)
        result = result.mask(match, d[f"StartPlayerCoordinates{i}"])
    return result
 
 
# %% 1e) Position des Schützen = Schussort
events["shooter_coordinate"] = coordinates_of(events["EventPrimaryPlayerId"], events)
events[["shooter_x", "shooter_y"]] = split_coordinate(events["shooter_coordinate"]).values
events[["event_x", "event_y"]] = split_coordinate(events["EventStartCoordinate"]).values
 
shots = events[events["ShotResult"].notna()].copy()
print("Schüsse:", len(shots))
print("ohne Schützen-Position:", shots["shooter_x"].isna().sum())
print("ohne EventStartCoordinate:", shots["event_x"].isna().sum())
 
# Sind beide Spalten (fast) gleich? Dann ist EventStartCoordinate schon der Schussort.
diff = np.hypot(shots["shooter_x"] - shots["event_x"], shots["shooter_y"] - shots["event_y"])
print("\nAbstand Schütze ↔ EventStartCoordinate:\n", diff.describe().round(2))
 
# %% 1f) Torhüter finden
# Goalies stehen fast das ganze Spiel auf dem Eis → pro Team die meisten Einsätze.
appearances = pd.concat([
    events[[f"StartPlayerId{i}", f"StartPlayerName{i}", f"StartPlayerTeam{i}"]]
    .set_axis(["player_id", "player_name", "team"], axis=1)
    for i in SLOTS
]).dropna(subset=["player_id"])
 
top = (appearances.groupby(["team", "player_id", "player_name"]).size()
       .rename("events_on_ice").reset_index()
       .sort_values(["team", "events_on_ice"], ascending=[True, False]))
print(top.groupby("team").head(3))   # Kontrolle: Platz 1 pro Team sollte der Goalie sein
 
GOALIE_IDS = set(top.groupby("team").head(1)["player_id"])
print("Erkannte Goalies:", top[top["player_id"].isin(GOALIE_IDS)]["player_name"].tolist())
# Falls falsch: GOALIE_IDS = {…} von Hand setzen (Backup-Goalie ergänzen, falls eingesetzt)
 
# %% 1g) Position des gegnerischen Goalies bei jedem Event
opp_goalie = pd.Series(pd.NA, index=events.index, dtype="object")
for i in SLOTS:
    is_opp_goalie = (
        events[f"StartPlayerId{i}"].isin(GOALIE_IDS)
        & (events[f"StartPlayerTeam{i}"] != events["EventPrimaryTeam"])
    ).fillna(False).astype(bool)
    opp_goalie = opp_goalie.mask(is_opp_goalie, events[f"StartPlayerCoordinates{i}"])
 
events[["goalie_x", "goalie_y"]] = split_coordinate(opp_goalie).values
shots = events[events["ShotResult"].notna()].copy()
print("Schüsse ohne gegnerischen Goalie in den Daten:", shots["goalie_x"].isna().sum())
 
# %% 1h) Spielzeit in Sekunden
def clock_to_seconds(s: pd.Series) -> pd.Series:
    """Akzeptiert Sekunden als Zahl oder Text wie 'mm:ss' / 'hh:mm:ss'."""
    numeric = pd.to_numeric(s, errors="coerce")
    if numeric.notna().mean() > 0.9:
        return numeric
    parts = s.astype("string").str.split(":", expand=True).apply(pd.to_numeric, errors="coerce")
    seconds = parts.iloc[:, -1].fillna(0)
    if parts.shape[1] >= 2:
        seconds += 60 * parts.iloc[:, -2].fillna(0)
    if parts.shape[1] >= 3:
        seconds += 3600 * parts.iloc[:, -3].fillna(0)
    return seconds.where(s.notna())
 
 
events["clock_s"] = clock_to_seconds(events["MatchClock"])
print(events[["Period", "MatchClock", "clock_s", "Timestamp"]].head())
print(events.groupby("Period")["clock_s"].agg(["min", "max"]))   # zählt die Uhr auf oder ab?
 

 # %% 1i) Zeit pro Schuss
shots = events[events["ShotResult"].notna()].copy()
shot_times = shots[["ShotXG", "ShotResult"]].join(
    events.loc[shots.index, ["Period", "MatchClock", "clock_s", "Timestamp"]]
)
print("Schüsse:", len(shot_times))
print("ohne Timestamp:", shot_times["Timestamp"].isna().sum())
print("ohne MatchClock:", shot_times["MatchClock"].isna().sum())
shot_times.sort_values(["Period", "clock_s"]).head(20)


# %% 1j) Videoposition pro Schuss
# %% 1j) Videoposition pro Schuss
# %% 1j) Videoposition pro Schuss – kalibriert am 2. Schuss
ANCHOR_VIDEO_S = 17 * 60 + 14            # 2. Schuss (gehalten) im Video bei 17:14
VIDEO_LENGTH_S = 3 * 3600 + 2 * 60 + 6   # 3:02:06

shot_ms = pd.to_numeric(shot_times["Timestamp"], errors="coerce")
anchor = shot_times.assign(ms=shot_ms).sort_values("ms").iloc[1]
print("Anker:", anchor[["Period", "MatchClock", "ShotResult", "ShotXG"]].to_dict())

shot_times["video_s"] = (shot_ms - anchor["ms"]) / 1000 + ANCHOR_VIDEO_S
shot_times["video_hms"] = pd.to_timedelta(shot_times["video_s"].round(), unit="s").astype(str)

print("ausserhalb des Videos:", (~shot_times["video_s"].between(0, VIDEO_LENGTH_S)).sum())
shot_times.sort_values("video_s")[["Period", "MatchClock", "ShotResult", "ShotXG", "video_hms"]]


# %% 2) Struktur und Datentypen
def profile(d: pd.DataFrame) -> pd.DataFrame:
    """Eine Zeile pro Spalte: Typ, Füllgrad, Eindeutige, Beispiel."""
    return pd.DataFrame({
        "dtype": d.dtypes.astype(str),
        "fill_rate": d.notna().mean().round(3),
        "n_unique": d.nunique(),
        "example": d.apply(lambda s: s.dropna().iloc[0] if s.notna().any() else None),
    })
 
 
events_profile = profile(events)
events_profile
 
# %%
stats_profile = profile(stats)
stats_profile
 
# %% 2b) Versteckte Fehlwerte: leere Texte, Platzhalter
placeholders = ["", " ", "-", "NA", "N/A", "null", "None", "nan"]
hidden = {
    c: int(events[c].isin(placeholders).sum())
    for c in events.select_dtypes("object").columns
    if events[c].isin(placeholders).any()
}
print("Spalten mit Platzhaltern statt NaN:", hidden or "keine")
 
# %% 3) Duplikate
print("Doppelte Event-Zeilen:", events.duplicated().sum())
print("Doppelte Statistik-Zeilen:", stats.duplicated().sum())
 
# %% 4) Ereignistypen
counts = events["EventType"].value_counts()
print(counts)
counts.sort_values().plot.barh(title="Anzahl Events pro Typ")
plt.xlabel("Anzahl")
save("01_event_types")
 
# %% 4b) Welche Spalte gehört zu welchem Ereignistyp?
event_cols = [c for c in events.columns
              if not c.startswith("StartPlayer") and c not in ("EventType",)]
pattern = events.groupby("EventType")[event_cols].apply(lambda g: g.notna().mean()).T.round(2)
 
fig, ax = plt.subplots(figsize=(10, max(6, len(pattern) * 0.22)))
im = ax.imshow(pattern.values, aspect="auto", cmap="Blues", vmin=0, vmax=1)
ax.set_xticks(range(len(pattern.columns)), pattern.columns, rotation=45, ha="right")
ax.set_yticks(range(len(pattern.index)), pattern.index, fontsize=7)
fig.colorbar(im, label="Füllgrad")
ax.set_title("Füllgrad der Spalten pro Ereignistyp")
save("02_fill_pattern_by_event_type")
 
# %% 5) Kategoriale Spalten: Werte und Schreibvarianten
cat_cols = [c for c in events.select_dtypes("object").columns
            if events[c].nunique() <= 30 and not c.startswith("StartPlayer")]
for c in cat_cols:
    print(f"\n--- {c}")
    print(events[c].value_counts(dropna=False).to_string())
 
# %% 5b)
for c in cat_cols:
    raw = events[c].dropna().astype(str).unique()
    normalized = pd.Series(raw).str.strip().str.lower()
    if normalized.nunique() < len(raw):
        print(f"{c}: {len(raw)} Werte, aber nur {normalized.nunique()} nach Normalisierung")
 
# %% 6) Spielablauf: Events pro Drittel und über die Zeit
pd.crosstab(events["EventType"], events["Period"], margins=True)
 
# %%
for period, g in events.groupby("Period"):
    plt.hist(g["clock_s"].dropna(), bins=40, alpha=0.6, label=f"Drittel {period}")
plt.xlabel("Spielzeit (s)")
plt.ylabel("Events")
plt.legend()
plt.title("Events über die Spielzeit")
save("03_events_over_time")
 
# %% 7) Schüsse: Ergebnis und Teams
shots["is_goal"] = shots["ShotResult"] == GOAL_VALUE
print(shots["ShotResult"].value_counts())
pd.crosstab(shots["EventPrimaryTeam"], shots["ShotResult"], margins=True)
 
# %% 7b) xG-Verteilung
print(shots["ShotXG"].describe())
print("Schüsse ohne xG:", shots["ShotXG"].isna().sum())
 
fig, axes = plt.subplots(1, 2, figsize=(11, 4))
shots["ShotXG"].plot.hist(bins=40, ax=axes[0], title="ShotXG – alle Schüsse")
shots.boxplot(column="ShotXG", by="ShotResult", ax=axes[1])
axes[1].set_title("ShotXG nach Ergebnis")
plt.suptitle("")
save("04_xg_distribution")
 
# %% 7c) xG-Summe vs. echte Tore (bei einem Spiel nur grobe Plausibilität)
shots.groupby("EventPrimaryTeam").agg(
    shots=("ShotXG", "size"), xg_sum=("ShotXG", "sum"), goals=("is_goal", "sum")
).round(2)
 
# %% 7d) Spielstärke und Empty Net
print(pd.crosstab(shots["TeamStrength"], shots["ShotResult"], margins=True))
for c in ["HomeGoalieOnIce", "AwayGoalieOnIce"]:
    print(c, events[c].value_counts(dropna=False).to_dict())
 
# %% 7e) Schusstempo – Einheit prüfen (km/h oder m/s?)
print(shots["ShotSpeed"].describe())
print("Schüsse mit Tempo:", shots["ShotSpeed"].notna().sum(), "von", len(shots))
# Faustregel: Median < 50 → vermutlich m/s (× 3.6 für km/h)
shots["ShotSpeed"].plot.hist(bins=30, title="ShotSpeed")
save("05_shot_speed")
 
# %% 7f) Koordinatensystem verstehen
print(events[["event_x", "event_y", "goalie_x", "goalie_y"]].describe().round(1))
# Aus min/max der Spielerpositionen: Feldgrösse, Einheit und Lage der Mitte ablesen.
 
# %% 7g) Shot Map (roh, noch nicht gespiegelt)
fig, ax = plt.subplots(figsize=(10, 5))
for result, g in shots.groupby("ShotResult"):
    ax.scatter(g["event_x"], g["event_y"],
               s=20 + 300 * g["ShotXG"].fillna(0), alpha=0.6, label=result)
ax.scatter(shots["goalie_x"], shots["goalie_y"], marker="x", c="black", s=15, label="Goalie")
ax.set_aspect("equal")
ax.legend()
ax.set_title("Schussorte (Punktgrösse = xG) und Goalie-Positionen")
save("06_shot_map_raw")
 
# %% 7h) Plausibilität: Tore sollten näher am Goalie sein als Fehlschüsse
shots["dist_to_goalie"] = np.hypot(shots["event_y"] - shots["goalie_x"],
                                   shots["event_y"] - shots["goalie_y"])
shots.groupby("is_goal")["dist_to_goalie"].describe().round(1)


GOAL_X = 26.0

# Richtung: auf welcher Seite steht der gegnerische Goalie?
direction = np.sign(shots["goalie_x"])

# Fallback ohne Goalie: übliche Richtung des Teams im selben Drittel
usual = (shots.dropna(subset=["goalie_x"])
         .groupby(["EventPrimaryTeam", "Period"])["goalie_x"]
         .median().pipe(np.sign))
fallback = shots.set_index(["EventPrimaryTeam", "Period"]).index.map(usual)
direction = direction.fillna(pd.Series(fallback, index=shots.index))

# Alle Schüsse aufs Tor bei x = +26 spiegeln
shots["x_norm"] = shots["event_x"] * direction
shots["y_norm"] = shots["event_y"] * direction

shots["distance"] = np.hypot(GOAL_X - shots["x_norm"], shots["y_norm"]).round(1)
shots["angle"] = np.degrees(
    np.arctan2(shots["y_norm"].abs(), GOAL_X - shots["x_norm"])
).round(0)

print("Schüsse ohne Richtung:", direction.isna().sum())
print("Schüsse hinter der Torlinie (Winkel > 90°):", (shots["angle"] > 90).sum())
print("Schüsse aus der eigenen Hälfte:", (shots["x_norm"] < 0).sum())
shots.groupby("is_goal")[["distance", "angle", "ShotXG"]].mean().round(2)

fig, ax = plt.subplots(figsize=(6, 5))
for result, g in shots.groupby("ShotResult"):
    ax.scatter(g["x_norm"], g["y_norm"], s=20 + 300 * g["ShotXG"].fillna(0),
               alpha=0.6, label=result)
ax.axvline(GOAL_X, color="red", linewidth=1)
ax.set_xlim(-2, 31)
ax.set_aspect("equal")
ax.legend()
ax.set_title("Schüsse auf ein Tor gespiegelt")
save("07_shot_map_normalized")
 
# %% 8) Konsistenzchecks
checks = {
    "xG ausserhalb 0–1": int((~shots["ShotXG"].dropna().between(0, 1)).sum()),
    "Assist ohne Tor": int(events.loc[events["GoalAssist1Id"].notna(), "ShotResult"]
                           .ne(GOAL_VALUE).sum()),
    "Assist2 ohne Assist1": int((events["GoalAssist2Id"].notna()
                                 & events["GoalAssist1Id"].isna()).sum()),
    "Schuss ohne Schütze": int(shots["EventPrimaryPlayerId"].isna().sum()),
    "Schütze nicht unter den 12 Spielern": int(shots["shooter_coordinate"].isna().sum()),
}
pd.Series(checks, name="Anzahl")
 
# %% 9) Match-Statistik verstehen
print(stats.columns.tolist())
stats_profile[["dtype", "n_unique", "example"]]
 
# %% 9b) Verknüpfung über Trikotnummer
# In den Events: "#29 Sandro Aeschlimann" → Nummer 29
# In den Events: "#29 Sandro Aeschlimann" → Nummer 29
events["shooter_jersey"] = (events["EventPrimaryPlayerName"]
                            .str.extract(r"#(\d+)")[0].astype("Int64"))
shots["shooter_jersey"] = events.loc[shots.index, "shooter_jersey"]

stats["Jersey"] = pd.to_numeric(stats["Jersey"], errors="coerce").astype("Int64")
 
jerseys_events = set(events["shooter_jersey"].dropna())
jerseys_stats = set(stats["Jersey"].dropna())
print(f"{len(jerseys_events & jerseys_stats)} von {len(jerseys_events)} Trikotnummern "
      f"aus den Events kommen in der Statistik vor")
# Achtung: Nummern sind nur pro Team eindeutig → zusätzlich über Team verknüpfen,
# sobald die Team-Spalte der Statistik bekannt ist.
 
# %% 9c) Abgleich: Tore und xG pro Spieler (Events vs. Statistik)
shots["shooter_jersey"] = events.loc[shots.index, "shooter_jersey"]

per_player = shots.groupby(["EventPrimaryTeam", "shooter_jersey"]).agg(
    shots=("ShotXG", "size"), xg_sum=("ShotXG", "sum"), goals=("is_goal", "sum")
).round(2).reset_index()
per_player.sort_values("xg_sum", ascending=False).head(10)
# Vergleich mit stats[["Jersey", "xGsum", …]] – Spaltennamen der Statistik eintragen
 
# %% 10) Machbarkeit der Spiele
usable = shots[shots["ShotXG"].between(0, 1) & shots["event_x"].notna()]
feasibility = pd.DataFrame([
    ("K1 Tor oder nicht?", len(usable), "Schuss mit xG und Position"),
    ("K2 Tempo-Check", int(usable["ShotSpeed"].notna().sum()), "Schuss mit Tempo"),
    ("K3 Regel-Blitz", int(events["StoppageOfPlayReason"].notna().sum()
                           + events["PenaltyReason"].notna().sum()), "Unterbrüche + Strafen"),
    ("L1 Drittel-Quiz", int(events["Period"].nunique()), "Drittel"),
    ("L2 Fan-Duell", len(usable) // 5, "Duelle à 5 Szenen"),
    ("L3 Gefahren-Ranking", len(usable), "Schüsse für Kombinationen"),
], columns=["Spiel", "Anzahl", "Einheit"])
feasibility
 
# %% [markdown]
# ## Befunde (ausfüllen)
# - Datenumfang: …
# - Koordinaten: Einheit, Feldmitte, EventStartCoordinate = Schussort? …
# - Goalies: erkannt als … (korrekt?)
# - Schusstempo: Einheit, Abdeckung …
# - Spielzeit: zählt auf/ab …
# - Auffälligkeiten / Inkonsistenzen: …
# - Abgleich mit Statistik: …
# - Entscheidungen für die Bereinigung: …
# - Machbarkeit der Spiele: …

import os
from dotenv import load_dotenv
from sqlalchemy import create_engine, text

# --- Verbindung ---
load_dotenv("../.env")          # liegt das Notebook direkt im Projektordner: ".env"
engine = create_engine(
    f"postgresql+psycopg://{os.environ['POSTGRES_USER']}:{os.environ['POSTGRES_PASSWORD']}"
    f"@{os.environ['POSTGRES_HOST']}:{os.environ['POSTGRES_PORT']}/{os.environ['POSTGRES_DB']}"
)

# --- Schusstempo: 0 bedeutet "nicht gemessen" → als fehlend behandeln ---
speed = shots["ShotSpeed"].mask(shots["ShotSpeed"] <= 0)
print("Schüsse ohne gemessenes Tempo:", speed.isna().sum(), "von", len(speed))

# --- Goalie spiegeln, Empty Net markieren ---
shots["goalie_x_norm"] = shots["goalie_x"] * direction
shots["goalie_y_norm"] = shots["goalie_y"] * direction
shots["is_empty_net"] = shots["goalie_x"].isna()

# --- Tabellen ans Schema anpassen ---
events_db = pd.DataFrame({
    "event_index":     events.index,
    "period":          events["Period"],
    "game_clock_s":    events["clock_s"].round().astype("Int64"),
    "event_type":      events["EventType"],
    "primary_team":    events["EventPrimaryTeam"],
    "team_strength":   events["TeamStrength"],
    "shot_result":     events["ShotResult"],
    "stoppage_reason": events["StoppageOfPlayReason"],
    "penalty_reason":  events["PenaltyReason"],
    "primary_player":  events["EventPrimaryPlayerName"],
    "assist1_id":      pd.to_numeric(events["GoalAssist1Id"], errors="coerce").astype("Int64"),
    "assist2_id":      pd.to_numeric(events["GoalAssist2Id"], errors="coerce").astype("Int64"),
})

valid = shots[shots["ShotXG"].between(0, 1)]
scenes_db = pd.DataFrame({
    "event_index":    valid.index,
    "xg":             valid["ShotXG"],
    "is_goal":        valid["is_goal"],
    "x_norm":         valid["x_norm"],
    "y_norm":         valid["y_norm"],
    "distance":       valid["distance"],
    "angle":          valid["angle"],
    "shot_speed_kmh": speed.loc[valid.index],
    "goalie_x_norm":  valid["goalie_x_norm"],
    "goalie_y_norm":  valid["goalie_y_norm"],
    "is_empty_net":   valid["is_empty_net"],
})

# --- Speichern (alles oder nichts) ---
with engine.begin() as con:
    con.execute(text("TRUNCATE events, shot_scenes CASCADE"))
    events_db.to_sql("events", con, if_exists="append", index=False)
    scenes_db.to_sql("shot_scenes", con, if_exists="append", index=False)

print(len(events_db), "Events und", len(scenes_db), "Schussszenen gespeichert")

# --- Prüfen ---
pd.read_sql("""
    SELECT e.period, e.primary_team,
           COUNT(*)                     AS shots,
           SUM(s.is_goal::int)          AS goals,
           ROUND(SUM(s.xg)::numeric, 2) AS xg_sum,
           SUM(s.is_empty_net::int)     AS empty_net
    FROM shot_scenes s JOIN events e USING (event_index)
    GROUP BY e.period, e.primary_team
    ORDER BY e.period, e.primary_team
""", engine)


import sys
sys.path.insert(0, "../src")
from spengler_pipeline.games.goal_or_not_goal import build_k1_rounds

pd.Series(build_k1_rounds(engine))