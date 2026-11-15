import { useEffect, useState } from "react";
import { POINTS_CHANGED, isSignedIn, request } from "./fanApi";

// The signed-in fan's real points, for every place that shows them (Challenges, profile, My Points).

export type FanProgress = {
  total_points: number;
  answered_challenges: number;
  moments: { round_id: number; game_code: string; period: number | null; points: number; answered_at: string }[];
};

/**
 * The account's totals from the backend. Loaded when the component appears, again whenever an
 * answer was saved (fanApi announces it) and when the tab comes back into view, so no page keeps
 * showing points from before the last game. Null for guests and while loading.
 */
export function useFanProgress(): { progress: FanProgress | null; loading: boolean } {
  const [progress, setProgress] = useState<FanProgress | null>(null);
  const [loading, setLoading] = useState(isSignedIn);

  useEffect(() => {
    let active = true;
    function load() {
      if (!isSignedIn()) { setProgress(null); setLoading(false); return; }
      request<FanProgress>("/api/v1/auth/me/progress")
        .then((next) => { if (active) setProgress(next); })
        // A failed refresh keeps the last known points instead of blanking them.
        .catch(() => undefined)
        .finally(() => { if (active) setLoading(false); });
    }
    const onVisible = () => { if (document.visibilityState === "visible") load(); };
    load();
    window.addEventListener(POINTS_CHANGED, load);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      active = false;
      window.removeEventListener(POINTS_CHANGED, load);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, []);

  return { progress, loading };
}
