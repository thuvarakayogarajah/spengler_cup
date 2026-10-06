from spengler_pipeline.domain.models import EventType, TeamSide, Zone, ZoneLabel
from spengler_pipeline.services import enrichment


def test_zone_is_seen_from_acting_team():
    assert enrichment.classify_zone(ZoneLabel.HOME_TEAM_ZONE, TeamSide.HOME) == Zone.DEFENSIVE
    assert enrichment.classify_zone(ZoneLabel.HOME_TEAM_ZONE, TeamSide.AWAY) == Zone.OFFENSIVE
    assert enrichment.classify_zone(ZoneLabel.AWAY_TEAM_ZONE, TeamSide.AWAY) == Zone.DEFENSIVE
    assert enrichment.classify_zone(ZoneLabel.NEUTRAL_ZONE, TeamSide.HOME) == Zone.NEUTRAL


def test_zone_is_none_without_team():
    assert enrichment.classify_zone(ZoneLabel.NEUTRAL_ZONE, None) is None


def test_wisehockey_xg_is_used_when_available(sample_events, rink):
    shot = enrichment.enrich_event(sample_events[1], rink)
    assert shot.xg == 0.3
    assert shot.xg_source == "wisehockey"


def test_model_xg_is_fallback(sample_events, rink):
    shot = enrichment.enrich_event(sample_events[3], rink)
    assert shot.xg_source == "model"
    assert shot.xg is not None and 0 < shot.xg < 1


def test_empty_net_shot_gets_no_model_xg(sample_events, rink):
    shot = enrichment.enrich_event(sample_events[4], rink)
    assert shot.xg is None
    assert shot.xg_source is None


def test_non_shots_get_no_xg(sample_events, rink):
    for event in enrichment.enrich_events(sample_events, rink):
        if event.event_type != EventType.SHOT:
            assert event.xg is None
