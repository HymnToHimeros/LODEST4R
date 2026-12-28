import type { SkyPart, SkyStar } from "./types";

// Draws the night sky. The same drawing is used on the page and, larger, for a wallpaper.
// Nothing about it is chance: the same pulls always make the same sky, and a new star never moves the old ones far.

export interface Hues { light: string; metal: string; name: string }
export interface Placed extends SkyStar { x: number; y: number; r: number; part: number; to?: number }

const TURN = Math.PI * (3 - Math.sqrt(5));
/** A number between 0 and 1 that only depends on what goes in. */
export const seeded = (text: string) => {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return () => { h = Math.imul(h ^ (h >>> 15), 2246822507); h ^= h >>> 13; h = Math.imul(h, 3266489909); h ^= h >>> 16; return (h >>> 0) / 4294967296; };
};

/** Where each game's constellation has its middle, by how many there are, in shares of the picture. */
function middles(n: number, wide: boolean): [number, number][] {
  const layouts: Record<number, [number, number][]> = {
    1: [[0.5, 0.5]], 2: [[0.3, 0.54], [0.7, 0.44]], 3: [[0.22, 0.58], [0.5, 0.36], [0.78, 0.6]], 4: [[0.24, 0.34], [0.7, 0.28], [0.34, 0.72], [0.79, 0.68]], 5: [[0.18, 0.34], [0.5, 0.27], [0.82, 0.36], [0.33, 0.73], [0.68, 0.73]], 6: [[0.17, 0.33], [0.5, 0.26], [0.83, 0.35], [0.2, 0.74], [0.51, 0.7], [0.82, 0.76]],
  };
  const list = layouts[Math.min(6, n)] ?? layouts[6]!;
  return wide ? list : list.map(([x, y]) => [0.5 + (y - 0.5) * 0.62, 0.1 + x * 0.8]);
}

/** The oldest star stands in the middle, and every new one further out joins the nearest that was there before. */
export function place(parts: SkyPart[], w: number, tall: number, /** Kept free for words. */ top = 0, bottom = 0): Placed[] {
  const h = Math.max(tall * 0.4, tall - top - bottom);
  const wide = w >= h;
  const spots = middles(parts.length, wide);
  const room = parts.length === 1 ? 0.4 : parts.length === 2 ? 0.34 : 0.215;
  const reach = Math.min(w, h * (top ? 2.7 : 1.9)) * (wide ? 1 : 1.35);
  return parts.flatMap(({ game, stars }, part) => {
    const rnd = seeded(game.content.id);
    const [mx, my] = spots[part % spots.length]!;
    const lean = rnd() * Math.PI, scale = (reach * room * (wide ? 0.62 : 0.5)) / Math.sqrt(Math.max(14, stars.length));
    const out: Placed[] = [];
    stars.forEach((s, i) => {
      const far = Math.sqrt(i + 0.35) * scale * (0.86 + rnd() * 0.32), a = lean + i * TURN + (rnd() - 0.5) * 0.7;
      const [px, py] = [Math.cos(a) * far * 1.32, Math.sin(a) * far * 0.86];
      const inside = (n: number, most: number) => Math.max(most * 0.03, Math.min(most * 0.97, n));
      const x = inside(mx * w + px, w), y = top + inside(my * h + py, h);
      let to: number | undefined, best = Infinity;
      out.forEach((o, k) => { const dist = Math.hypot(o.x - x, o.y - y); if (dist < best) { best = dist; to = k; } });
      // The fewer pulls it took, the brighter.
      const lucky = s.pulls ? 1 - Math.min(1, s.pulls / s.hard) : 0.4;
      out.push({ ...s, x, y, r: (1.7 + lucky * 2.3) * (reach / 1900), part, ...(to !== undefined && { to }) });
    });
    return out;
  });
}

const soft = (color: string, share: number) => `color-mix(in srgb, ${color} ${Math.round(share * 100)}%, transparent)`;

/** The dark, the glow behind each game, and one grain of dust for every other pull. */
export function backdrop(c: CanvasRenderingContext2D, w: number, h: number, parts: SkyPart[], hues: Hues[], night: string) {
  c.fillStyle = "#07060d";
  c.fillRect(0, 0, w, h);
  const wash = c.createLinearGradient(0, 0, w * 0.3, h);
  wash.addColorStop(0, soft(night, 0.2)); wash.addColorStop(1, soft(night, 0.75));
  c.fillStyle = wash;
  c.fillRect(0, 0, w, h);
  const spots = middles(parts.length, w >= h);
  parts.forEach((_, i) => {
    const [x, y] = [spots[i % spots.length]![0] * w, spots[i % spots.length]![1] * h], r = Math.max(w, h) * 0.34;
    const g = c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, soft(hues[i]!.light, 0.3)); g.addColorStop(0.5, soft(hues[i]!.light, 0.1)); g.addColorStop(1, soft(hues[i]!.light, 0));
    c.fillStyle = g;
    c.fillRect(x - r, y - r, 2 * r, 2 * r);
  });
  const k = Math.min(w, h * 1.9) / 1900;
  const long = Math.hypot(w, h), tilt = Math.atan2(-h * 0.55, w);
  parts.forEach((p, i) => {
    const rnd = seeded(`dust ${p.game.content.id}`);
    c.fillStyle = hues[i]!.metal;
    for (let n = 0; n < Math.min(9000, p.dust); n++) {
      // All of it together lies in one band across the sky.
      const along = (rnd() - 0.5) * long * 1.1, off = (rnd() + rnd() + rnd() + rnd() - 2) * h * 0.3;
      const x = w / 2 + Math.cos(tilt) * along - Math.sin(tilt) * off, y = h / 2 + Math.sin(tilt) * along + Math.cos(tilt) * off;
      const big = rnd();
      c.globalAlpha = 0.12 + rnd() * 0.42;
      const s = (big > 0.985 ? 1.9 : 0.55 + big * 0.7) * k;
      c.fillRect(x, y, s, s);
    }
  });
  c.globalAlpha = 1;
}

/** `shown` is how much of the time since the first pull has gone by, 0 to 1. `only` lets one game stand out. */
export function constellations(c: CanvasRenderingContext2D, w: number, h: number, stars: Placed[], hues: Hues[], { shown = 1, only = -1, names = false, font = "serif" } = {}) {
  const k = Math.min(w, h * 1.9) / 1900;
  const parts = hues.map((_, i) => stars.filter((s) => s.part === i));
  const first = Math.min(...stars.map((s) => s.at)), last = Math.max(...stars.map((s) => s.at));
  const at = (s: Placed, i: number, n: number) => (last > first && s.at > 1e6 ? (s.at - first) / (last - first) : (i + 1) / n);
  const free: [number, number, number, number][] = [];
  parts.forEach((list, p) => {
    if (!list.length) return;
    const dim = only >= 0 && only !== p ? 0.18 : 1;
    const up = list.map((s, i) => Math.max(0, Math.min(1, (shown * 1.06 - at(s, i, list.length)) / 0.05)));
    c.strokeStyle = hues[p]!.metal; c.lineWidth = 0.9 * k;
    list.forEach((s, i) => {
      if (s.to === undefined || !up[i]) return;
      const o = list[s.to]!;
      c.globalAlpha = 0.34 * dim * up[i]!;
      c.beginPath(); c.moveTo(o.x, o.y); c.lineTo(o.x + (s.x - o.x) * up[i]!, o.y + (s.y - o.y) * up[i]!); c.stroke();
    });
    list.forEach((s, i) => {
      const a = up[i]! * dim;
      if (!a) return;
      const flash = 1 + Math.sin(up[i]! * Math.PI) * 1.6, r = s.r * flash;
      const g = c.createRadialGradient(s.x, s.y, 0, s.x, s.y, r * 7);
      g.addColorStop(0, soft(hues[p]!.metal, 0.5)); g.addColorStop(0.35, soft(hues[p]!.light, 0.28)); g.addColorStop(1, soft(hues[p]!.light, 0));
      c.globalAlpha = a; c.fillStyle = g; c.fillRect(s.x - r * 7, s.y - r * 7, r * 14, r * 14);
      if (s.lost) {
        c.strokeStyle = hues[p]!.metal; c.lineWidth = 1.2 * k; c.beginPath(); c.arc(s.x, s.y, r * 1.25, 0, 7); c.stroke();
        return;
      }
      // The four long points of the app's own star.
      const q = r * 3.4, b = r * 0.24;
      c.fillStyle = "#fffaf4"; c.beginPath(); c.moveTo(s.x, s.y - q);
      for (const [cx, cy, x, y] of [[b, -b, q, 0], [b, b, 0, q], [-b, b, -q, 0], [-b, -b, 0, -q]] as const) c.quadraticCurveTo(s.x + cx, s.y + cy, s.x + x, s.y + y);
      c.fill();
    });
    if (names && shown >= 1) {
      c.font = `${13 * k}px ${font}`; c.textAlign = "center"; c.fillStyle = "#f8f1ec";
      // The newest names win where there is no room for all.
      [...list].reverse().forEach((s) => {
        const wide = c.measureText(s.name).width, y = s.y + s.r * 3.4 + 15 * k;
        const box: [number, number, number, number] = [s.x - wide / 2 - 5 * k, y - 13 * k, s.x + wide / 2 + 5 * k, y + 4 * k];
        if (free.some((f) => f[0] < box[2] && f[2] > box[0] && f[1] < box[3] && f[3] > box[1])) return;
        free.push(box);
        c.globalAlpha = 0.72 * dim; c.fillText(s.name, s.x, y);
      });
    }
  });
  c.globalAlpha = 1;
}
