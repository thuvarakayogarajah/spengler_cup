/** Experts guess to 0.1 km/h; always show one decimal for them. */
export function formatKmh(value: number, step: number): string {
  return step < 1 ? value.toFixed(1) : String(Math.round(value));
}
