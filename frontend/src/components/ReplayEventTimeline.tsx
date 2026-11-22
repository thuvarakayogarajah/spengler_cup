import { memo, useDeferredValue, useId, useMemo, useState } from "react";
import { eventClock, type ReplayEvent } from "../replay/api";
import {
  compactTimeline, eventTitle, filterTimeline, isTimelineHighlight, TIMELINE_PAGE_SIZE,
  type TimelineEntry, type TimelineFilters,
} from "../replay/timeline";
import { shortName } from "../replay/callout";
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

const toneOf = (event: ReplayEvent) => event.event_type === "Goal" ? (event.primary_team === "Away" ? "is-goal is-away" : "is-goal") : event.event_type === "Penalty" ? "is-penalty" : "";

function EventRows({ entries, currentId, selectedId, onSeek }: Pick<Props, "entries" | "currentId" | "selectedId" | "onSeek">) {
  return <ol className="event-timeline-list">
    {entries.map(({ event, team, participants, description }) => {
      const current = event.event_index === currentId;
      const selected = event.event_index === selectedId;
      const title = eventTitle(event.event_type);
      const label = `${title}, period ${event.period}, game clock ${eventClock(event.game_clock_s)}${team ? `, ${team}` : ""}${participants.length ? `, ${participants.join(" and ")}` : ""}`;
      return <li key={event.event_index} className={`event-timeline-row${current ? " is-current" : ""}${selected ? " is-selected" : ""}`} aria-current={current ? "step" : undefined}>
        <button type="button" className="event-timeline-select" aria-label={`Go to ${label} and pause`} onClick={() => onSeek(event, false)}>
          <span className="event-timeline-clock">P{event.period} {eventClock(event.game_clock_s)}</span>
          <i className={`event-timeline-dot ${toneOf(event)}`} aria-hidden="true" />
          <span className="event-timeline-detail">
            <span className="event-timeline-title">{[title, ...participants.map((name) => shortName(name))].filter(Boolean).join(" · ")}{current && <span className="event-timeline-status">Now</span>}{selected && <span className="event-timeline-status selected">Selected</span>}</span>
            <span>{[team, event.event_type === "Goal" ? `${event.home_score}:${event.away_score}` : description].filter(Boolean).join(" · ") || "Team and player details unavailable"}</span>
          </span>
        </button>
        <button type="button" className="event-timeline-play" aria-label={`Play ${label} with up to 3 seconds of lead-in`} title="Play from up to 3 seconds before this event" onClick={() => onSeek(event, true)}>
          <svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor"><path d="M8 5.5v13l10.5-6.5z" /></svg>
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
      <h2 className="event-timeline-heading">Events</h2>
      <button type="button" className="event-timeline-expand" aria-expanded={expanded} aria-controls={panelId} onClick={() => setExpanded((value) => !value)}>{expanded ? "Close" : "All highlights"}</button>
    </header>
    <p className="event-timeline-intro">{period == null ? "Highlights" : `Period ${period} highlights`} near the playhead. Select one to jump there.</p>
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
