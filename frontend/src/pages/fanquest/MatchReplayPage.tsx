import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { Link } from "react-router";
import TopBar from "../../components/TopBar";
import ReplayRink from "../../components/ReplayRink";
import {
  eventClock, loadMatch, loadPage, loadPlayers,
  type ReplayCursor, type ReplayEvent, type ReplayFrame, type ReplayMatch, type ReplayPlayer,
} from "../../replay/api";
import "./MatchReplayPage.css";
import { replayTeamColors } from "../../replay/teamColors";
import { fanThemeStyle, getFanTheme, readFanProfile } from "../../lib/fanProfile";

type ReplayData = {
  match: ReplayMatch | null;
  players: ReplayPlayer[];
  frames: ReplayFrame[];
  events: ReplayEvent[];
  cursor: ReplayCursor | null;
};

export default function MatchReplayPage() {
  const [profile] = useState(readFanProfile);
  const [data, setData] = useState<ReplayData | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [index, setIndex] = useState(0);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const moreRequest = useRef<AbortController | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError(false);
    setData(null);
    setIndex(0);
    setSelectedId(null);
    Promise.all([
      loadMatch(controller.signal), loadPlayers(controller.signal), loadPage(null, controller.signal),
    ]).then(([match, players, page]) => {
      if (!controller.signal.aborted) setData({ match, players, ...page });
    }).catch(() => {
      if (!controller.signal.aborted) setError(true);
    }).finally(() => {
      if (!controller.signal.aborted) setLoading(false);
    });
    return () => {
      controller.abort();
      moreRequest.current?.abort();
    };
  }, [attempt]);

  const players = useMemo(() => new Map(data?.players.map((player) => [player.player_id, player]) ?? []), [data?.players]);
  const events = useMemo(() => new Map(data?.events.map((event) => [event.event_index, event]) ?? []), [data?.events]);
  const frame = data?.frames[index];
  const event = frame ? events.get(frame.event_index) : undefined;
  const positions = frame?.players.filter((position) =>
    (position.team === "Home" || position.team === "Away") && Number.isFinite(position.x) && Number.isFinite(position.y),
  ) ?? [];
  const selectedPosition = positions.find((position) => position.id === selectedId);
  const selectedPlayer = selectedPosition ? players.get(selectedPosition.id) : undefined;
  const homeName = data?.match?.home_team_name ?? "Home team";
  const awayName = data?.match?.away_team_name ?? "Away team";
  const homeColors = replayTeamColors(homeName, "Home");
  const awayColors = replayTeamColors(awayName, "Away");
  const teamStyles = {
    ...fanThemeStyle(getFanTheme(profile.team)),
    "--replay-border": profile.team ? getFanTheme(profile.team).surfaceRaised : "#34363b",
    "--replay-home-fill": homeColors.fill,
    "--replay-home-trim": homeColors.trim,
    "--replay-away-fill": awayColors.fill,
    "--replay-away-trim": awayColors.trim,
  } as CSSProperties;
  const hasNext = !!data && (index < data.frames.length - 1 || data.cursor !== null);

  async function nextFrame() {
    if (!data || loadingMore) return;
    if (index < data.frames.length - 1) {
      setIndex(index + 1);
      return;
    }
    if (!data.cursor || moreRequest.current) return;
    const controller = new AbortController();
    moreRequest.current = controller;
    setLoadingMore(true);
    setError(false);
    try {
      const page = await loadPage(data.cursor, controller.signal);
      if (controller.signal.aborted) return;
      setData((current) => current && ({
        ...current,
        frames: [...current.frames, ...page.frames],
        events: [...current.events, ...page.events],
        cursor: page.cursor,
      }));
      if (page.frames.length > 0) setIndex(index + 1);
    } catch {
      if (!controller.signal.aborted) setError(true);
    } finally {
      if (!controller.signal.aborted) setLoadingMore(false);
      moreRequest.current = null;
    }
  }

  return (
    <main className="replay-page" style={teamStyles}>
      <TopBar />
      <div className="replay-content">
        <nav aria-label="Breadcrumb" className="replay-breadcrumb">
          <Link to="/my-team">← My Team</Link><span>/</span><span>Match replay</span>
        </nav>
        <header className="replay-heading">
          <div>
            <p className="tag replay-eyebrow">A different view of the game</p>
            <h1 className="display">Back on the ice<span>.</span></h1>
            <p>See where the players were. Explore the match, one recorded event at a time.</p>
          </div>
          <span className="replay-badge">Historical replay · Not live</span>
        </header>

        <section className="replay-scoreboard" aria-label="Match score at selected event">
          <div><span className="tag"><i className="replay-dot home" /> Home</span><h2>{homeName}</h2></div>
          <div className="replay-score"><strong>{event?.home_score ?? "—"}<span>:</span>{event?.away_score ?? "—"}</strong><span className="tag">{event ? `Period ${event.period} · ${eventClock(event.game_clock_s)}` : "Recorded match"}</span></div>
          <div className="replay-away-team"><span className="tag">Away <i className="replay-dot away" /></span><h2>{awayName}</h2></div>
        </section>

        {error && (
          <div role="alert" className="replay-notice">
            <p>{data ? "The next snapshots could not be loaded. Try Next event again." : "The match replay is currently unavailable. Please try again."}</p>
            {!data && <button type="button" onClick={() => setAttempt((value) => value + 1)}>Try again</button>}
          </div>
        )}

        <div className="replay-layout">
          <section className="replay-viewer" aria-label="Recorded match snapshots" aria-busy={loading || loadingMore}>
            <div className="replay-viewer-header">
              <h2 className="tag">On the ice</h2>
              <span>{loading ? "Loading replay…" : frame ? `${positions.length} recorded players` : "No snapshot selected"}</span>
            </div>
            <div className="replay-ice-wrap">
              <ReplayRink positions={positions} players={players} selectedId={selectedId} onSelect={setSelectedId} />
              {loading && <p className="replay-overlay" role="status">Getting the ice ready…</p>}
              {!loading && !error && !frame && <div className="replay-overlay" role="status"><strong>No replay snapshots yet.</strong><span>The rink is ready. Check back when this match is available.</span></div>}
              {!loading && frame && positions.length === 0 && <p className="replay-overlay" role="status">No player positions recorded for this event. Try the next event.</p>}
            </div>
            <div className="replay-controls">
              <div className="replay-event-label" aria-live="polite">
                <span className="tag">{frame ? `Snapshot ${index + 1}` : "Event snapshot"}</span>
                <strong>{event?.event_type.replace(/([a-z])([A-Z])/g, "$1 $2") ?? "—"}</strong>
                <span>{event?.primary_player || "Select a player on the ice to learn more."}</span>
              </div>
              <div className="replay-step-buttons">
                <button type="button" disabled={index === 0 || loadingMore} onClick={() => setIndex((value) => value - 1)} aria-label="Previous event">← <span>Previous</span></button>
                <button type="button" className="replay-next" disabled={!hasNext || loadingMore} onClick={nextFrame}>{loadingMore ? "Loading…" : "Next event"} →</button>
              </div>
              <label className="replay-scrubber">
                <span className="tag">Browse loaded snapshots</span>
                <input type="range" aria-label="Selected replay snapshot" min="0" max={Math.max(0, (data?.frames.length ?? 1) - 1)} value={index} disabled={!frame || loadingMore} onChange={(e) => setIndex(Number(e.target.value))} />
                <span>{frame ? `${index + 1} / ${data?.frames.length}${data?.cursor ? "+" : ""}` : "0 / 0"}</span>
              </label>
            </div>
          </section>

          <aside className="replay-roster" aria-label="Players in selected snapshot">
            <p className="tag replay-eyebrow">The lineup</p>
            <h2 className="display">Meet the circles.</h2>
            <p className="replay-roster-intro">Select a circle or a player below. Numbers are shown only when a jersey number is known.</p>
            {(["Home", "Away"] as const).map((team) => (
              <section key={team} className="replay-team-list">
                <h3><i className={`replay-dot ${team.toLowerCase()}`} />{team === "Home" ? homeName : awayName}</h3>
                <ul>{positions.filter((position) => position.team === team).map((position) => {
                  const player = players.get(position.id);
                  return <li key={position.id}><button type="button" aria-pressed={selectedId === position.id} onClick={() => setSelectedId(position.id)}><span className={`replay-jersey ${team.toLowerCase()}`}>{player?.jersey_number ?? "•"}</span><span>{player?.full_name || `${team} player`}</span><span aria-hidden="true">↗</span></button></li>;
                })}</ul>
                {!positions.some((position) => position.team === team) && <p className="replay-no-players">No positions in this snapshot.</p>}
              </section>
            ))}
            <div className="replay-selection" aria-live="polite">
              <span className="tag">Selected player</span>
              <strong>{selectedPosition ? selectedPlayer?.full_name || `${selectedPosition.team} player` : "Your view, your pick."}</strong>
              <p>{selectedPosition ? `${selectedPosition.team === "Home" ? homeName : awayName}${selectedPlayer?.jersey_number != null ? ` · #${selectedPlayer.jersey_number}` : " · Jersey number unavailable"}` : "Choose a player to highlight their position."}</p>
            </div>
          </aside>
        </div>
        <footer className="replay-footnote">
          <p><strong>Recorded moments, real positions.</strong> These are event snapshots, with no movement added between them. Missing positions stay empty.</p>
          {data?.match?.match_date && <span>Match date · {data.match.match_date}</span>}
        </footer>
      </div>
    </main>
  );
}
