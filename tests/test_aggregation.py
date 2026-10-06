from spengler_pipeline.services import aggregation, enrichment


def _run(sample_events, sample_players, rink, match):
    enriched = enrichment.enrich_events(sample_events, rink)
    return (
        aggregation.build_scenes(enriched, sample_players, match),
        aggregation.build_player_stats(enriched, sample_players),
    )


def test_goal_is_one_scene_not_two(sample_events, sample_players, rink, match):
    scenes, _ = _run(sample_events, sample_players, rink, match)
    assert len(scenes) == 3  # nur Shots, das Goal-Event erzeugt keine eigene Szene
    assert sum(s.is_goal for s in scenes) == 1


def test_goal_scene_gets_assists_from_goal_event(sample_events, sample_players, rink, match):
    scenes, _ = _run(sample_events, sample_players, rink, match)
    goal = next(s for s in scenes if s.is_goal)
    assert goal.assists == ["Hanna Helper"]
    assert goal.team_name == "Home Team"


def test_empty_net_flag(sample_events, sample_players, rink, match):
    scenes, _ = _run(sample_events, sample_players, rink, match)
    assert [s.empty_net for s in scenes] == [False, False, True]


def test_player_stats(sample_events, sample_players, rink, match):
    _, stats = _run(sample_events, sample_players, rink, match)
    by_id = {s.player_id: s for s in stats}

    assert (by_id["10"].goals, by_id["10"].assists, by_id["10"].points) == (1, 0, 1)
    assert (by_id["11"].goals, by_id["11"].assists, by_id["11"].shot_attempts) == (0, 1, 0)
    assert by_id["20"].shot_attempts == 2
    assert by_id["20"].shots_on_goal == 1  # Saved zaehlt, Missed nicht
