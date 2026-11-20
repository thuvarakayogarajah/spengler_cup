import assert from "node:assert/strict";
import { test } from "node:test";
import { arrival, buildPassScenes, passPoints, teamCode } from "../src/replay/gameMode.ts";

// All teams, players, timestamps and positions in this file are invented.
const skaters = [{ id: "h1", team: "Home", x: 0, y: 0 }, { id: "a1", team: "Away", x: 5, y: 5 }];
const frame = (id, ms, start, end, players = skaters) => ({
  event_index: id, timestamp_ms: ms, players,
  event_start_x: start?.[0] ?? null, event_start_y: start?.[1] ?? null,
  event_end_x: end?.[0] ?? null, event_end_y: end?.[1] ?? null,
});
const event = (id, ms, type, extra = {}) => ({
  event_index: id, timestamp_ms: ms, period: 1, game_clock_s: 600 + ms / 1000,
  event_type: type, primary_team: "Home", primary_player: null, home_score: 1, away_score: 0, ...extra,
});

function play(passResult = "Successful", team = "Home") {
  const events = [
    event(1, 0, "Faceoff"),
    event(2, 10000, "Pass", { pass_result: passResult, primary_team: team, primary_player_id: "h1", secondary_player_id: "h2" }),
    event(3, 12000, "Pass", { pass_result: passResult, primary_team: team }),
    event(4, 14000, "Shot", { shot_result: "Goal" }),
    event(5, 15000, "Goal"),
  ];
  const frames = [
    frame(1, 0, [0, 0], null),
    frame(2, 10000, [-5, 2], [5, 2]),
    frame(3, 12000, [5, 2], [15, -4]),
    frame(4, 14000, [20, -3], [26, 0]),
    frame(5, 15000, [26, 0], null),
  ];
  return { events, frames };
}

test("points follow the prototype formula", () => {
  assert.equal(passPoints(0), 100);
  assert.equal(passPoints(7.5), 50);
  assert.equal(passPoints(15), 0);
  assert.equal(passPoints(40), 0);
});

test("a goal with two successful passes before the shot becomes one scene", () => {
  const { events, frames } = play();
  const [scene, ...rest] = buildPassScenes(frames, events);
  assert.equal(rest.length, 0);
  assert.equal(scene.dur, 9.4);
  assert.equal(scene.goalT, 8);
  assert.deepEqual(scene.passes.map((p) => [p.tf, p.s, p.e]), [[3, [-5, 2], [5, 2]], [5, [5, 2], [15, -4]]]);
  assert.equal(scene.passes[0].from, "h1");
  assert.equal(scene.passes[0].to, "h2");
  assert.deepEqual(scene.before, { Home: 1, Away: 0 });
  assert.deepEqual(scene.after, { Home: 2, Away: 0 });
  assert.ok(scene.puck.some(([t, x, y]) => t === 7.95 && x === 26.4 && Math.abs(y + 0.3) < 1e-9));
  assert.deepEqual(scene.frames.map((f) => f[0]), [3, 5, 7, 8]);
});

test("unsuccessful or opposing passes do not make a scene", () => {
  assert.equal(buildPassScenes(play("Failed").frames, play("Failed").events).length, 0);
  assert.equal(buildPassScenes(play("Successful", "Away").frames, play("Successful", "Away").events).length, 0);
});

test("the puck arrival time is found along the recorded puck path", () => {
  assert.equal(arrival([[0, 0, 0], [2, 10, 0]], 0, [10, 0]), 1.9);
  assert.equal(arrival([[0, 0, 0], [2, 10, 0]], 0, [0, 20]), 0.7);
});

test("team codes match the scoreboard style", () => {
  assert.equal(teamCode("HC Davos"), "HCD");
  assert.equal(teamCode("Team Canada"), "CAN");
});
