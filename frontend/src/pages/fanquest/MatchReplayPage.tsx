import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent } from "react";
import FanQuestLayout from "../../components/FanQuestLayout";
import QuestFooter from "../../components/QuestFooter";
import ReplayTeamMark from "../../components/ReplayTeamMark";
import ReplayRink from "../../components/ReplayRink";
import ReplayEventTimeline from "../../components/ReplayEventTimeline";
import InfoQuest from "../../components/InfoQuest";
import ReplayPlayersPanel from "../../components/ReplayPlayersPanel";
import ReplayGameMode from "../../components/ReplayGameMode";
import MatchTabs from "../../components/MatchTabs";
import MatchSchedule from "../../components/MatchSchedule";
import { buildPassScenes } from "../../replay/gameMode";
import { eventCallout, shortName } from "../../replay/callout";
import { eventTitle, explainReplayEvent, planEventSeek, timelineEntries } from "../../replay/timeline";
import {
  eventClock, loadReplayData,
  type ReplayEvent, type ReplayFrame, type ReplayMatch, type ReplayPlayer, type TeamSide,
} from "../../replay/api";
import { displaySides } from "../../replay/displayOrder";
import {
  blendFactor, blendPoint, blendPositions, changeClock, clockPosition, frameIndexAt, puckPosition, shotTrace,
  type PlaybackClock, type RinkPoint,
} from "../../replay/playback";
import { replayTeamColors } from "../../replay/teamColors";
import { readFanProfile } from "../../lib/fanProfile";
import { teamCodeFor, teamDisplayName } from "../../lib/matchTeams";
import "./MatchReplayPage.css";

type ReplayData = {
  match: ReplayMatch | null;
  players: ReplayPlayer[];
  frames: ReplayFrame[];
  events: ReplayEvent[];
};

const RATES = [0.25, 0.5, 1, 2, 4, 8, 16];
const newClock = (): PlaybackClock => ({ positionMs: 0, anchorMs: 0, rate: 1, playing: false });
const SIDE_TABS = [
  { id: "events", label: "Events" },
  { id: "schedule", label: "Schedule" },
  { id: "players", label: "Players" },
] as const;
type SideTab = (typeof SIDE_TABS)[number]["id"];
/** The puck trail joins the recorded puck positions of the last few seconds. */
const TRAIL_MS = 8000;
const TRAIL_FRAMES = 5;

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
  const [sideTab, setSideTab] = useState<SideTab>("events");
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
  const scopeLabel = period == null ? "Full game" : `Period ${period}`;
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
  // Dashed puck trail: recorded puck positions of the last few snapshots, ending at the gliding puck.
  const recentPucks = useMemo(() => {
    const points: RinkPoint[] = [];
    if (!frame) return points;
    for (let i = Math.max(0, index - TRAIL_FRAMES); i < index; i++) {
      const item = frames[i];
      if (frame.timestamp_ms - item.timestamp_ms > TRAIL_MS) continue;
      const point = puckPosition(item, events.get(item.event_index));
      if (point) points.push(point);
    }
    return points;
  }, [frames, index, frame, events]);
  const trail = useMemo(() => rinkPuck ? [...recentPucks, ...(puck ? [puck] : []), rinkPuck] : recentPucks, [recentPucks, puck, rinkPuck]);
  // Name of the player and the play, next to that player while the event is fresh.
  const callout = useMemo(() => eventCallout(event, players), [event, players]);
  const calloutAnchor = callout?.playerId ? rinkPositions.find((position) => position.id === callout.playerId) ?? rinkPuck : rinkPuck;
  const calloutVisible = callout && calloutAnchor && (!playing || timestamp - (frame?.timestamp_ms ?? 0) <= 2500);
  const rinkCallout = useMemo(() => calloutVisible && callout && calloutAnchor ? {
    id: event?.event_index ?? 0, anchor: calloutAnchor, className: `rink-callout is-${callout.tone}`,
    content: <><b>{callout.type}</b>{callout.text.slice(callout.type.length)}</>,
  } : null, [calloutVisible, callout, calloutAnchor, event?.event_index]);
  const passScenes = useMemo(() => gameMode && data ? buildPassScenes(data.frames, data.events) : [], [gameMode, data]);
  const goalVisible = (event?.event_type === "Goal" || event?.shot_result === "Goal") &&
    (!playing || timestamp - (frame?.timestamp_ms ?? 0) <= 1500);
  const homeName = data?.match?.home_team_name ?? "Home team";
  const awayName = data?.match?.away_team_name ?? "Away team";
  // HC Davos is shown as the home team: first, on the left, its score first.
  const [firstSide, secondSide] = displaySides(awayName);
  const nameOf = (side: TeamSide) => side === "Home" ? homeName : awayName;
  const scoreOf = (item: { home_score: number; away_score: number }, side: TeamSide) => side === "Home" ? item.home_score : item.away_score;
  const homeColors = replayTeamColors(homeName, "Home");
  const awayColors = replayTeamColors(awayName, "Away");
  const teamFill = useMemo(() => ({ Home: homeColors.fill, Away: awayColors.fill }), [homeColors.fill, awayColors.fill]);
  const teamTrim = useMemo(() => ({ Home: homeColors.trim, Away: awayColors.trim }), [homeColors.trim, awayColors.trim]);
  const teamStyles = {
    "--replay-border": "var(--color-line)",
    "--replay-home-fill": homeColors.fill,
    "--replay-home-trim": homeColors.trim,
    "--replay-away-fill": awayColors.fill,
    "--replay-away-trim": awayColors.trim,
  } as CSSProperties;
  // The replay has run to its end: the camera tilts and orbits the rink.
  const ended = !loading && durationMs > 0 && elapsedMs >= durationMs && !playing;
  const fullTime = ended && period == null;
  const finalScore = fullTime && event ? { home: event.home_score, away: event.away_score } : null;
  const finalHome = finalScore?.home;
  const finalAway = finalScore?.away;
  const winningGoal = useMemo(() => {
    if (finalHome == null || finalAway == null || finalHome === finalAway) return null;
    const winner = finalHome > finalAway ? "Home" : "Away";
    return [...entries].reverse().find(({ event: item }) => item.event_type === "Goal" && item.primary_team === winner) ?? null;
  }, [entries, finalHome, finalAway]);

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

  function onSideTabKey(keyEvent: KeyboardEvent<HTMLButtonElement>) {
    const current = SIDE_TABS.findIndex((tab) => tab.id === sideTab);
    const step = keyEvent.key === "ArrowRight" ? 1 : keyEvent.key === "ArrowLeft" ? -1 : 0;
    if (!step) return;
    keyEvent.preventDefault();
    const next = SIDE_TABS[(current + step + SIDE_TABS.length) % SIDE_TABS.length];
    setSideTab(next.id);
    document.getElementById(`mc-tab-${next.id}`)?.focus();
  }

  const finalLine = finalScore ? `${scoreOf({ home_score: finalScore.home, away_score: finalScore.away }, firstSide)}:${scoreOf({ home_score: finalScore.home, away_score: finalScore.away }, secondSide)}` : "";
  const pct = (ms: number) => durationMs > 0 ? Math.max(0, Math.min(100, ms / durationMs * 100)) : 0;
  const nowTitle = fullTime && finalScore
    ? finalScore.home === finalScore.away ? `Final · ${finalLine}`
      : `Final · ${teamDisplayName(finalScore.home > finalScore.away ? homeName : awayName).replace(/^HC /, "")} win ${finalLine}`
    : snapshotEvent ? [eventTitle(snapshotEvent.event_type), shortName(snapshotEntry?.participants[0])].filter(Boolean).join(" · ") : "No event yet";
  const nowMeta = fullTime
    ? winningGoal ? `Winning goal: ${winningGoal.participants[0] ?? winningGoal.team ?? "unknown player"}. Press replay to watch again.` : "Press replay to watch again."
    : snapshotEntry ? explainReplayEvent(snapshotEntry, profile.level) : "Press play, or pick an event to jump there.";
  const nowTone = fullTime ? "is-goal" : snapshotEvent?.event_type === "Goal" ? "is-goal" : snapshotEvent?.event_type === "Penalty" ? "is-penalty" : "";

  return (
    <FanQuestLayout profile={profile} pageId="match-center">
      <div className="fanquest-body replay-content mc-page" style={teamStyles}>
        {/* Heading kept from the previous Match Center; the rest follows the Paper redesign. */}
        <header className="replay-heading">
          <div>
            <h1 className="display quest-page-title">Back on the <span>ice.</span></h1>
            <p>2025 historical replay · Not live</p>
          </div>
        </header>
        <MatchTabs current="/match-center" phoneOnly />

        {error && (
          <div role="alert" className="replay-notice">
            <p>The match replay could not be fully loaded.</p>
            <button type="button" className="rd-btn is-ghost" onClick={() => setAttempt((value) => value + 1)}>Try again</button>
          </div>
        )}

        {!loading && !error && data?.match === null && <div role="status" className="replay-notice">
          <p>The recorded 2025 final is not available yet.</p>
          <button type="button" className="rd-btn is-ghost" onClick={() => setAttempt((value) => value + 1)}>Check again</button>
        </div>}

        <div className="rd-two-col mc-layout">
          <div className="mc-main">
            <section className="replay-scoreboard" aria-label="Match score at selected event">
              <div className="replay-score-team"><ReplayTeamMark name={nameOf(firstSide)} /><h2><span className="mc-team-full">{teamDisplayName(nameOf(firstSide))}</span><span className="mc-team-code" aria-hidden="true">{teamCodeFor(nameOf(firstSide))}</span></h2></div>
              <div className="replay-score">
                <strong>{event ? scoreOf(event, firstSide) : "–"}<span aria-hidden="true">:</span><span className="sr-only"> to </span>{event ? scoreOf(event, secondSide) : "–"}</strong>
                <p className="replay-game-clock">
                  <span className="mc-badge">{fullTime ? "Full time" : "Replay"}</span>
                  <span className="mc-status-part">2025 final</span>
                  {event && !fullTime && <span className="mc-status-part mc-status-clock">P{event.period} {eventClock(event.game_clock_s)}</span>}
                  <span className="sr-only">. Recorded match, not live. No livestream is connected yet.</span>
                  <InfoQuest topic="clocks" label="Explain Game Clock" />
                </p>
              </div>
              <div className="replay-score-team replay-away-team"><h2><span className="mc-team-full">{teamDisplayName(nameOf(secondSide))}</span><span className="mc-team-code" aria-hidden="true">{teamCodeFor(nameOf(secondSide))}</span></h2><ReplayTeamMark name={nameOf(secondSide)} /></div>
            </section>

            <section className="replay-viewer" aria-label="Match replay player" aria-busy={loading}>
              <div className="replay-viewer-header">
                <span className="replay-snapshot-status">{gameMode ? "Be a pro: predict the passes" : loading ? `Loading match${loadedCount ? ` · ${loadedCount} events` : "…"}` : frame ? positions.length ? `${positions.length} players on the ice` : "No player positions at this moment" : "No recorded snapshots"}</span>
                <div className="replay-mode-switch" role="group" aria-label="Match Center mode">
                  <button type="button" aria-pressed={!gameMode} onClick={() => setGameMode(false)}>Replay</button>
                  <button type="button" aria-pressed={gameMode} disabled={loading || !data?.frames.length} title="Predict the passes before a goal" onClick={startGameMode}>Game mode</button>
                </div>
              </div>
              {gameMode ? <ReplayGameMode scenes={passScenes} players={players} homeName={homeName} awayName={awayName} teamFill={teamFill} teamTrim={teamTrim} /> : <>
              <div className={`replay-ice-wrap${frame?.event_index === selectedEventId ? " is-event-selected" : ""}`} ref={rink} tabIndex={-1} role="group" aria-label="Replay ice view">
                <ReplayRink positions={rinkPositions} players={players} selectedId={selectedId} onSelect={setSelectedId} homeName={homeName} awayName={awayName}
                  camera={ended ? "orbit" : "top"} puck={rinkPuck} shot={visibleTrace} trail={trail} callout={rinkCallout}>
                  {goalVisible && !ended && <span className="replay-goal-badge">Goal</span>}
                  {loading && <p className="replay-overlay" role="status">Loading the recorded match…</p>}
                  {!loading && !error && !frame && <div className="replay-overlay" role="status"><strong>No replay snapshots yet.</strong><span>Check back when this match is available.</span></div>}
                </ReplayRink>
              </div>
              <div className="replay-transport">
                <button type="button" className="replay-play" aria-label={playing ? "Pause replay" : ended ? "Replay from the start" : "Play replay"} disabled={loading || durationMs <= 0} onClick={togglePlayback}>
                  {playing
                    ? <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M7 5h3.5v14H7zM13.5 5H17v14h-3.5z" /></svg>
                    : ended
                      ? <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 12a8 8 0 1 0 2.6-5.9M4 4v4h4" /></svg>
                      : <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M7 4.5v15l12.5-7.5z" /></svg>}
                </button>
                <div className="replay-scrubber">
                  <div className="replay-scrubber-track" style={{ "--progress": `${pct(elapsedMs)}%` } as CSSProperties}>
                    <input type="range" aria-label="Replay progress" aria-describedby="replay-section-note" aria-valuetext={`${scopeLabel}: ${Math.round(pct(elapsedMs))}%`} min="0" max={durationMs / 1000} step="0.001" value={elapsedMs / 1000} disabled={loading || durationMs <= 0} onChange={(e) => updateClock({ positionMs: Number(e.target.value) * 1000 })} />
                    <div className="replay-highlight-markers" aria-label="Important replay moments">
                      {replayHighlights.map((highlight) => <button key={highlight.event_index} type="button" className={`replay-highlight-marker is-${highlight.event_type.toLowerCase()}${highlight.primary_team === "Away" ? " is-away" : ""}`} style={{ left: `${pct(highlight.timestamp_ms - startTimestamp)}%` }} aria-label={`${eventTitle(highlight.event_type)} · Period ${highlight.period} · ${eventClock(highlight.game_clock_s)}. Show explanation.`} title={`${eventTitle(highlight.event_type)} · ${eventClock(highlight.game_clock_s)}`} disabled={loading || durationMs <= 0} onClick={() => seekEvent(highlight, false)}><span className="sr-only">{eventTitle(highlight.event_type)}</span></button>)}
                    </div>
                  </div>
                  <div className="replay-scrubber-foot">
                    <div className="replay-period-picker" role="group" aria-label="Replay section">
                      <button type="button" aria-pressed={period == null} disabled={loading || !data?.frames.length} onClick={() => selectPeriod(null)}>All</button>
                      {periodOptions.map((value) => <button type="button" key={value} aria-label={`Period ${value}`} aria-pressed={period === value} disabled={loading || !availablePeriods.has(value)} title={!availablePeriods.has(value) ? "No recording available for this period" : `Watch period ${value}`} onClick={() => selectPeriod(value)}>P{value}</button>)}
                    </div>
                    <span className="replay-scrubber-label">{eventClock(elapsedMs / 1000)} / {eventClock(durationMs / 1000)}<span className="sr-only"> · {scopeLabel} replay progress</span><InfoQuest topic="replayHighlights" label="Explain the replay highlight markers and their colours" /></span>
                  </div>
                </div>
                <div className="replay-transport-end">
                  <button type="button" className="replay-restart" aria-label="Restart replay" title="Start over" disabled={loading || !frame || elapsedMs === 0} onClick={() => updateClock({ positionMs: 0 })}>
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 5v14M19 5 9 12l10 7z" /></svg>
                  </button>
                  <label className="replay-speed"><span className="sr-only">Playback speed</span>
                    <select aria-label="Playback speed" value={rate} disabled={loading || durationMs <= 0} onChange={(e) => {
                      const value = Number(e.target.value);
                      if (RATES.includes(value)) updateClock({ rate: value });
                    }}>{RATES.map((value) => <option key={value} value={value}>{value}×</option>)}</select>
                  </label>
                </div>
                <p className="replay-section-note sr-only" id="replay-section-note">{period == null ? "Full game · Includes recorded stoppages and breaks between periods." : `Period ${period} · Includes recorded stoppages within this period. Pauses at its last recorded event.`}</p>
              </div>
              {selectedEvent && <div className="replay-event-focus" role="status">
                <span>Selected: {eventTitle(selectedEvent.event_type)} · P{selectedEvent.period} {eventClock(selectedEvent.game_clock_s)}</span>
                <button type="button" onClick={() => setSelectedEventId(null)}>Clear</button>
              </div>}
              <div className="mc-now" aria-live="polite">
                <i className={`mc-dot ${nowTone}`} aria-hidden="true" />
                <div className="mc-now-main">
                  <strong>{nowTitle}<InfoQuest topic="replaySnapshot" label="Explain the Event Snapshot" /></strong>
                  <span>{nowMeta}</span>
                  {!fullTime && frame && positions.length === 0 && <span>No player positions recorded for this event.</span>}
                  {!fullTime && frame && !puck && <span>No puck position recorded for this event.</span>}
                </div>
                <span className="mc-now-clock">{snapshotEvent ? eventClock(snapshotEvent.game_clock_s) : ""}</span>
              </div>
              </>}
            </section>
            <p className="replay-footnote">
              Recorded positions from the 2025 final, not live. Movement between snapshots is interpolated.
              {rate !== 1 ? ` ${rate}× playback.` : ""} {period == null ? "Stoppages and breaks are included." : "Stoppages in this period are included."}
              {data?.match?.match_date && <> Match date {data.match.match_date}.</>}
              {!gameMode && ended ? " Drag the rink to turn it." : ""}
            </p>
          </div>

          <aside className="mc-side" aria-label="Match details">
            <div className="rd-tabs mc-side-tabs" role="tablist" aria-label="Match details">
              {SIDE_TABS.map((tab) => <button key={tab.id} id={`mc-tab-${tab.id}`} type="button" role="tab" aria-selected={sideTab === tab.id} aria-controls={`mc-panel-${tab.id}`} tabIndex={sideTab === tab.id ? 0 : -1} onClick={() => setSideTab(tab.id)} onKeyDown={onSideTabKey}>{tab.label}</button>)}
            </div>
            <div id="mc-panel-events" role="tabpanel" aria-labelledby="mc-tab-events" className={`mc-panel is-events${sideTab === "events" ? " is-active" : ""}`}>
              <ReplayEventTimeline entries={entries} currentId={frame?.event_index ?? null} selectedId={selectedEventId} period={period} loading={loading} error={error} onSeek={seekEvent} />
            </div>
            <div id="mc-panel-schedule" role="tabpanel" aria-labelledby="mc-tab-schedule" className={`mc-panel is-schedule${sideTab === "schedule" ? " is-active" : ""}`}>
              {sideTab === "schedule" && <MatchSchedule ownTeam={profile.team} showGroups={false} />}
            </div>
            <div id="mc-panel-players" role="tabpanel" aria-labelledby="mc-tab-players" className={`mc-panel is-players${sideTab === "players" ? " is-active" : ""}`}>
              <ReplayPlayersPanel positions={positions} players={players} selectedId={selectedId} onSelect={setSelectedId} homeName={homeName} awayName={awayName} />
            </div>
          </aside>
        </div>
        <QuestFooter />
      </div>
    </FanQuestLayout>
  );
}
