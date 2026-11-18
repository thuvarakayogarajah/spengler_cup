import { memo, useDeferredValue, useId, useMemo, useState } from "react";
import { eventClock, type ReplayEvent } from "../replay/api";
import {
  compactTimeline, eventTitle, filterTimeline, isTimelineHighlight, TIMELINE_PAGE_SIZE,
  type TimelineEntry, type TimelineFilters,
} from "../replay/timeline";
import "./ReplayEventTimeline.css";

type Props = {
  entries: TimelineEntry[];
  currentId: number | null;
  selectedId: number | null;
  period: number | null;
  loading: boolean;
  error: boolean;
  onSeek: (event: ReplayEvent, play: boolean) => void;
};
const initialFilters = (): TimelineFilters => ({ period: null, types: [], query: "" });

function EventIcon({ type }: { type: string }) {
  const paths: Record<string, string> = {
    Goal: "M8 3h8v6a4 4 0 0 1-8 0V3Zm0 2H4v2a4 4 0 0 0 4 4m8-6h4v2a4 4 0 0 1-4 4m-4 2v5m-4 3v-3h8v3H8Z",
    Shot: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18Zm0 4a5 5 0 1 0 0 10 5 5 0 0 0 0-10Zm0 4a1 1 0 1 0 0 2 1 1 0 0 0 0-2Z",
    Penalty: "m12 3 8 4v5c0 5-8 9-8 9s-8-4-8-9V7l8-4Zm0 5v5m0 3v1",
    Pass: "M5 19 19 5M9 5h10v10",
    PuckControl: "M5 8c0-4 14-4 14 0s-14 4-14 0Zm0 0v8c0 4 14 4 14 0V8",
    Faceoff: "M12 3v18M3 12h18M7 7l10 10m0-10L7 17",
  };
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={paths[type] ?? "M12 3v18M3 12h18"} /></svg>;
}

function EventRows({ entries, currentId, selectedId, onSeek }: Pick<Props, "entries" | "currentId" | "selectedId" | "onSeek">) {
  return <ol className="event-timeline-list">
    {entries.map(({ event, team, participants, description }) => {
      const current = event.event_index === currentId;
      const selected = event.event_index === selectedId;
      const title = eventTitle(event.event_type);
      const label = `${title}, period ${event.period}, game clock ${eventClock(event.game_clock_s)}${team ? `, ${team}` : ""}${participants.length ? `, ${participants.join(" and ")}` : ""}`;
      return <li key={event.event_index} className={`event-timeline-row${current ? " is-current" : ""}${selected ? " is-selected" : ""}`} aria-current={current ? "step" : undefined}>
        <button type="button" className="event-timeline-select" aria-label={`Go to ${label} and pause`} onClick={() => onSeek(event, false)}>
          <span className="event-timeline-clock"><strong>{eventClock(event.game_clock_s)}</strong><span>Period {event.period}</span></span>
          <span className={`event-timeline-icon ${event.event_type === "Goal" ? "is-goal" : event.event_type === "Penalty" ? "is-penalty" : ""}`}><EventIcon type={event.event_type} /></span>
          <span className="event-timeline-detail">
            <span className="event-timeline-title">{title}{current && <span className="event-timeline-status">Now</span>}{selected && <span className="event-timeline-status selected">Selected</span>}</span>
            <span>{[team, ...participants].filter(Boolean).join(" · ") || "Team and player details unavailable"}</span>
            {description && <span className="event-timeline-description">{description}</span>}
          </span>
        </button>
        <button type="button" className="event-timeline-play" aria-label={`Play ${label} with up to 3 seconds of lead-in`} title="Play from up to 3 seconds before this event" onClick={() => onSeek(event, true)}>
          <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.6"><circle cx="12" cy="12" r="9" /><path d="m10 8 6 4-6 4Z" fill="currentColor" stroke="none" /></svg>
        </button>
      </li>;
    })}
  </ol>;
}

function ReplayEventTimeline({ entries, currentId, selectedId, period, loading, error, onSeek }: Props) {
  const [expanded, setExpanded] = useState(false);
  const [filters, setFilters] = useState(initialFilters);
  const [page, setPage] = useState(1);
  const panelId = useId();
  const searchId = useId();
  const deferredQuery = useDeferredValue(filters.query);
  const highlights = useMemo(() => entries.filter(({ event }) => isTimelineHighlight(event)), [entries]);
  const scopedEntries = useMemo(() => period == null ? highlights : highlights.filter(({ event }) => event.period === period), [highlights, period]);
  const highlightCurrentId = highlights.some(({ event }) => event.event_index === currentId) ? currentId : null;
  const compact = useMemo(() => compactTimeline(scopedEntries, highlightCurrentId), [scopedEntries, highlightCurrentId]);
  const types = useMemo(() => [...new Set(highlights.map(({ event }) => event.event_type).sort())], [highlights]);
  const periods = useMemo(() => [...new Set([1, 2, 3, ...highlights.map(({ event }) => event.period)])].sort((a, b) => a - b), [highlights]);
  const filtered = useMemo(() => filterTimeline(highlights, { ...filters, query: deferredQuery }), [highlights, filters.period, filters.types, deferredQuery]);
  const pageCount = Math.max(1, Math.ceil(filtered.length / TIMELINE_PAGE_SIZE));
  const currentPage = Math.min(page, pageCount);
  const visibleEntries = filtered.slice((currentPage - 1) * TIMELINE_PAGE_SIZE, currentPage * TIMELINE_PAGE_SIZE);
  const rowsProps = { currentId, selectedId, onSeek };

  function updateFilters(update: Partial<TimelineFilters>) {
    setFilters((value) => ({ ...value, ...update }));
    setPage(1);
  }
  function resetFilters() { setFilters(initialFilters()); setPage(1); }

  return <section className="event-timeline" aria-label="Event timeline" aria-busy={loading}>
    <header className="event-timeline-header">
      <div><p className="tag">Follow the action</p><h2>Event timeline</h2></div>
      <button type="button" className="event-timeline-expand" aria-expanded={expanded} aria-controls={panelId} onClick={() => setExpanded((value) => !value)}>{expanded ? "Close highlights" : "See all highlights"}</button>
    </header>
    <p className="event-timeline-intro">{period == null ? "Match highlights" : `Period ${period} highlights`} around your replay position. Select a row to pause there, or press ▶ to play with up to 3 seconds of lead-in.</p>
    {loading ? <p className="event-timeline-empty" role="status">Loading recorded events…</p>
      : error ? <p className="event-timeline-empty">Events are unavailable. Use the replay retry button above.</p>
      : compact.length ? <EventRows entries={compact} {...rowsProps} />
      : <p className="event-timeline-empty">No recorded events available in this section.</p>}

    <div id={panelId} hidden={!expanded}>
      {expanded && <div className="event-timeline-browser">
        <h3>All highlights</h3>
        <p className="event-timeline-intro">Goals, penalties and shots only. These filters do not change the replay until you select an event.</p>
        <fieldset className="event-timeline-filters" disabled={loading || error}>
          <legend>Choose period</legend>
          <div className="event-timeline-segments" role="group" aria-label="Filter events by period">
            {[null, ...periods].map((value) => <button type="button" key={value ?? "all"} aria-pressed={filters.period === value} onClick={() => updateFilters({ period: value })}>{value == null ? "All periods" : `Period ${value}`}</button>)}
          </div>
        </fieldset>
        <fieldset className="event-timeline-filters" disabled={loading || error}>
          <legend>Event types · choose one or more</legend>
          <div className="event-timeline-chips" role="group" aria-label="Filter event types">
            <button type="button" aria-pressed={!filters.types.length} onClick={() => updateFilters({ types: [] })}>All</button>
            {types.map((type) => <button type="button" key={type} aria-pressed={filters.types.includes(type)} onClick={() => updateFilters({ types: filters.types.includes(type) ? filters.types.filter((value) => value !== type) : [...filters.types, type] })}>{eventTitle(type)}</button>)}
          </div>
        </fieldset>
        <label className="event-timeline-search" htmlFor={searchId}>Search player, team or event
          <input id={searchId} type="search" value={filters.query} onChange={(e) => updateFilters({ query: e.target.value })} placeholder="Player name, team, goal, saved shot…" disabled={loading || error} />
        </label>
        <div className="event-timeline-results">
          <span role="status" aria-live="polite">{filtered.length} {filtered.length === 1 ? "event" : "events"}</span>
          <button type="button" onClick={resetFilters}>↺ Reset filters</button>
        </div>
        {loading ? <p className="event-timeline-empty">Loading recorded events…</p> : error ? <p className="event-timeline-empty">Events could not be loaded.</p> : visibleEntries.length
          ? <EventRows entries={visibleEntries} {...rowsProps} />
          : <div className="event-timeline-empty"><strong>No matching events.</strong><p>Try another player, event type or period, or reset the filters.</p></div>}
        <nav className="event-timeline-pagination" aria-label="Event results pages">
          <button type="button" disabled={currentPage <= 1} onClick={() => setPage(currentPage - 1)}>← Previous</button>
          <span>Page {currentPage} / {pageCount}</span>
          <button type="button" disabled={currentPage >= pageCount} onClick={() => setPage(currentPage + 1)}>Next →</button>
        </nav>
      </div>}
    </div>
  </section>;
}

export default memo(ReplayEventTimeline);
