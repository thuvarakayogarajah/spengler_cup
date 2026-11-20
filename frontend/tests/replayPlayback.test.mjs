import assert from "node:assert/strict";
import { test } from "node:test";
import { changeClock, clockPosition, frameIndexAt, puckPosition, recordedPoint, replayTime, shotTrace } from "../src/replay/playback.ts";
import { loadReplay, loadReplayData } from "../src/replay/api.ts";

const clock = { positionMs: 0, anchorMs: 100, rate: 1, playing: true };
const frame = (id = 1, timestamp = 1000) => ({
  event_index: id, timestamp_ms: timestamp, players: [],
  event_start_x: 0, event_start_y: 0, event_end_x: 26, event_end_y: 2,
});
const event = (id = 1, timestamp = 1000) => ({
  event_index: id, timestamp_ms: timestamp, period: 1, game_clock_s: 0,
  event_type: "Shot", primary_team: "Home", primary_player: null,
  home_score: 0, away_score: 0, shot_result: "Saved",
});

for (const rate of [0.25, 0.5, 1, 2, 4, 8, 16]) {
  test(`playback uses recorded elapsed time at ${rate}x`, () => {
    assert.equal(clockPosition({ ...clock, rate }, 1100, 60000), 1000 * rate);
  });
}

test("rate changes and pause resume keep a continuous playhead", () => {
  const faster = changeClock(clock, 1100, 60000, { rate: 2 });
  assert.equal(faster.positionMs, 1000);
  assert.equal(clockPosition(faster, 1600, 60000), 2000);
  const paused = changeClock(faster, 1600, 60000, { playing: false });
  assert.equal(clockPosition(paused, 9000, 60000), 2000);
  const resumed = changeClock(paused, 9000, 60000, { playing: true });
  assert.equal(clockPosition(resumed, 9500, 60000), 3000);
});

test("seeking preserves playback and clamps to match boundaries", () => {
  const sought = changeClock(clock, 5000, 10000, { positionMs: 7000 });
  assert.equal(clockPosition(sought, 5500, 10000), 7500);
  assert.equal(clockPosition(sought, 20000, 10000), 10000);
  assert.equal(changeClock(clock, 500, 10000, { positionMs: -1 }).positionMs, 0);
  assert.equal(clockPosition(clock, 0, 10000), 0);
});

test("snapshot lookup respects gaps, backwards seeking and equal timestamps", () => {
  const entries = [frame(1, 1000), frame(2, 2000), frame(3, 2000), frame(4, 9000)];
  assert.equal(frameIndexAt([], 0), -1);
  assert.equal(frameIndexAt(entries, 999), -1);
  assert.equal(frameIndexAt(entries, 1000), 0);
  assert.equal(frameIndexAt(entries, 2000), 2);
  assert.equal(frameIndexAt(entries, 8999), 2);
  assert.equal(frameIndexAt(entries, 9000), 3);
  assert.equal(frameIndexAt(entries, 1500), 0);
});

test("elapsed time supports multi-hour recordings", () => {
  assert.equal(replayTime(0), "0:00");
  assert.equal(replayTime(65999), "1:05");
  assert.equal(replayTime(7384000), "2:03:04");
});

test("zero is a real coordinate; missing or invalid points stay hidden", () => {
  assert.deepEqual(recordedPoint(0, 0), { x: 0, y: 0 });
  for (const [x, y] of [[null, 0], [0, undefined], [NaN, 0], [0, Infinity], [32, 0], [0, -17]]) {
    assert.equal(recordedPoint(x, y), null);
  }
});

test("puck uses only recorded puck-event locations with an endpoint fallback", () => {
  assert.deepEqual(puckPosition(frame(), event()), { x: 0, y: 0 });
  assert.deepEqual(puckPosition({ ...frame(), event_start_x: null }, event()), { x: 26, y: 2 });
  assert.equal(puckPosition(frame(), { ...event(), event_type: "Penalty" }), null);
  assert.equal(puckPosition({ ...frame(), event_start_x: null, event_end_x: null }, event()), null);
  assert.equal(puckPosition(), null);
});

test("shot arrows require two different measured endpoints and mark goal shots", () => {
  assert.deepEqual(shotTrace(frame(), event()), {
    start: { x: 0, y: 0 }, end: { x: 26, y: 2 }, goal: false, team: "Home",
  });
  assert.equal(shotTrace(frame(), { ...event(), shot_result: "Goal" }).goal, true);
  for (const kind of ["Pass", "Goal", "Stoppage"]) {
    assert.equal(shotTrace(frame(), { ...event(), event_type: kind }), null);
  }
  assert.equal(shotTrace({ ...frame(), event_end_x: null }, event()), null);
  assert.equal(shotTrace({ ...frame(), event_end_x: 0, event_end_y: 0 }, event()), null);
});

function mockPages(t, { repeated = false, incomplete = false, failNext = false } = {}) {
  const requests = [];
  t.mock.method(globalThis, "fetch", async (path) => {
    const url = new URL(path, "http://synthetic.test");
    requests.push(url);
    const next = url.searchParams.has("after_timestamp_ms");
    if (next && failNext) return new Response("", { status: 503 });
    const frames = url.pathname.endsWith("/frames");
    const items = next ? [frames ? frame(2, 9000) : event(2, 9000)] : [frames ? frame() : event()];
    return Response.json({
      items: incomplete && !frames ? [] : items,
      next_cursor: !next || repeated ? { after_timestamp_ms: 1000, after_event_index: 1 } : null,
    });
  });
  return requests;
}

test("complete paginated loading includes the final match snapshot", async (t) => {
  const requests = mockPages(t);
  const progress = [];
  const replay = await loadReplay(new AbortController().signal, (count) => progress.push(count));
  assert.deepEqual(replay.frames.map((item) => item.event_index), [1, 2]);
  assert.equal(replay.frames.at(-1).timestamp_ms - replay.frames[0].timestamp_ms, 8000);
  assert.deepEqual(progress, [1, 2]);
  assert.equal(requests.length, 4);
  assert.equal(requests[2].searchParams.get("after_event_index"), "1");
  assert.equal(requests[0].searchParams.get("limit"), "1000");
});

for (const [options, message] of [
  [{ repeated: true }, /did not advance/],
  [{ incomplete: true }, /timeline is incomplete/],
  [{ failNext: true }, /503/],
]) {
  test(`partial or inconsistent matches fail safely: ${message}`, async (t) => {
    mockPages(t, options);
    await assert.rejects(loadReplay(new AbortController().signal), message);
  });
}

test("aborted loading cannot publish a partial recording", async (t) => {
  mockPages(t);
  const controller = new AbortController();
  controller.abort();
  await assert.rejects(loadReplay(controller.signal), { name: "AbortError" });
});

test("an absent match import shows an empty replay without requesting dependent tables", async (t) => {
  const paths = [];
  t.mock.method(globalThis, "fetch", async (path) => {
    paths.push(path);
    return new Response("", { status: 404 });
  });
  assert.deepEqual(await loadReplayData(new AbortController().signal), {
    match: null, players: [], frames: [], events: [],
  });
  assert.deepEqual(paths, ["/api/v1/replay/match"]);
});

test("a server failure is not treated as an absent match", async (t) => {
  t.mock.method(globalThis, "fetch", async () => new Response("", { status: 503 }));
  await assert.rejects(loadReplayData(new AbortController().signal), /503/);
});

test("a present match loads its players and recorded moments", async (t) => {
  const match = { match_id: 1, home_team_name: "Home", away_team_name: "Away", match_date: null };
  t.mock.method(globalThis, "fetch", async (path) => {
    if (path.endsWith("/match")) return Response.json(match);
    if (path.endsWith("/players")) return Response.json([]);
    return Response.json({ items: path.includes("/frames") ? [frame()] : [event()], next_cursor: null });
  });
  const replay = await loadReplayData(new AbortController().signal);
  assert.deepEqual(replay.match, match);
  assert.equal(replay.frames.length, 1);
  assert.equal(replay.events.length, 1);
});

test("short gaps blend linearly, long stoppages hold and then glide", async () => {
  const { blendFactor } = await import("../src/replay/playback.ts");
  assert.equal(blendFactor(1000, 2000, 1500), 0.5);
  assert.equal(blendFactor(1000, 2000, 500), 0);
  assert.equal(blendFactor(1000, 2000, 2500), 1);
  assert.equal(blendFactor(0, 10000, 5000), 0);
  assert.equal(blendFactor(0, 10000, 9500), 0.5);
  assert.equal(blendFactor(1000, 1000, 1000), 0);
});

test("blended positions move matching players and keep the rest", async () => {
  const { blendPositions, blendPoint } = await import("../src/replay/playback.ts");
  const now = [{ id: "1", team: "Home", x: 0, y: 0 }, { id: "2", team: "Away", x: 5, y: 5 }];
  const next = [{ id: "1", team: "Home", x: 10, y: -4 }];
  assert.deepEqual(blendPositions(now, next, 0.5), [{ id: "1", team: "Home", x: 5, y: -2 }, { id: "2", team: "Away", x: 5, y: 5 }]);
  assert.deepEqual(blendPositions(now, undefined, 0.5), now);
  assert.deepEqual(blendPoint({ x: 0, y: 0 }, { x: 4, y: 2 }, 0.25), { x: 1, y: 0.5 });
  assert.equal(blendPoint(null, { x: 4, y: 2 }, 0.5), null);
  assert.deepEqual(blendPoint({ x: 1, y: 1 }, null, 0.5), { x: 1, y: 1 });
});
