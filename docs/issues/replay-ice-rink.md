# Match Replay: Show player markers on the rink

Status: Implemented locally at `/replay`. No GitHub issue has been created and
no dedicated frontend branch has been created; the changes are in the current
checkout for review.

Replay data is available through read-only API endpoints. The frontend should
show an event snapshot as a 2D rink with players from both teams. A dedicated
branch was planned after the replay API commit: `feature/replay-ice-rink`.

## Scope

- Draw a responsive 60 × 30 metre rink, for example as an SVG with a center
  line, blue lines, and goals.
- Fetch match names from `GET /api/v1/replay/match` and player information from
  `GET /api/v1/replay/players`.
- Fetch a snapshot from `GET /api/v1/replay/frames?limit=1` and display its
  `players` as markers on the rink.
- Map metre coordinates whose origin is at the rink center to the drawing area:
  `screen_x = (x + 30) / 60 * width`,
  `screen_y = (15 - y) / 30 * height`.
- Distinguish home and away players with different colors and a legend.
- Match frame player IDs to the player endpoint. Show verified jersey numbers
  when available; otherwise use a neutral marker. Do not infer jersey numbers
  from tracking IDs.
- Show loading and API error states, and handle a missing match record or empty
  snapshot.

## Acceptance criteria

- The rink is available on a frontend route and remains fully visible on narrow
  screens.
- Positions from a synthetic test frame appear in the expected locations,
  including the center and rink boundaries.
- The legend makes the two teams distinguishable.
- Missing names, jersey numbers, or positions do not cause an error.
- No confidential match files or real datasets are added to the frontend
  repository. Tests use fabricated values.
- The view is labeled as a historical event snapshot. It does not imply live
  data or continuous movement between events.

## Out of scope

Playback, interpolation, video synchronization, and additional database imports
may be handled in follow-up work. This issue covers the rink and player markers
for an existing snapshot.
