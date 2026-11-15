import { useSyncExternalStore } from "react";

// Player cards a fan collects by playing. Kept on this device only (like the stamps): nothing is
// sent to the server yet.

const KEY = "hitsch-fan-quest.collected-cards";
const DESIGNED_TEAM = "HC Davos";

/** Collectible HC Davos cards from the Figma design (images in public/images/cards/hcd). */
export const DESIGNED_CARDS = [
  { id: "calle-andersson", name: "Calle Andersson" },
  { id: "yannick-frehner", name: "Yannick Frehner" },
  { id: "davyd-barandun", name: "Davyd Barandun" },
  { id: "brendan-lemieux", name: "Brendan Lemieux" },
  { id: "chris-egli", name: "Chris Egli" },
  { id: "simon-ryfors", name: "Simon Ryfors" },
  { id: "enzo-corvi", name: "Enzo Corvi" },
  { id: "adam-tambellini", name: "Adam Tambellini" },
  { id: "filip-zadina", name: "Filip Zadina" },
  { id: "enzo-guebey", name: "Enzo Guebey" },
] as const;

export type CollectedCard = { team: string; name: string; jersey: number | null; on: string };

/** Same person whatever the case, accents or spacing of the name. */
export function samePlayerName(a: string, b: string): boolean {
  const plain = (name: string) => name.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
  return plain(a) === plain(b);
}

// Designed card images that failed to load (for example a copy of the app without the card
// artwork). Every place that shows them falls back to the stats card or the team logo.
const missingImages = new Set<string>();
const listeners = new Set<() => void>();
let missingVersion = 0;

export function markCardImageMissing(src: string) {
  if (missingImages.has(src)) return;
  missingImages.add(src);
  missingVersion += 1;
  for (const listener of listeners) listener();
}

/** Re-renders when a card image turns out to be missing. */
export function useMissingCardImages(): (src: string | null) => boolean {
  useSyncExternalStore((listener) => { listeners.add(listener); return () => { listeners.delete(listener); }; }, () => missingVersion);
  return (src) => src != null && missingImages.has(src);
}

/** The designed card image of a player, or null when none is drawn for them. */
export function designedCardImage(team: string, name: string): string | null {
  if (team !== DESIGNED_TEAM) return null;
  const card = DESIGNED_CARDS.find((item) => samePlayerName(item.name, name));
  return card ? `/images/cards/hcd/${card.id}.png` : null;
}

export function readCollected(): CollectedCard[] {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    return Array.isArray(saved) ? saved as CollectedCard[] : [];
  } catch { return []; }
}

/** Adds the players a fan met in a game. Returns how many of them are new to the collection. */
export function collectCards(found: Omit<CollectedCard, "on">[]): number {
  const collection = readCollected();
  const on = new Date().toISOString();
  let added = 0;
  for (const card of found) {
    if (collection.some((item) => item.team === card.team && samePlayerName(item.name, card.name))) continue;
    collection.push({ ...card, on });
    added += 1;
  }
  if (added) try { localStorage.setItem(KEY, JSON.stringify(collection)); } catch { return 0; }
  return added;
}
