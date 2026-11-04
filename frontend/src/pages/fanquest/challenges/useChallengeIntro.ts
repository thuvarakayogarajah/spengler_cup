import { useState } from "react";

/** Hitsch's intro shows by itself on a challenge's first visit; afterwards only on request. */
export function useChallengeIntro(game: string): [boolean, (open: boolean) => void] {
  const key = `hitsch-fan-quest.${game}-intro-seen`;
  const [open, setOpen] = useState(() => {
    try { return localStorage.getItem(key) !== "true"; } catch { return true; }
  });
  function update(next: boolean) {
    if (!next) {
      try { localStorage.setItem(key, "true"); } catch { /* The intro just shows again next time. */ }
    }
    setOpen(next);
  }
  return [open, update];
}
