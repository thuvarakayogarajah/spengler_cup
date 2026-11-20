import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { Link } from "react-router";
import FanQuestLayout from "../../components/FanQuestLayout";
import QuestFooter from "../../components/QuestFooter";
import ReplayTeamMark from "../../components/ReplayTeamMark";
import ReplayRink from "../../components/ReplayRink";
import ReplayEventTimeline from "../../components/ReplayEventTimeline";
import InfoQuest from "../../components/InfoQuest";
import ReplayPlayersPanel from "../../components/ReplayPlayersPanel";
import ReplayGameMode from "../../components/ReplayGameMode";
import { buildPassScenes } from "../../replay/gameMode";
import { eventCallout, rinkPercent } from "../../replay/callout";
import { eventTitle, explainReplayEvent, planEventSeek, timelineEntries } from "../../replay/timeline";
import {
  eventClock, loadReplayData,
  type ReplayEvent, type ReplayFrame, type ReplayMatch, type ReplayPlayer,
} from "../../replay/api";
import {
  blendFactor, blendPoint, blendPositions, changeClock, clockPosition, frameIndexAt, puckPosition, shotTrace,
  type PlaybackClock,
} from "../../replay/playback";
import { replayTeamColors } from "../../replay/teamColors";
import { readFanProfile } from "../../lib/fanProfile";
import "./MatchReplayPage.css";

type ReplayData = {
  match: ReplayMatch | null;
  players: ReplayPlayer[];
  frames: ReplayFrame[];
  events: ReplayEvent[];
};

const RATES = [0.25, 0.5, 1, 2, 4, 8, 16];
const newClock = (): PlaybackClock => ({ positionMs: 0, anchorMs: 0, rate: 1, playing: false });

export default function MatchReplayPage() {
  const [profile] = useState(readFanProfile);
  const [data, setData] = useState<ReplayData | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadedCount, setLoadedCount] = useState(0);
  const [error, setError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [elapsedMs, setElapsedMs] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [rate, setRate] = useState(1);
  const [period, setPeriod] = useState<number | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [selectedEventId, setSelectedEventId] = useState<number | null>(null);
  const [exactSnapshotId, setExactSnapshotId] = useState<number | null>(null);
  const [gameMode, setGameMode] = useState(false);
  const clock = useRef<PlaybackClock>(newClock());
  const rink = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    clock.current = newClock();
    setElapsedMs(0);
    setPlaying(false);
    setRate(1);
    setPeriod(null);
    setLoading(true);
    setLoadedCount(0);
    setError(false);
    setData(null);
    setSelectedId(null);
    setSelectedEventId(null);
    setExactSnapshotId(null);
    setGameMode(false);
    loadReplayData(controller.signal, (count) => { if (active) setLoadedCount(count); }).then((replay) => {
      if (active) setData(replay);
    }).catch(() => {
      controller.abort();
      if (active) setError(true);
    }).finally(() => {
      if (active) setLoading(false);
    });
    return () => { active = false; controller.abort(); };
  }, [attempt]);

  const events = useMemo(() => new Map(data?.events.map((event) => [event.event_index, event]) ?? []), [data?.events]);
  const availablePeriods = useMemo(() => new Set((data?.frames ?? []).map((item) =>
    events.get(item.event_index)?.period,
  ).filter((value): value is number => value != null && Number.isInteger(value) && value > 0)), [data?.frames, events]);
  const periodOptions = Array.from(new Set([1, 2, 3, ...availablePeriods])).sort((a, b) => a - b);
  const frames = useMemo(() => period == null ? data?.frames ?? [] : (data?.frames ?? []).filter((item) =>
    events.get(item.event_index)?.period === period,
  ), [data?.frames, events, period]);
  const scopeLabel = period == null ? "Full Game" : `Period ${period}`;
  const startTimestamp = frames[0]?.timestamp_ms ?? 0;
  const durationMs = Math.max(0, (frames.at(-1)?.timestamp_ms ?? startTimestamp) - startTimestamp);
  const timestamp = startTimestamp + elapsedMs;
  const index = frameIndexAt(frames, timestamp, !playing ? exactSnapshotId ?? undefined : undefined);
  const frame = frames[index];
  const players = useMemo(() => new Map(data?.players.map((player) => [player.player_id, player]) ?? []), [data?.players]);
  const event = frame ? events.get(frame.event_index) : undefined;
  const selectedEvent = selectedEventId != null ? events.get(selectedEventId) : undefined;
  const entries = useMemo(() => timelineEntries(data?.events ?? [], data?.match ?? null, data?.players ?? []), [data]);
  const replayHighlights = useMemo(() => (data?.events ?? []).filter((item) =>
    ["Goal", "Penalty"].includes(item.event_type) && (period == null || item.period === period) && item.timestamp_ms >= startTimestamp,
  ), [data?.events, period, startTimestamp]);
  const snapshotEvent = selectedEvent ?? event;
  const snapshotEntry = useMemo(() => snapshotEvent == null ? null : entries.find((entry) => entry.event.event_index === snapshotEvent.event_index) ?? null, [entries, snapshotEvent]);
  const positions = useMemo(() => frame?.players.filter((position) =>
    (position.team === "Home" || position.team === "Away") && Number.isFinite(position.x) && Number.isFinite(position.y),
  ) ?? [], [frame]);
  const shots = useMemo(() => frames.flatMap((item) => {
    const detail = events.get(item.event_index);
    return detail?.event_type === "Shot" ? [{ frame: item, event: detail, timestamp_ms: item.timestamp_ms, event_index: item.event_index }] : [];
  }), [frames, events]);
  const lastShot = shots[frameIndexAt(shots, timestamp, frame?.event_index)];
  const trace = useMemo(() => lastShot ? shotTrace(lastShot.frame, lastShot.event) : null, [lastShot]);
  const visibleTrace = lastShot && (timestamp - lastShot.timestamp_ms <= 1500 || (!playing && lastShot.frame === frame)) ? trace : null;
  const puck = useMemo(() => puckPosition(frame, event), [frame, event]);
  // Glide between snapshots on the rink; a picked event still shows its exact snapshot.
  const nextFrame = frames[index + 1];
  const blend = frame && nextFrame && !(!playing && exactSnapshotId != null)
    ? blendFactor(frame.timestamp_ms, nextFrame.timestamp_ms, timestamp) : 0;
  const nextPositions = useMemo(() => nextFrame?.players.filter((position) =>
    (position.team === "Home" || position.team === "Away") && Number.isFinite(position.x) && Number.isFinite(position.y),
  ), [nextFrame]);
  const nextPuck = useMemo(() => puckPosition(nextFrame, nextFrame ? events.get(nextFrame.event_index) : undefined), [nextFrame, events]);
  const rinkPositions = useMemo(() => blendPositions(positions, nextPositions, blend), [positions, nextPositions, blend]);
  const rinkPuck = useMemo(() => blendPoint(puck, nextPuck, blend), [puck, nextPuck, blend]);
  // Name of the player and the play, next to that player while the event is fresh.
  const callout = useMemo(() => eventCallout(event, players), [event, players]);
  const calloutAnchor = callout?.playerId ? rinkPositions.find((position) => position.id === callout.playerId) ?? rinkPuck : rinkPuck;
  const calloutVisible = callout && calloutAnchor && (!playing || timestamp - (frame?.timestamp_ms ?? 0) <= 2500);
  const passScenes = useMemo(() => gameMode && data ? buildPassScenes(data.frames, data.events) : [], [gameMode, data]);
  const goalVisible = (event?.event_type === "Goal" || event?.shot_result === "Goal") &&
    (!playing || timestamp - (frame?.timestamp_ms ?? 0) <= 1500);
  const homeName = data?.match?.home_team_name ?? "Home team";
  const awayName = data?.match?.away_team_name ?? "Away team";
  const homeColors = replayTeamColors(homeName, "Home");
  const awayColors = replayTeamColors(awayName, "Away");
  const teamFill = useMemo(() => ({ Home: homeColors.fill, Away: awayColors.fill }), [homeColors.fill, awayColors.fill]);
  const teamTrim = useMemo(() => ({ Home: homeColors.trim, Away: awayColors.trim }), [homeColors.trim, awayColors.trim]);
  const teamStyles = {
    "--replay-border": "#ecebe660",
    "--replay-home-fill": homeColors.fill,
    "--replay-home-trim": homeColors.trim,
    "--replay-away-fill": awayColors.fill,
    "--replay-away-trim": awayColors.trim,
  } as CSSProperties;

  useEffect(() => {
    if (!playing || durationMs <= 0) return;
    let animation = 0;
    const tick = (now: number) => {
      if (!clock.current.playing) return;
      const position = clockPosition(clock.current, now, durationMs);
      if (position >= durationMs) {
        clock.current = changeClock(clock.current, now, durationMs, { positionMs: durationMs, playing: false });
        setElapsedMs(durationMs);
        setPlaying(false);
        return;
      }
      setElapsedMs(position);
      animation = requestAnimationFrame(tick);
    };
    animation = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(animation);
  }, [playing, durationMs]);

  function updateClock(update: Partial<Pick<PlaybackClock, "positionMs" | "rate" | "playing">>) {
    const next = changeClock(clock.current, performance.now(), durationMs, update);
    if (next.positionMs >= durationMs) next.playing = false;
    clock.current = next;
    setElapsedMs(next.positionMs);
    setPlaying(next.playing);
    setRate(next.rate);
    if (update.positionMs != null || update.playing) setExactSnapshotId(null);
    if (update.positionMs != null) setSelectedEventId(null);
  }

  function togglePlayback() {
    const atEnd = clockPosition(clock.current, performance.now(), durationMs) >= durationMs;
    updateClock({ playing: !clock.current.playing, ...(atEnd ? { positionMs: 0 } : {}) });
  }

  function startGameMode() {
    if (!data) return;
    if (clock.current.playing) updateClock({ playing: false });
    setSelectedId(null);
    setGameMode(true);
  }

  function selectPeriod(next: number | null) {
    if (next === period) return;
    if (next !== null && !availablePeriods.has(next)) return;
    // The new period has its own time origin and duration. Pause before switching
    // so no animation tick can carry the previous period's playhead into it.
    clock.current = { positionMs: 0, anchorMs: performance.now(), rate, playing: false };
    setPlaying(false);
    setElapsedMs(0);
    setSelectedId(null);
    setSelectedEventId(null);
    setExactSnapshotId(null);
    setPeriod(next);
  }

  const seekEvent = useCallback((target: ReplayEvent, play: boolean) => {
    if (!data) return;
    const plan = planEventSeek(target, data.frames, data.events, period, play);
    if (!plan) return;
    const next = changeClock(clock.current, performance.now(), plan.durationMs, {
      positionMs: plan.positionMs, playing: plan.playing,
    });
    clock.current = next;
    setPeriod(plan.period);
    setElapsedMs(next.positionMs);
    setPlaying(next.playing);
    setSelectedEventId(target.event_index);
    setExactSnapshotId(plan.playing ? null : target.event_index);
    setSelectedId(null);
    setGameMode(false);
    rink.current?.focus({ preventScroll: true });
    rink.current?.scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "center" });
  }, [data, period]);

  return (
    <FanQuestLayout profile={profile} pageId="match-center">
      <div className="fanquest-body replay-content" style={teamStyles}>
        <header className="replay-heading">
          <div>
            <h1 className="display quest-page-title">Back on the <span>ice.</span></h1>
            <p>2025 historical replay · Not live</p>
          </div>
        </header>
        <section className="match-center-stream-notice" aria-labelledby="livestream-heading">
          <span className="match-center-stream-icon" aria-hidden="true">▷</span>
          <div><h2 id="livestream-heading">Livestream · Spengler Cup 2026</h2><p>No livestream is connected to this prototype. You are watching recorded moments from the 2025 final.</p></div>
          <span className="replay-badge">Not available yet</span>
        </section>

        {error && (
          <div role="alert" className="replay-notice">
            <p>The match replay could not be fully loaded. Please try again.</p>
            <button type="button" onClick={() => setAttempt((value) => value + 1)}>Try again</button>
          </div>
        )}

        {!loading && !error && data?.match === null && <div role="status" className="replay-notice">
          <p>The recorded 2025 final is not available yet. Please check back later.</p>
          <button type="button" onClick={() => setAttempt((value) => value + 1)}>Check again</button>
        </div>}

        <div className="replay-layout">
          <section className="replay-scoreboard" aria-label="Match score at selected event">
            <div className="replay-score-team"><ReplayTeamMark name={homeName} /><h2 className="display">{homeName}</h2></div>
            <div className="replay-score">
              <strong>{event?.home_score ?? "—"}<span>:</span>{event?.away_score ?? "—"}</strong>
              <span className="tag replay-game-clock"><span>{event ? `Period ${event.period} · Game Clock ${eventClock(event.game_clock_s)}` : "Game Clock · —"}</span><InfoQuest topic="clocks" label="Explain Game Clock" /></span>
            </div>
            <div className="replay-score-team replay-away-team"><h2 className="display">{awayName}</h2><ReplayTeamMark name={awayName} /></div>
          </section>

          <section className="replay-viewer fan-glass" aria-label="Match replay player" aria-busy={loading}>
            <div className="replay-viewer-header">
              <h2 className="tag">{gameMode ? "Be a Pro · Game mode" : "On the ice"}</h2>
              <div className="replay-mode-switch" role="group" aria-label="Match Center mode">
                <button type="button" aria-pressed={!gameMode} onClick={() => setGameMode(false)}>Replay</button>
                <button type="button" aria-pressed={gameMode} disabled={loading || !data?.frames.length} title="Predict the passes before a goal" onClick={startGameMode}>Game mode</button>
              </div>
              {!gameMode && <span className="replay-snapshot-status">{loading ? `Loading match${loadedCount ? ` · ${loadedCount} events` : "…"}` : frame ? positions.length ? `${positions.length} recorded players` : "Player positions unavailable for this moment" : "No recorded snapshots"}</span>}
            </div>
            {gameMode ? <ReplayGameMode scenes={passScenes} players={players} homeName={homeName} awayName={awayName} teamFill={teamFill} teamTrim={teamTrim} /> : <>
            <div className={`replay-ice-wrap${frame?.event_index === selectedEventId ? " is-event-selected" : ""}`} ref={rink} tabIndex={-1} role="group" aria-label="Replay ice view">
              <ReplayRink positions={rinkPositions} players={players} selectedId={selectedId} onSelect={setSelectedId} puck={rinkPuck} shot={visibleTrace} />
              {calloutVisible && <span key={event?.event_index} className={`rink-callout is-${callout.tone}`} style={rinkPercent(calloutAnchor)} aria-hidden="true"><b>{callout.type}</b>{callout.text.slice(callout.type.length)}</span>}
              {goalVisible && <span className="replay-goal-badge">Goal</span>}
              {loading && <p className="replay-overlay" role="status">Loading the recorded match…</p>}
              {!loading && !error && !frame && <div className="replay-overlay" role="status"><strong>No replay snapshots yet.</strong><span>The rink is ready. Check back when this match is available.</span></div>}
            </div>
            <div className="replay-transport">
              <div className="replay-play-buttons">
                <button type="button" className="replay-play" aria-label={playing ? "Pause replay" : "Play replay"} disabled={loading || durationMs <= 0} onClick={togglePlayback}>
                  <span aria-hidden="true">{playing ? "Ⅱ" : "▶"}</span> {playing ? "Pause" : "Play"}
                </button>
                <button type="button" className="replay-restart" aria-label="Restart replay" title="Start over" disabled={loading || !frame} onClick={() => updateClock({ positionMs: 0 })}>↺</button>
              </div>
              <div className="replay-scrubber">
                <span className="tag replay-scrubber-label">{eventClock(elapsedMs / 1000)} / {eventClock(durationMs / 1000)} <InfoQuest topic="replayHighlights" label="Explain the replay highlight markers and their colours" /><span className="sr-only">· {scopeLabel} replay progress</span></span>
                <div className="replay-scrubber-track"><input type="range" aria-label="Replay progress" aria-describedby="replay-section-note" aria-valuetext={`${scopeLabel}: ${durationMs > 0 ? Math.round(elapsedMs / durationMs * 100) : 0}%`} min="0" max={durationMs / 1000} step="0.001" value={elapsedMs / 1000} disabled={loading || durationMs <= 0} onChange={(e) => updateClock({ positionMs: Number(e.target.value) * 1000 })} />
                  <div className="replay-highlight-markers" aria-label="Important replay moments">
                    {replayHighlights.map((highlight) => <button key={highlight.event_index} type="button" className={`replay-highlight-marker is-${highlight.event_type.toLowerCase()}`} style={{ left: `${durationMs > 0 ? Math.max(0, Math.min(100, (highlight.timestamp_ms - startTimestamp) / durationMs * 100)) : 0}%` }} aria-label={`${eventTitle(highlight.event_type)} · Period ${highlight.period} · ${eventClock(highlight.game_clock_s)}. Show explanation.`} title={`${eventTitle(highlight.event_type)} · ${eventClock(highlight.game_clock_s)}`} disabled={loading || durationMs <= 0} onClick={() => seekEvent(highlight, false)}><span className="sr-only">{eventTitle(highlight.event_type)}</span></button>)}
                  </div>
                </div>
              </div>
              <label className="replay-speed"><span>Speed</span>
                <select aria-label="Playback speed" value={rate} disabled={loading || durationMs <= 0} onChange={(e) => {
                  const value = Number(e.target.value);
                  if (RATES.includes(value)) updateClock({ rate: value });
                }}>{RATES.map((value) => <option key={value} value={value}>{value}×{value === 1 ? " · Real time" : ""}</option>)}</select>
              </label>
              <div className="replay-period-picker" role="group" aria-label="Replay section">
                <button type="button" aria-pressed={period == null} disabled={loading || !data?.frames.length} onClick={() => selectPeriod(null)}>Full Game</button>
                {periodOptions.map((value) => <button type="button" key={value} aria-label={`Period ${value}`} aria-pressed={period === value} disabled={loading || !availablePeriods.has(value)} title={!availablePeriods.has(value) ? "No recording available for this period" : `Watch period ${value}`} onClick={() => selectPeriod(value)}>{value === 1 ? "1st" : value === 2 ? "2nd" : value === 3 ? "3rd" : `Period ${value}`}</button>)}
              </div>
              <p className="replay-section-note sr-only" id="replay-section-note">{period == null ? "Full Game · Includes recorded stoppages and breaks between periods." : `Period ${period} · Includes recorded stoppages within this period. Pauses at its last recorded event.`}</p>
            </div>
            {selectedEvent && <div className="replay-event-focus" role="status">
              <span>Selected event: {eventTitle(selectedEvent.event_type)} · Period {selectedEvent.period} · Game clock {eventClock(selectedEvent.game_clock_s)}</span>
              <button type="button" onClick={() => setSelectedEventId(null)}>Clear highlight</button>
            </div>}
            <div className="replay-legend" aria-label="Rink legend">
              <span><i className="replay-puck-key" /> Puck / event position</span>
              <span><i className="replay-shot-key" /> Shot path</span>
              <span><i className="replay-goal-key" /> Goal</span>
            </div>
            <div className="replay-controls">
              <div className="replay-event-label" aria-live="polite">
                <span className="tag replay-snapshot-label">Event snapshot · {profile.level === "expert" ? "Expert details" : "Beginner explanation"} <InfoQuest topic="replaySnapshot" label="Explain the Event Snapshot" /></span>
                <strong>{snapshotEvent?.event_type.replace(/([a-z])([A-Z])/g, "$1 $2") ?? "—"}</strong>
                <span>{snapshotEntry ? explainReplayEvent(snapshotEntry, profile.level) : "Select a highlight in the timeline or a player on the ice to learn more."}</span>
                {frame && positions.length === 0 && <span>No player positions recorded for this event.</span>}
                {frame && !puck && <span>No puck position recorded for this event.</span>}
              </div>
              <p className="replay-timing-note">{elapsedMs >= durationMs && durationMs > 0 ? `${scopeLabel} complete. Press Play to start again.` : `${rate}× playback${rate === 1 ? " · Real time" : ""}. ${period == null ? "Recorded stoppages and breaks are included." : "Stoppages within this period are included; breaks between periods are excluded."}`}</p>
            </div>
            </>}
          </section>

          <div className="replay-sidebar">
            <ReplayPlayersPanel positions={positions} players={players} selectedId={selectedId} onSelect={setSelectedId} homeName={homeName} awayName={awayName} />
          </div>
          <div className="replay-timeline-panel fan-glass">
            <ReplayEventTimeline entries={entries} currentId={frame?.event_index ?? null} selectedId={selectedEventId} period={period} loading={loading} error={error} onSeek={seekEvent} />
          </div>
        </div>
        <div className="match-center-extras fan-glass">
          <details>
            <summary>Discover a key moment · 1st period</summary>
            <p><strong>11:12:</strong> Aiden Fink receives a slashing penalty.</p>
            <p><strong>11:15:</strong> Rasmus Asplund scores for HC Davos.</p>
            <p>From the 2025 final example in the project documents.</p>
          </details>
          <Link to="/players">View player cards →</Link>
        </div>
        <div className="replay-footnote">
          <p><strong>Recorded moments, real positions.</strong> Players and puck glide in a straight line from one recorded snapshot to the next. During longer stoppages they hold their position and only move in the last second before the next event. The puck marks recorded event locations; arrows connect recorded shot endpoints. Movement between snapshots is interpolated, not tracked.</p>
          {data?.match?.match_date && <span>Match date · {data.match.match_date}</span>}
        </div>
        <QuestFooter />
      </div>
    </FanQuestLayout>
  );
}
