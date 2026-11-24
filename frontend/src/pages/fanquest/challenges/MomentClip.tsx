import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import ReplayRink from "../../../components/ReplayRink";
import { compareReplayOrder, eventClock, loadMatch, loadPlayers, type ReplayEvent, type ReplayFrame, type ReplayMatch, type ReplayPlayer } from "../../../replay/api";
import { blendFactor, blendPoint, blendPositions, puckPosition, shotTrace } from "../../../replay/playback";
import { replayTeamColors } from "../../../replay/teamColors";

// A player's key moment from the Match Center, replayed on the rink: the seconds before the
// moment and a little after. Positions come from GET /api/v1/replay/frames for that window only.

export type Moment = { event_index: number; timestamp_ms: number; period: number; game_clock_s: number | null; role: "goal" | "involved" | "shot"; shot_xg: number | null };
export type PlayerMoments = { replay_player_id: string | null; side: "Home" | "Away" | null; moments: Moment[] };

const BEFORE_MS = 6000;
const AFTER_MS = 1500;
const NOOP = () => {};

// Match and players are the same for every clip: load them once per page visit.
let shared: Promise<{ match: ReplayMatch | null; players: ReplayPlayer[] }> | null = null;
function sharedReplay() {
  shared ??= Promise.all([loadMatch(new AbortController().signal), loadPlayers(new AbortController().signal)])
    .then(([match, players]) => ({ match, players }))
    .catch((error) => { shared = null; throw error; });
  return shared;
}

async function windowItems<T>(path: string, moment: Moment, signal: AbortSignal): Promise<T[]> {
  const parameters = new URLSearchParams({
    from_timestamp_ms: String(Math.max(0, moment.timestamp_ms - BEFORE_MS)),
    to_timestamp_ms: String(moment.timestamp_ms + AFTER_MS),
    limit: "1000",
  });
  const response = await fetch(`/api/v1/replay/${path}?${parameters}`, { signal });
  if (!response.ok) throw new Error(`Replay request failed (${response.status})`);
  return ((await response.json()) as { items: T[] }).items;
}

export const MOMENT_LABEL: Record<Moment["role"], string> = { goal: "Goal", involved: "Involved in a goal", shot: "Dangerous shot" };

export default function MomentClip({ moment, playerId, label }: { moment: Moment; playerId: string; label: string }) {
  const [data, setData] = useState<{ frames: ReplayFrame[]; events: Map<number, ReplayEvent>; players: Map<string, ReplayPlayer>; match: ReplayMatch | null } | null>(null);
  const [failed, setFailed] = useState(false);
  const [time, setTime] = useState(moment.timestamp_ms - BEFORE_MS);
  const [playing, setPlaying] = useState(true);
  const frame = useRef(0);

  useEffect(() => {
    const controller = new AbortController();
    Promise.all([
      windowItems<ReplayFrame>("frames", moment, controller.signal),
      windowItems<ReplayEvent>("timeline", moment, controller.signal),
      sharedReplay(),
    ]).then(([frames, events, replay]) => {
      setData({
        frames: frames.sort(compareReplayOrder),
        events: new Map(events.map((event) => [event.event_index, event])),
        players: new Map(replay.players.map((player) => [player.player_id, player])),
        match: replay.match,
      });
    }).catch((error) => { if ((error as Error).name !== "AbortError") setFailed(true); });
    return () => controller.abort();
  }, [moment]);

  // Real-time playback from the start of the window to its end, once; the button replays it.
  useEffect(() => {
    if (!data || !playing) return;
    const reduced = globalThis.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    const end = moment.timestamp_ms + AFTER_MS;
    if (reduced) { setTime(moment.timestamp_ms); setPlaying(false); return; }
    const startedAt = performance.now();
    const from = moment.timestamp_ms - BEFORE_MS;
    const tick = (now: number) => {
      const next = Math.min(end, from + (now - startedAt));
      setTime(next);
      if (next >= end) { setPlaying(false); return; }
      frame.current = requestAnimationFrame(tick);
    };
    frame.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame.current);
  }, [data, playing, moment.timestamp_ms]);

  const view = useMemo(() => {
    if (!data?.frames.length) return null;
    const frames = data.frames;
    let index = 0;
    while (index + 1 < frames.length && frames[index + 1].timestamp_ms <= time) index += 1;
    const current = frames[index];
    const next = frames[index + 1];
    const factor = next ? blendFactor(current.timestamp_ms, next.timestamp_ms, time) : 0;
    const event = data.events.get(current.event_index);
    const nextEvent = next ? data.events.get(next.event_index) : undefined;
    const atMoment = data.frames.find((item) => item.event_index === moment.event_index);
    const momentEvent = data.events.get(moment.event_index);
    const shot = time >= moment.timestamp_ms && atMoment && momentEvent ? shotTrace(atMoment, { ...momentEvent, event_type: "Shot" }) : null;
    return {
      positions: blendPositions(current.players, next?.players, factor),
      puck: blendPoint(puckPosition(current, event), puckPosition(next, nextEvent), factor),
      shot,
    };
  }, [data, time, moment.event_index, moment.timestamp_ms]);

  const home = replayTeamColors(data?.match?.home_team_name ?? "", "Home");
  const away = replayTeamColors(data?.match?.away_team_name ?? "", "Away");
  const style = { "--replay-home-fill": home.fill, "--replay-home-trim": home.trim, "--replay-away-fill": away.fill, "--replay-away-trim": away.trim } as CSSProperties;
  const reached = time >= moment.timestamp_ms;

  if (failed) return <p className="fd-moment-empty">This moment could not be loaded.</p>;
  return <figure className="fd-moment" style={style}>
    <div className="fd-moment-rink">
      {view ? <ReplayRink positions={view.positions} players={data!.players} selectedId={playerId} onSelect={NOOP} puck={view.puck} shot={view.shot}
        homeName={data?.match?.home_team_name ?? ""} awayName={data?.match?.away_team_name ?? ""} />
        : <div className="fd-moment-loading" aria-hidden="true" />}
      {reached && <span className="fd-moment-flash" data-role={moment.role}>{MOMENT_LABEL[moment.role]}</span>}
    </div>
    <figcaption>
      <span>{label} · P{moment.period} {eventClock(moment.game_clock_s)}{moment.shot_xg != null && ` · xG ${moment.shot_xg.toFixed(2)}`}</span>
      <button type="button" className="fd-link" disabled={!data || playing} onClick={() => setPlaying(true)}>Replay</button>
    </figcaption>
  </figure>;
}
