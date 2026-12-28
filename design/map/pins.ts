import { isDone } from "./marks";
import type { Kind, Lay, Mark, Place, Spot } from "./types";

// Draws the pins as one picture. A separate button for each of a few hundred pins was too slow over a running game.

const CELL = 512;

/** Finds the pins in a part of the map without going through all of them. */
export class Grid {
  private cells = new Map<string, Place[]>();
  constructor(places: readonly Place[]) {
    for (const p of places) {
      const key = `${Math.floor(p.x / CELL)} ${Math.floor(p.y / CELL)}`;
      const cell = this.cells.get(key);
      if (cell) cell.push(p);
      else this.cells.set(key, [p]);
    }
  }
  *within(x0: number, y0: number, x1: number, y1: number): Generator<Place> {
    for (let cy = Math.floor(y0 / CELL); cy <= Math.floor(y1 / CELL); cy++)
      for (let cx = Math.floor(x0 / CELL); cx <= Math.floor(x1 / CELL); cx++)
        for (const p of this.cells.get(`${cx} ${cy}`) ?? []) if (p.x >= x0 && p.x <= x1 && p.y >= y0 && p.y <= y1) yield p;
  }
}

/** Small when a lot of the map is in sight, larger up close. */
export const radius = (s: number) => Math.max(6, Math.min(16, 4.5 + 9 * s));

export interface Scene {
  grid: Grid;
  mark: (p: Place) => Mark;
  kind: (id: string) => Kind | undefined;
  picked: ReadonlySet<string>;
  /** Only landmarks, in sight through the pins. */
  lining: boolean;
  held?: string | null;
}

type Load = ((url: string) => Promise<string>) | undefined;
interface Colours { bg: string; metal: string; bright: string; deep: string; on: string; soft: string }

export class Painter {
  private stamps = new Map<string, HTMLCanvasElement>();
  private icons = new Map<string, HTMLImageElement | null>();
  private colours: Colours;
  constructor(root: Element, private load: Load, private changed: () => void) {
    const css = getComputedStyle(root);
    const c = (n: string) => css.getPropertyValue(n).trim();
    this.colours = { bg: c("--bg"), metal: c("--metal"), bright: c("--metal-a"), deep: c("--metal-b"), on: c("--on-metal"), soft: c("--soft") };
  }

  draw(g: OffscreenCanvasRenderingContext2D, lay: Lay, w: number, h: number, dots: number, scene: Scene) {
    const r = scene.lining ? 14 : radius(lay.s);
    const edge = r / lay.s + 8 / lay.s;
    const layers: [Place, Mark][][] = [[], [], [], []];
    for (const p of scene.grid.within(-lay.x / lay.s - edge, -lay.y / lay.s - edge, (w - lay.x) / lay.s + edge, (h - lay.y) / lay.s + edge)) {
      const m = scene.mark(p);
      layers[scene.picked.has(p.id) || scene.held === p.id ? 3 : m === "want" ? 2 : isDone(m) ? 0 : 1]!.push([p, m]);
    }
    layers.forEach((layer, i) => {
      for (const [p, m] of layer) {
        const kind = scene.kind(p.kind);
        if (!kind) continue;
        const stamp = this.stamp(kind, scene.lining ? (scene.held === p.id ? "want" : "open") : m, i === 3 ? r * 1.3 : r, dots);
        const half = stamp.width / 2;
        // Whole dots, so the small signs stay sharp.
        g.drawImage(stamp, Math.round((p.x * lay.s + lay.x) * dots - half), Math.round((p.y * lay.s + lay.y) * dots - half));
      }
    });
  }

  /** One finished pin, drawn once and then only copied. */
  private stamp(kind: Kind, mark: Mark, r: number, dots: number): HTMLCanvasElement {
    const size = Math.round(r * 2) / 2;
    const key = `${kind.id} ${mark} ${size} ${dots}`;
    const have = this.stamps.get(key);
    if (have) return have;
    if (this.stamps.size > 3000) this.stamps.clear();
    const c = document.createElement("canvas");
    const pad = mark === "want" ? 7 : 3;
    c.width = c.height = Math.ceil((size + pad) * 2 * dots);
    const g = c.getContext("2d")!;
    g.scale(dots, dots);
    g.translate(size + pad, size + pad);
    const { bg, metal, bright, deep, on, soft } = this.colours;
    const done = isDone(mark);
    const own = done ? size * 0.62 : size;
    const disc = (radius: number) => { g.beginPath(); g.arc(0, 0, radius, 0, Math.PI * 2); };
    if (mark === "want") {
      g.globalAlpha = 0.35; g.fillStyle = metal; disc(own + 5); g.fill(); g.globalAlpha = 1;
      const shine = g.createLinearGradient(-own, -own, own, own);
      shine.addColorStop(0, bright); shine.addColorStop(0.6, metal); shine.addColorStop(1, deep);
      g.fillStyle = shine;
    } else {
      g.globalAlpha = 0.4; g.fillStyle = bg; disc(own + 2.5); g.fill(); g.globalAlpha = done ? 0.75 : 1;
      g.fillStyle = bg;
    }
    disc(own); g.fill();
    g.strokeStyle = done ? soft : metal;
    if (mark === "assumed") g.setLineDash([2.5, 2]);
    disc(own); g.stroke(); g.setLineDash([]);
    if (done) {
      g.strokeStyle = soft; g.lineWidth = 1.5; g.lineCap = "round"; g.lineJoin = "round";
      g.beginPath(); g.moveTo(-own * 0.42, 0); g.lineTo(-own * 0.1, own * 0.34); g.lineTo(own * 0.45, -own * 0.32); g.stroke();
    } else {
      const icon = kind.icon && mark !== "want" ? this.icon(kind) : null;
      if (icon) {
        const side = own * 1.65;
        const by = side / Math.max(icon.naturalWidth, icon.naturalHeight, 1);
        g.drawImage(icon, -icon.naturalWidth * by / 2, -icon.naturalHeight * by / 2, icon.naturalWidth * by, icon.naturalHeight * by);
      } else {
        const by = (own * 1.36) / 24;
        g.scale(by, by); g.translate(-12, -12);
        g.strokeStyle = mark === "want" ? on : bright; g.lineWidth = Math.max(1.5, 1.15 / by); g.lineCap = "round"; g.lineJoin = "round";
        g.stroke(new Path2D(kind.sign));
      }
    }
    this.stamps.set(key, c);
    return c;
  }

  private icon(kind: Kind): HTMLImageElement | null {
    const url = kind.icon!;
    const have = this.icons.get(url);
    if (have !== undefined || !this.load) return have ?? null;
    this.icons.set(url, null);
    void this.load(url).then(async (src) => {
      const i = new Image();
      i.src = src;
      await i.decode();
      this.icons.set(url, i);
      for (const k of this.stamps.keys()) if (k.startsWith(`${kind.id} `)) this.stamps.delete(k);
      this.changed();
    }).catch(() => {});
    return null;
  }
}

/** The pins under the finger, nearest first. Several when they lie on top of each other. */
export function under(scene: Scene, lay: Lay, at: Spot): Place[] {
  const reach = (scene.lining ? 20 : radius(lay.s) + 3) / lay.s;
  const x = (at.x - lay.x) / lay.s;
  const y = (at.y - lay.y) / lay.s;
  const near = [...scene.grid.within(x - reach, y - reach, x + reach, y + reach)].map((p) => ({ p, far: Math.hypot(p.x - x, p.y - y) })).filter((n) => n.far <= reach).sort((a, b) => a.far - b.far);
  const first = near[0];
  // Only those that really cover the one that was meant.
  return first ? near.filter((n) => Math.hypot(n.p.x - first.p.x, n.p.y - first.p.y) * lay.s < radius(lay.s) * 0.9).map((n) => n.p) : [];
}
