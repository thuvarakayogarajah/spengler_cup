"""Replay API checks with synthetic data in an isolated in-memory database.

No match files, notebooks or running PostgreSQL databases are accessed.
"""

from __future__ import annotations

import json
import re
from collections.abc import Iterator
from pathlib import Path

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, text
from sqlalchemy.pool import StaticPool

from backend.app.main import app, get_engine


@pytest.fixture
def client() -> Iterator[TestClient]:
    engine = create_engine(
        "sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool
    )
    schema = (Path(__file__).parents[1] / "src/spengler_pipeline/db/schema.sql").read_text()
    tables = (
        "events",
        "shot_scenes",
        "player_stats",
        "replay_match_info",
        "replay_players",
        "replay_frames",
        "replay_event_details",
    )
    with engine.begin() as connection:
        # Use the real replay definitions; translate only PostgreSQL JSON syntax.
        for name in tables:
            match = re.search(rf"CREATE TABLE {name} \(.*?\n\);", schema, re.S)
            assert match is not None
            statement = match.group().replace("::jsonb", "").replace("jsonb_typeof", "json_type")
            connection.execute(text(statement))
        connection.execute(text(schema[schema.index("CREATE VIEW replay_timeline AS") :]))
        connection.execute(
            text("""
            INSERT INTO replay_match_info VALUES (1, '2025-01-01', 'Example Home', 'Example Away')
        """)
        )
        connection.execute(
            text("""
            INSERT INTO replay_players (player_id, team, full_name)
            VALUES ('10', 'Home', 'Example A'), ('20', 'Away', 'Example B')
        """)
        )
        connection.execute(
            text("""
            INSERT INTO events (event_index, period, event_type, primary_team, shot_result)
            VALUES (4, 1, 'Goal', 'Away', NULL), (1, 1, 'Shot', 'Home', 'Goal'),
                   (2, 1, 'Goal', 'Home', NULL), (3, 2, 'Shot', 'Away', 'Saved')
        """)
        )
        connection.execute(
            text("""
            INSERT INTO shot_scenes (event_index, xg, is_goal, shot_speed_kmh)
            VALUES (1, 0.25, TRUE, 80)
        """)
        )
        connection.execute(
            text("""
            INSERT INTO replay_frames (event_index, timestamp_ms, players)
            VALUES (:event_index, :timestamp_ms, :players)
        """),
            [
                {"event_index": index, "timestamp_ms": timestamp, "players": json.dumps(players)}
                for index, timestamp, players in (
                    (4, 1000, []),
                    (1, 1000, [{"id": "10", "team": "Home", "x": 2, "y": 3}]),
                    (2, 2000, []),
                    (3, 3000, []),
                )
            ],
        )
    app.dependency_overrides[get_engine] = lambda: engine
    try:
        with TestClient(app) as session:
            yield session
    finally:
        app.dependency_overrides.pop(get_engine, None)
        engine.dispose()


def test_match_and_player_mapping(client: TestClient) -> None:
    match = client.get("/api/v1/replay/match")
    assert match.status_code == 200
    assert match.json()["home_team_name"] == "Example Home"
    assert len(client.get("/api/v1/replay/players").json()) == 2
    players = client.get("/api/v1/replay/players", params={"team": "Home"}).json()
    assert [player["player_id"] for player in players] == ["10"]
    assert players[0]["jersey_number"] is None
    assert players[0]["stats_player_id"] is None
    assert client.get("/api/v1/replay/players", params={"team": "other"}).status_code == 422


def test_team_name_migration_preserves_events_positions_and_scores(client: TestClient) -> None:
    engine = app.dependency_overrides[get_engine]()
    migration = (
        Path(__file__).parents[1] / "backend/migrations/004_replay_team_names.sql"
    ).read_text()
    statement = re.search(r"UPDATE public\.replay_match_info.*?;", migration, re.S)
    assert statement is not None
    sql = statement.group().replace("public.", "").replace("DATE '2025-12-31'", "'2025-12-31'")
    with engine.begin() as connection:
        connection.execute(
            text("""
            UPDATE replay_match_info SET match_date = '2025-12-31',
                home_team_name = 'U.S. Collegiate Selects', away_team_name = 'HC Davos'
        """)
        )
        originals = {
            name: connection.execute(text(f"SELECT * FROM {name}")).all()
            for name in ("events", "replay_frames", "replay_players", "replay_timeline")
        }
        assert connection.execute(text(sql)).rowcount == 1
        assert connection.execute(text(sql)).rowcount == 0
        for name, rows in originals.items():
            assert connection.execute(text(f"SELECT * FROM {name}")).all() == rows
    match = client.get("/api/v1/replay/match").json()
    assert match["home_team_name"] == "HC Davos"
    assert match["away_team_name"] == "U.S. Collegiate Selects"


def test_team_name_migration_leaves_other_match_metadata_alone(client: TestClient) -> None:
    engine = app.dependency_overrides[get_engine]()
    migration = (
        Path(__file__).parents[1] / "backend/migrations/004_replay_team_names.sql"
    ).read_text()
    statement = re.search(r"UPDATE public\.replay_match_info.*?;", migration, re.S)
    assert statement is not None
    sql = statement.group().replace("public.", "").replace("DATE '2025-12-31'", "'2025-12-31'")
    with engine.begin() as connection:
        assert connection.execute(text(sql)).rowcount == 0
    assert client.get("/api/v1/replay/match").json()["home_team_name"] == "Example Home"


@pytest.mark.parametrize("resource", ["frames", "timeline"])
def test_cursor_handles_equal_timestamps_without_losing_events(
    client: TestClient, resource: str
) -> None:
    cursor: dict[str, int] = {}
    indices = []
    while True:
        response = client.get(f"/api/v1/replay/{resource}", params={"limit": 1, **cursor})
        assert response.status_code == 200
        page = response.json()
        indices.extend(item["event_index"] for item in page["items"])
        if page["next_cursor"] is None:
            break
        cursor = page["next_cursor"]
        assert len(indices) < 5
    assert indices == [1, 4, 2, 3]


def test_frames_return_json_positions_and_empty_snapshots(client: TestClient) -> None:
    page = client.get("/api/v1/replay/frames").json()
    assert page["items"][0]["players"] == [{"id": "10", "team": "Home", "x": 2, "y": 3}]
    assert page["items"][1]["players"] == []
    assert page["next_cursor"] is None


def test_timeline_score_survives_time_filter_and_does_not_double_count(client: TestClient) -> None:
    items = client.get("/api/v1/replay/timeline").json()["items"]
    assert [(item["home_score"], item["away_score"]) for item in items] == [
        (0, 0),
        (0, 1),
        (1, 1),
        (1, 1),
    ]
    assert items[0]["shot_xg"] == 0.25
    filtered = client.get(
        "/api/v1/replay/timeline",
        params={
            "from_timestamp_ms": 2000,
            "to_timestamp_ms": 2000,
        },
    ).json()["items"]
    assert [item["event_index"] for item in filtered] == [2]
    assert (filtered[0]["home_score"], filtered[0]["away_score"]) == (1, 1)


@pytest.mark.parametrize("resource", ["frames", "timeline"])
@pytest.mark.parametrize(
    "params",
    [
        {"limit": 0},
        {"limit": 1001},
        {"from_timestamp_ms": -1},
        {"after_timestamp_ms": 1000},
        {"after_event_index": 1},
        {"from_timestamp_ms": 2000, "to_timestamp_ms": 1000},
    ],
)
def test_invalid_windows_are_rejected(
    client: TestClient, resource: str, params: dict[str, int]
) -> None:
    assert client.get(f"/api/v1/replay/{resource}", params=params).status_code == 422


def test_empty_import_returns_404_or_empty_pages(client: TestClient) -> None:
    engine = app.dependency_overrides[get_engine]()
    with engine.begin() as connection:
        connection.execute(text("DELETE FROM replay_match_info"))
        connection.execute(text("DELETE FROM replay_frames"))
    assert client.get("/api/v1/replay/match").status_code == 404
    for resource in ("frames", "timeline"):
        assert client.get(f"/api/v1/replay/{resource}").json() == {
            "items": [],
            "next_cursor": None,
        }


def test_existing_api_still_available(client: TestClient) -> None:
    assert client.get("/health").json() == {"status": "ok"}
    assert client.get("/api/v1/players").json() == []
    # Watching is open to everyone; answering still needs a fan.
    assert client.post("/api/v1/rounds/1/answers", json={"answer": {}}).status_code == 401
