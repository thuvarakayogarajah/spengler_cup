import assert from "node:assert/strict";
import { test } from "node:test";
import { compactTimeline, explainReplayEvent, filterTimeline, isTimelineHighlight, planEventSeek, timelineEntries, TIMELINE_PAGE_SIZE } from "../src/replay/timeline.ts";
import { changeClock, clockPosition, frameIndexAt } from "../src/replay/playback.ts";

// All names, teams, timestamps and positions in this file are invented.
const makeEvent = (id, timestamp, overrides = {}) => ({
  event_index: id, timestamp_ms: timestamp, period: 1, game_clock_s: 5,
  event_type: "Shot", primary_team: "Home", primary_player: "Example Skater",
  home_score: 0, away_score: 0, ...overrides,
});
const match = { match_id: 1, match_date: null, home_team_name: "Test Alpine", away_team_name: "Test Northern" };
const events = [
  makeEvent(1, 10000, { event_type: "Faceoff", primary_player: null }),
  makeEvent(2, 14000, { shot_result: "Saved", primary_player: "Éxample Skater", secondary_player: "Test Assistant", secondary_team: "Away" }),
  makeEvent(3, 14000, { event_type: "Goal", home_score: 1 }),
  makeEvent(4, 22000, { period: 2, event_type: "Pass", pass_result: "Successful", home_score: 1 }),
  makeEvent(5, 28000, { period: 2, event_type: "Penalty", primary_team: "Away", primary_player: null, penalty_reason: "Hooking", home_score: 1 }),
  makeEvent(6, 36000, { period: 3, event_type: "PuckControl", primary_player: null, primary_player_id: "roster-only", home_score: 1 }),
  makeEvent(7, 42000, { period: 3, event_type: "Stoppage", stoppage_reason: "Icing", primary_player: null, home_score: 1 }),
];
const players = [{ player_id: "roster-only", team: "Home", full_name: "Synthetic Roster", jersey_number: 19 }];
const frames = events.map((event) => ({
  event_index: event.event_index, timestamp_ms: event.timestamp_ms,
  players: [{ id: "synthetic", team: "Home", x: event.event_index, y: 0 }],
  event_start_x: null, event_start_y: null, event_end_x: null, event_end_y: null,
}));
const entries = timelineEntries(events, match, players);
const filters = (overrides = {}) => ({ period: null, types: [], query: "", ...overrides });
const ids = (list) => list.map(({ event }) => event.event_index);

test("chronological order uses recording timestamp then event id, without mutating input", () => {
  const reversed = [...events].reverse();
  assert.deepEqual(ids(timelineEntries(reversed, match, players)), [1, 2, 3, 4, 5, 6, 7]);
  assert.equal(reversed[0].event_index, 7);
});

test("period, multiple event types and case-insensitive search combine with AND", () => {
  assert.deepEqual(ids(filterTimeline(entries, filters({ period: 1, types: ["Shot", "Goal"], query: "EXAMPLE" }))), [2, 3]);
  assert.deepEqual(ids(filterTimeline(entries, filters({ period: 2, types: ["Shot", "Penalty"], query: "Northern HOOKING" }))), [5]);
  assert.deepEqual(ids(filterTimeline(entries, filters({ period: 1, types: ["Pass"], query: "example" }))), []);
});

test("search covers secondary players and teams, results, descriptions and roster fallback", () => {
  for (const [query, expected] of [
    ["assistant", [2]], ["northern saved", [2]], ["successful", [4]],
    ["hooking", [5]], ["synthetic #19", [6]], ["icing", [7]], ["tor", [3]],
  ]) assert.deepEqual(ids(filterTimeline(entries, filters({ query }))), expected);
});

test("reset-equivalent empty filters return every event, missing details stay honest", () => {
  assert.equal(filterTimeline(entries, filters()).length, events.length);
  const missing = timelineEntries([makeEvent(99, 1, { primary_player: null, primary_team: null })], null, [])[0];
  assert.equal(missing.team, null);
  assert.deepEqual(missing.participants, []);
  assert.equal(missing.description, "");
  assert.equal(entries[4].description, "Hooking"); // no invented two-minute penalty
});

test("compact window follows current position in both directions and remains bounded", () => {
  const many = timelineEntries(Array.from({ length: 100 }, (_, i) => makeEvent(i + 1, i * 1000)), match, []);
  const middle = compactTimeline(many, 50);
  assert.equal(middle.length, 6);
  assert.ok(ids(middle).includes(50));
  assert.deepEqual(ids(compactTimeline(many, 2)), [1, 2, 3, 4, 5, 6]);
  assert.ok(ids(compactTimeline(entries, 6)).includes(6));
  assert.deepEqual(compactTimeline([], null), []);
  assert.equal(TIMELINE_PAGE_SIZE, 25);
});

test("row seek uses timestamp, pauses exactly, and preserves selected equal-time event", () => {
  const plan = planEventSeek(events[1], frames, events, null, false);
  assert.equal(plan.positionMs, 4000);
  assert.equal(plan.playing, false);
  assert.equal(plan.period, null);
  const timestamp = frames[0].timestamp_ms + plan.positionMs;
  const exact = frameIndexAt(frames, timestamp, plan.eventIndex);
  assert.equal(frames[exact].event_index, 2);
  assert.equal(events[exact].home_score, 0);
  assert.equal(frameIndexAt(frames, timestamp), 2); // normal playback advances through Goal id 3
});

test("frequent passes do not crowd important highlights out of the compact view", () => {
  const passes = Array.from({ length: 30 }, (_, i) => makeEvent(100 + i, 15000 + i * 100, { event_type: "Pass" }));
  const mixed = timelineEntries([...events, ...passes], match, players);
  const compact = compactTimeline(mixed, 115);
  assert.ok(ids(compact).includes(115));
  assert.ok(compact.some(({ event }) => event.event_type === "Goal"));
  assert.equal(compact.filter(({ event }) => event.event_type === "Pass").length, 1);
});

test("highlights and explanations stay within recorded fields and knowledge level", () => {
  assert.equal(isTimelineHighlight(entries[0].event), false);
  assert.equal(isTimelineHighlight(entries[1].event), true);
  assert.match(explainReplayEvent(entries[2], "beginner"), /scores|score/i);
  const expert = explainReplayEvent(entries[1], "expert");
  assert.match(expert, /Period 1/);
  assert.match(expert, /Éxample Skater/);
  assert.doesNotMatch(expert, /two-minute|powerplay/i);
});

test("play uses up to three seconds lead-in, clamped to whole-match or period start", () => {
  assert.equal(planEventSeek(events[1], frames, events, null, true).positionMs, 1000);
  assert.equal(planEventSeek(events[0], frames, events, null, true).positionMs, 0);
  const periodStart = planEventSeek(events[3], frames, events, 2, true);
  assert.equal(periodStart.positionMs, 0);
  assert.equal(periodStart.durationMs, 6000);
  assert.equal(periodStart.playing, true);
});

test("cross-period seek changes restricted scope and retains cumulative match score", () => {
  const plan = planEventSeek(events[4], frames, events, 1, false);
  assert.equal(plan.period, 2);
  assert.equal(plan.positionMs, 6000);
  const periodFrames = frames.filter((frame) => [4, 5].includes(frame.event_index));
  assert.equal(periodFrames[frameIndexAt(periodFrames, 22000 + plan.positionMs)].event_index, 5);
  assert.equal(events.find((event) => event.event_index === 5).home_score, 1);
});

for (const rate of [0.5, 1, 2, 4]) test(`seek uses existing clock at ${rate}x and rewinding restores prior score and positions`, () => {
  const plan = planEventSeek(events[2], frames, events, null, true);
  let clock = changeClock({ positionMs: 20000, anchorMs: 0, rate, playing: true }, 100, plan.durationMs, plan);
  const position = clockPosition(clock, 100 + 3000 / rate, plan.durationMs);
  const atGoal = frameIndexAt(frames, 10000 + position);
  assert.equal(frames[atGoal].event_index, 3);
  assert.equal(events[atGoal].home_score, 1);
  const back = planEventSeek(events[0], frames, events, null, false);
  clock = changeClock(clock, 10000, back.durationMs, back);
  const rewound = frameIndexAt(frames, 10000 + clock.positionMs, back.eventIndex);
  assert.equal(events[rewound].home_score, 0);
  assert.equal(frames[rewound].players[0].x, 1);
  assert.equal(clock.playing, false);
  assert.equal(clock.rate, rate);
});

test("missing frame and zero-duration recording fail safely without a second timer", () => {
  assert.equal(planEventSeek(makeEvent(999, 1), frames, events, null, true), null);
  const single = planEventSeek(events[0], [frames[0]], [events[0]], null, true);
  assert.equal(single.durationMs, 0);
  assert.equal(single.playing, false);
  assert.equal(single.positionMs, 0);
});

test("scores read host first when HC Davos is the away side in the data", () => {
  const hostAway = { ...match, home_team_name: "Test Visitors", away_team_name: "HC Davos" };
  const goal = timelineEntries([makeEvent(1, 1000, { event_type: "Goal", home_score: 2, away_score: 5 })], hostAway, []);
  assert.equal(goal[0].score, "5:2");
  assert.match(explainReplayEvent(goal[0], "beginner"), /5–2/);
  assert.equal(timelineEntries([makeEvent(1, 1000, { home_score: 2, away_score: 5 })], match, [])[0].score, "2:5");
});
