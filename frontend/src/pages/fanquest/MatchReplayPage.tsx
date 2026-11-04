import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { Link } from "react-router";
import FanQuestLayout from "../../components/FanQuestLayout";
import ReplayRink from "../../components/ReplayRink";
import ReplayEventTimeline from "../../components/ReplayEventTimeline";
import InfoQuest from "../../components/InfoQuest";
import ReplayPlayersPanel from "../../components/ReplayPlayersPanel";
import { eventTitle, planEventSeek, timelineEntries } from "../../replay/timeline";
import {
  eventClock, loadMatch, loadPlayers, loadReplay,
  type ReplayEvent, type ReplayFrame, type ReplayMatch, type ReplayPlayer,
} from "../../replay/api";
import {
  changeClock, clockPosition, frameIndexAt, puckPosition, shotTrace,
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
    Promise.all([
      loadMatch(controller.signal), loadPlayers(controller.signal),
      loadReplay(controller.signal, (count) => { if (active) setLoadedCount(count); }),
    ]).then(([match, players, replay]) => {
      if (active) setData({ match, players, ...replay });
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
  const goalVisible = (event?.event_type === "Goal" || event?.shot_result === "Goal") &&
    (!playing || timestamp - (frame?.timestamp_ms ?? 0) <= 1500);
  const homeName = data?.match?.home_team_name ?? "Home team";
  const awayName = data?.match?.away_team_name ?? "Away team";
  const homeColors = replayTeamColors(homeName, "Home");
  const awayColors = replayTeamColors(awayName, "Away");
  const teamStyles = {
    "--replay-border": "var(--glass-border)",
    "--replay-home-fill": homeColors.fill,
    "--replay-home-trim": homeColors.trim,
    "--replay-away-fill": awayColors.fill,
    "--replay-away-trim": awayColors.trim,
  } as CSSProperties;

  useEffect(() => {
    if (!playing || durationMs <= 0) return;
    let animation = 0;
    let lastPaint = -Infinity;
    const tick = (now: number) => {
      if (!clock.current.playing) return;
      const position = clockPosition(clock.current, now, durationMs);
      if (position >= durationMs) {
        clock.current = changeClock(clock.current, now, durationMs, { positionMs: durationMs, playing: false });
        setElapsedMs(durationMs);
        setPlaying(false);
        return;
      }
      if (now - lastPaint >= 32) { setElapsedMs(position); lastPaint = now; }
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
    rink.current?.focus({ preventScroll: true });
    rink.current?.scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "center" });
  }, [data, period]);

  return (
    <FanQuestLayout profile={profile} pageId="match-center" pageTitle="Match Center">
      <div className="fanquest-body replay-content" style={teamStyles}>
        <header className="replay-heading">
          <div>
            <p className="tag replay-eyebrow">REPLAYS & LIVESTREAM</p>
            <h2 className="display fanquest-page-title"><span>Back</span>{" "}<span className="headline-outline">on</span>{" "}<span className="headline-accent">the ice.</span></h2>
            <p>2025 final · HC Davos vs. U.S. Collegiate Selects</p>
          </div>
          <span className="replay-badge">Historical replay · Not live</span>
        </header>

        <section className="replay-scoreboard fan-glass" aria-label="Match score at selected event">
          <div><span className="tag"><i className="replay-dot home" /> Home</span><h2>{homeName}</h2></div>
          <div className="replay-score">
            <strong>{event?.home_score ?? "—"}<span>:</span>{event?.away_score ?? "—"}</strong>
            <span className="tag replay-game-clock"><span>{event ? `Period ${event.period} · Game Clock ${eventClock(event.game_clock_s)}` : "Game Clock · —"}</span><InfoQuest topic="clocks" label="Explain Game Clock" /></span>
          </div>
          <div className="replay-away-team"><span className="tag">Away <i className="replay-dot away" /></span><h2>{awayName}</h2></div>
        </section>

        {error && (
          <div role="alert" className="replay-notice">
            <p>The match replay could not be fully loaded. Please try again.</p>
            <button type="button" onClick={() => setAttempt((value) => value + 1)}>Try again</button>
          </div>
        )}

        <div className="replay-layout">
          <section className="replay-viewer fan-glass" aria-label="Match replay player" aria-busy={loading}>
            <div className="replay-viewer-header">
              <h2 className="tag">On the ice</h2>
              <span className="replay-snapshot-status">{loading ? `Loading match${loadedCount ? ` · ${loadedCount} events` : "…"}` : frame ? positions.length ? `${positions.length} recorded players` : "Player positions unavailable for this moment" : "No recorded snapshots"}</span>
              <div className="replay-period-picker" role="group" aria-label="Replay section">
                <button type="button" aria-pressed={period == null} disabled={loading || !data?.frames.length} onClick={() => selectPeriod(null)}>Full Game</button>
                {periodOptions.map((value) => <button type="button" key={value} aria-label={`Period ${value}`} aria-pressed={period === value} disabled={loading || !availablePeriods.has(value)} title={!availablePeriods.has(value) ? "No recording available for this period" : `Watch period ${value}`} onClick={() => selectPeriod(value)}>{value === 1 ? "1st" : value === 2 ? "2nd" : value === 3 ? "3rd" : `Period ${value}`}</button>)}
              </div>
            </div>
            <div className={`replay-ice-wrap${frame?.event_index === selectedEventId ? " is-event-selected" : ""}`} ref={rink} tabIndex={-1} role="group" aria-label="Replay ice view">
              <ReplayRink positions={positions} players={players} selectedId={selectedId} onSelect={setSelectedId} puck={puck} shot={visibleTrace} />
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
              <label className="replay-scrubber">
                <span className="tag">{scopeLabel} · Replay progress</span>
                <input type="range" aria-label="Replay progress" aria-describedby="replay-section-note" aria-valuetext={`${scopeLabel}: ${durationMs > 0 ? Math.round(elapsedMs / durationMs * 100) : 0}%`} min="0" max={durationMs / 1000} step="0.001" value={elapsedMs / 1000} disabled={loading || durationMs <= 0} onChange={(e) => updateClock({ positionMs: Number(e.target.value) * 1000 })} />
              </label>
              <label className="replay-speed"><span>Speed</span>
                <select aria-label="Playback speed" value={rate} disabled={loading || durationMs <= 0} onChange={(e) => {
                  const value = Number(e.target.value);
                  if (RATES.includes(value)) updateClock({ rate: value });
                }}>{RATES.map((value) => <option key={value} value={value}>{value}×{value === 1 ? " · Real time" : ""}</option>)}</select>
              </label>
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
                <span className="tag">{frame ? `Event ${index + 1} / ${frames.length}` : "Event snapshot"}</span>
                <strong>{event?.event_type.replace(/([a-z])([A-Z])/g, "$1 $2") ?? "—"}</strong>
                <span>{event?.primary_player || "Select a player on the ice to learn more."}{event?.event_type === "Shot" && event.shot_result ? ` · ${event.shot_result}` : ""}</span>
                {frame && positions.length === 0 && <span>No player positions recorded for this event.</span>}
                {frame && !puck && <span>No puck position recorded for this event.</span>}
              </div>
              <p className="replay-timing-note">{elapsedMs >= durationMs && durationMs > 0 ? `${scopeLabel} complete. Press Play to start again.` : `${rate}× playback${rate === 1 ? " · Real time" : ""}. ${period == null ? "Recorded stoppages and breaks are included." : "Stoppages within this period are included; breaks between periods are excluded."}`}</p>
            </div>
          </section>

          <div className="replay-sidebar">
            <ReplayPlayersPanel positions={positions} players={players} selectedId={selectedId} onSelect={setSelectedId} homeName={homeName} awayName={awayName} />
            <section className="match-center-live fan-glass" aria-labelledby="livestream-heading">
              <div className="match-center-live-icon" aria-hidden="true">
                <svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="5" width="18" height="14" rx="2" /><path d="m8 2 4 3 4-3M8 22h8" /></svg>
              </div>
              <div>
                <p className="tag replay-eyebrow">LOOKING AHEAD</p>
                <h3 id="livestream-heading">Livestream</h3>
                <p>No stream is available in this prototype. Future official broadcasts will appear here.</p>
              </div>
              <span className="replay-badge">Not available yet</span>
            </section>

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
        <footer className="replay-footnote">
          <p><strong>Recorded moments, real positions.</strong> Players stay at their last recorded snapshot until the next event. The puck marks a recorded event location; arrows connect recorded shot endpoints. There is no continuous puck tracking or added movement between snapshots.</p>
          {data?.match?.match_date && <span>Match date · {data.match.match_date}</span>}
        </footer>
      </div>
    </FanQuestLayout>
  );
}
