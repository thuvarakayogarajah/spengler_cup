import assert from "node:assert/strict";
import { test } from "node:test";
import { eventCallout, shortName } from "../src/replay/callout.ts";

// All names and events in this file are invented.
const players = new Map([["p1", { player_id: "p1", team: "Home", full_name: "Example Skater", jersey_number: 9 }]]);
const event = (extra) => ({ event_index: 1, timestamp_ms: 0, period: 1, game_clock_s: 0, primary_team: "Home",
  primary_player: null, home_score: 0, away_score: 0, ...extra });

test("labels name the player and the play", () => {
  assert.equal(shortName("  Test  Player Name "), "Name");
  assert.deepEqual(eventCallout(event({ event_type: "Pass", primary_player_id: "p1", secondary_player: "Other Receiver" }), players),
    { playerId: "p1", type: "Pass", text: "Pass · Skater → Receiver", tone: "event" });
  assert.equal(eventCallout(event({ event_type: "Shot", primary_player: "Test Shooter", shot_result: "Saved" }), players).text, "Shot · Shooter · Saved");
  assert.equal(eventCallout(event({ event_type: "Goal", primary_player: "Test Scorer" }), players).tone, "goal");
  assert.equal(eventCallout(event({ event_type: "PuckControl" }), players).text, "Puck control");
  assert.equal(eventCallout(undefined, players), null);
});
