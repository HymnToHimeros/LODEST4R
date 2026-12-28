import type { Lay, Spot } from "./types";

export const toScreen = (l: Lay, p: Spot): Spot => ({ x: p.x * l.s + l.x, y: p.y * l.s + l.y });
export const toMap = (l: Lay, p: Spot): Spot => ({ x: (p.x - l.x) / l.s, y: (p.y - l.y) / l.s });

/** Slides the sheet so that `place` lies under `at`. */
export const slide = (l: Lay, place: Spot, at: Spot): Lay => ({ s: l.s, x: at.x - place.x * l.s, y: at.y - place.y * l.s });

/** Changes the size and keeps the point under `at` where it is. */
export function zoom(l: Lay, by: number, at: Spot, min = 0.2, max = 6): Lay {
  const s = Math.min(max, Math.max(min, l.s * by));
  return slide({ ...l, s }, toMap(l, at), at);
}

/** Keeps `held` where it is and stretches the sheet until `place` comes as near to `at` as it can. */
export function stretch(l: Lay, held: Spot, place: Spot, at: Spot): Lay {
  const fixed = toScreen(l, held);
  const dx = place.x - held.x;
  const dy = place.y - held.y;
  const long = dx * dx + dy * dy;
  if (!long) return l;
  const s = ((at.x - fixed.x) * dx + (at.y - fixed.y) * dy) / long;
  return slide({ ...l, s: Math.min(6, Math.max(0.2, s)) }, held, fixed);
}
