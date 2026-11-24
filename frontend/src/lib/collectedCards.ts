import { useSyncExternalStore } from "react";
import { teamIdFor } from "./matchTeams";

// Player cards a fan collects by playing. Kept on this device only (like the stamps): nothing is
// sent to the server yet.

const KEY = "hitsch-fan-quest.collected-cards";

/** Teams with drawn cards from the Figma design; images live in public/images/cards/<id>. */
export const DESIGNED_TEAMS = [
  { id: "hcd", name: "HC Davos" },
  { id: "usc", name: "U.S. Collegiate Selects" },
] as const;
export type DesignedTeamId = (typeof DESIGNED_TEAMS)[number]["id"];

/** Collectible cards from the Figma design. */
export const DESIGNED_CARDS: readonly { team: DesignedTeamId; id: string; name: string }[] = [
  { team: "hcd", id: "calle-andersson", name: "Calle Andersson" },
  { team: "hcd", id: "yannick-frehner", name: "Yannick Frehner" },
  { team: "hcd", id: "davyd-barandun", name: "Davyd Barandun" },
  { team: "hcd", id: "brendan-lemieux", name: "Brendan Lemieux" },
  { team: "hcd", id: "chris-egli", name: "Chris Egli" },
  { team: "hcd", id: "simon-ryfors", name: "Simon Ryfors" },
  { team: "hcd", id: "enzo-corvi", name: "Enzo Corvi" },
  { team: "hcd", id: "adam-tambellini", name: "Adam Tambellini" },
  { team: "hcd", id: "filip-zadina", name: "Filip Zadina" },
  { team: "hcd", id: "enzo-guebey", name: "Enzo Guebey" },
  // U.S. Collegiate Selects (Figma "Untitled", page 3).
  { team: "usc", id: "mac-gadowsky", name: "Mac Gadowsky" },
  { team: "usc", id: "ryan-walsh", name: "Ryan Walsh" },
  { team: "usc", id: "tj-hughes", name: "T. J. Hughes" },
  { team: "usc", id: "quinn-finley", name: "Quinn Finley" },
  { team: "usc", id: "larry-keenan", name: "Larry Keenan" },
  { team: "usc", id: "zam-plante", name: "Zam Plante" },
  { team: "usc", id: "martins-lavins", name: "Martins Lavins" },
  { team: "usc", id: "joey-muldowney", name: "Joey Muldowney" },
  { team: "usc", id: "vincent-borgesi", name: "Vincent Borgesi" },
  { team: "usc", id: "matt-dimarsico", name: "Matt DiMarsico" },
  { team: "usc", id: "gavin-mccarthy", name: "Gavin McCarthy" },
  { team: "usc", id: "abram-wiebe", name: "Abram Wiebe" },
  { team: "usc", id: "charlie-cerrato", name: "Charlie Cerrato" },
  { team: "usc", id: "aiden-fink", name: "Aiden Fink" },
  { team: "usc", id: "cole-knuble", name: "Cole Knuble" },
  { team: "usc", id: "jack-musa", name: "Jack Musa" },
  { team: "usc", id: "danny-nelson", name: "Danny Nelson" },
  { team: "usc", id: "jake-livanavage", name: "Jake Livanavage" },
  { team: "usc", id: "jj-wiebusch", name: "JJ Wiebusch" },
  { team: "usc", id: "eric-pohlkamp", name: "Eric Pohlkamp" },
];

export const cardImagePath = (card: { team: DesignedTeamId; id: string }) => `/images/cards/${card.team}/${card.id}.png`;

/** The designed team a team name from the data or a saved card belongs to, if it has drawn cards. */
export function designedTeamOf(teamName: string): DesignedTeamId | null {
  const id = teamIdFor(teamName);
  return DESIGNED_TEAMS.some((team) => team.id === id) ? id as DesignedTeamId : null;
}

// gold: a perfect Fan Duel (instinct matched the stats in every battle) turned the card gold.
export type CollectedCard = { team: string; name: string; jersey: number | null; on: string; gold?: boolean };

/** Same person whatever the case, accents, dots or spacing of the name ("T. J. Hughes" = "TJ Hughes"). */
export function samePlayerName(a: string, b: string): boolean {
  const plain = (name: string) => name.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "");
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
  const teamId = designedTeamOf(team);
  if (!teamId) return null;
  const card = DESIGNED_CARDS.find((item) => item.team === teamId && samePlayerName(item.name, name));
  return card ? cardImagePath(card) : null;
}

export function readCollected(): CollectedCard[] {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    return Array.isArray(saved) ? saved as CollectedCard[] : [];
  } catch { return []; }
}

/**
 * Adds the players a fan met in a game. Only players with a drawn card can be collected: the
 * collection shows nothing else. Returns how many of them are new to the collection.
 */
export function collectCards(found: Omit<CollectedCard, "on">[]): number {
  const collection = readCollected();
  const on = new Date().toISOString();
  let added = 0;
  for (const card of found) {
    if (!designedCardImage(card.team, card.name)) continue;
    if (collection.some((item) => item.team === card.team && samePlayerName(item.name, card.name))) continue;
    collection.push({ ...card, on });
    added += 1;
  }
  if (added) try { localStorage.setItem(KEY, JSON.stringify(collection)); } catch { return 0; }
  return added;
}

/** Turns these players' cards gold, collecting them first where needed. Returns how many turned gold. */
export function makeCardsGold(found: Omit<CollectedCard, "on" | "gold">[]): number {
  const collection = readCollected();
  const on = new Date().toISOString();
  let turned = 0;
  for (const card of found) {
    if (!designedCardImage(card.team, card.name)) continue;
    const owned = collection.find((item) => item.team === card.team && samePlayerName(item.name, card.name));
    if (owned?.gold) continue;
    if (owned) owned.gold = true;
    else collection.push({ ...card, on, gold: true });
    turned += 1;
  }
  if (turned) try { localStorage.setItem(KEY, JSON.stringify(collection)); } catch { return 0; }
  return turned;
}
