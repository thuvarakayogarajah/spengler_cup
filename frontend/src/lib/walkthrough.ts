// The first-visit tour on Home: shown once to every fan (guest or signed in), and again on request
// through /home?tour=1. Other overlays (the daily check-in) wait until it ends, so two windows never stack.

const KEY = "hitsch-fan-quest.walkthrough";
/** Query flag that replays the tour (linked from the About page). */
export const TOUR_PARAM = "tour";
export const TOUR_REPLAY_PATH = `/home?${TOUR_PARAM}=1`;
/** Fired when the tour closes (finished, skipped, or its page left before it opened). */
export const TOUR_END_EVENT = "hitsch:walkthrough-end";

export function tourSeen() {
  try { return localStorage.getItem(KEY) === "done"; } catch { return true; }
}

export function markTourSeen() {
  try { localStorage.setItem(KEY, "done"); } catch { /* storage blocked: the tour may show again */ }
}

/** Whether this page is about to show the tour, so other windows hold back until TOUR_END_EVENT. */
export function tourPending(pathname: string, search: string) {
  if (pathname !== "/home") return false;
  return new URLSearchParams(search).get(TOUR_PARAM) === "1" || !tourSeen();
}

export function endTour() {
  window.dispatchEvent(new Event(TOUR_END_EVENT));
}
