import { useSyncExternalStore } from "react";

// Seasonal themes around the Spengler Cup. Each one turns on by itself on its dates and can be switched
// on early for a preview, with a URL parameter (?xmas=1, ?nye=1; 0 switches the preview off). The
// preview is kept on this device only.
//
// - Christmas (December): snow, lights over Davos and Hitsch in a Santa hat. The easter egg in the
//   Hitsch chat switches its preview on too.
// - New Year's Eve (31 December after the final, which starts at 12:10, to the end of 1 January):
//   fireworks over the ASCII Davos mountains.

const EVENT = "hitsch-season-theme";

type Theme = { key: string; param: string; inSeason: (date: Date) => boolean };

const CHRISTMAS: Theme = { key: "hitsch-fan-quest.christmas", param: "xmas", inSeason: (date) => date.getMonth() === 11 };
const NEW_YEAR: Theme = {
  key: "hitsch-fan-quest.new-year",
  param: "nye",
  inSeason: (date) => (date.getMonth() === 11 && date.getDate() === 31 && date.getHours() >= 15) || (date.getMonth() === 0 && date.getDate() === 1),
};

function previewOn(theme: Theme) {
  try { return localStorage.getItem(theme.key) === "on"; } catch { return false; }
}

function themeOn(theme: Theme) {
  return theme.inSeason(new Date()) || previewOn(theme);
}

function setPreview(theme: Theme, on: boolean) {
  try { if (on) localStorage.setItem(theme.key, "on"); else localStorage.removeItem(theme.key); } catch { /* storage unavailable: the theme only follows the date */ }
  window.dispatchEvent(new Event(EVENT));
}

export function setChristmasPreview(on: boolean) {
  setPreview(CHRISTMAS, on);
}

/** Reads ?xmas= and ?nye= once when the app starts. */
export function applySeasonParams() {
  const params = new URLSearchParams(window.location.search);
  for (const theme of [CHRISTMAS, NEW_YEAR]) {
    const value = params.get(theme.param);
    if (value === "1" || value === "0") setPreview(theme, value === "1");
  }
}

function subscribe(onChange: () => void) {
  window.addEventListener(EVENT, onChange);
  window.addEventListener("storage", onChange);
  return () => { window.removeEventListener(EVENT, onChange); window.removeEventListener("storage", onChange); };
}

/** True while the Christmas theme is on; updates as soon as the easter egg switches it on. */
export function useChristmas() {
  return useSyncExternalStore(subscribe, () => themeOn(CHRISTMAS), () => false);
}

/** True while the New Year's Eve fireworks are on. */
export function useNewYear() {
  return useSyncExternalStore(subscribe, () => themeOn(NEW_YEAR), () => false);
}
