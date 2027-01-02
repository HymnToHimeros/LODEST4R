import type { DrawGround } from "../../design/map/MapView";
import { getPicture } from "./fetch";
import type { Picture } from "./source";

/** Faint lines, so that moving and zooming can be seen where there is no picture. */
const paper: DrawGround = (g, lay, w, h, dots) => {
  const step = 100 * 2 ** Math.round(-Math.log2(lay.s)) * lay.s;
  g.save();
  g.scale(dots, dots);
  g.globalAlpha = 0.12;
  g.beginPath();
  for (let x = ((lay.x % step) + step) % step; x < w; x += step) { g.moveTo(x, 0); g.lineTo(x, h); }
  for (let y = ((lay.y % step) + step) % step; y < h; y += step) { g.moveTo(0, y); g.lineTo(w, y); }
  g.stroke();
  g.restore();
  return false;
};

/** Stands for a square the website doesn't have, so that nobody waits for it. */
const NONE = typeof Image === "undefined" ? (null as never) : new Image();

/** Seconds until a square is asked for again after the connection failed. */
const AGAIN = [3, 12, 45];

/** Draws the map picture. `none` is told whether not a single square could be had. Fetches only the squares in sight, in the sharpness that is needed. */
export function groundOf(p: Picture | undefined, faint = false, none?: (yes: boolean) => void) {
  return (again: () => void): DrawGround => {
    if (!p) return faint ? () => false : paper;
    /** Whether a square that was wanted isn't here yet. */
    let lacks = false;
    const squares = new Map<string, HTMLImageElement | null>();
    const tries = new Map<string, number>();
    let any = false;
    let asking = 0;
    const square = (url: string) => {
      if (!url) return null;
      const have = squares.get(url);
      if (have) return have;
      if (have === null) { lacks = true; return null; }
      squares.set(url, null);
      lacks = true;
      asking++;
      void getPicture(url).then(async (src) => {
        const i = new Image();
        i.src = src;
        await i.decode();
        squares.set(url, i);
        if (!any) { any = true; none?.(false); }
        again();
      }).catch((e: unknown) => {
        const n = tries.get(url) ?? 0;
        tries.set(url, n + 1);
        // A square that doesn't exist is answered with 403 or 404. Anything else may work a moment later.
        const wait = /error 40[34]/.test(String(e)) ? undefined : AGAIN[n];
        if (wait === undefined) squares.set(url, NONE);
        else setTimeout(() => { squares.delete(url); again(); }, wait * 1000);
        if (!any && asking === 1) none?.(true);
      }).finally(() => { asking--; });
      return null;
    };
    const piece = (g: OffscreenCanvasRenderingContext2D, i: HTMLImageElement | null, edges: number[], dots: number) => {
      // Edges on whole dots, so no seam shows between two squares.
      const [x, y, r, b] = edges.map((v) => Math.round(v * dots)) as [number, number, number, number];
      if (i && i !== NONE) g.drawImage(i, x, y, r - x, b - y);
    };
    return (g, lay, w, h, dots) => {
      lacks = false;
      if (squares.size > 900) squares.clear();
      const halved = Math.min(p.halvings, Math.max(0, Math.floor(Math.log2(1 / (lay.s * dots)) + 0.35)));
      const layer = (by: number) => {
        const span = p.fixed ? p.tile : p.tile * 2 ** by;
        const size = span * lay.s;
        const [left, top] = [p.x * lay.s + lay.x, p.y * lay.s + lay.y];
        const from = (start: number) => Math.max(0, Math.floor(-start / size));
        const to = (start: number, screen: number, whole: number) => Math.min(Math.ceil(whole / span) - 1, Math.floor((screen - start) / size));
        for (let row = from(top); row <= to(top, h, p.height); row++)
          for (let column = from(left); column <= to(left, w, p.width); column++) {
            piece(g, square(p.at(by, column, row)), [left + column * size, top + row * size, left + (column + 1) * size, top + (row + 1) * size], dots);
          }
      };
      g.save();
      if (faint) g.globalAlpha = 0.5;
      if (p.back && !faint) { g.fillStyle = p.back; g.fillRect(0, 0, Math.ceil(w * dots), Math.ceil(h * dots)); }
      if (p.whole) piece(g, square(p.at(0, 0, 0)), [p.x * lay.s + lay.x, p.y * lay.s + lay.y, (p.x + p.width) * lay.s + lay.x, (p.y + p.height) * lay.s + lay.y], dots);
      else {
        // The coarse picture stays underneath while the sharp squares arrive. See-through it would show twice.
        if (halved < p.halvings && !faint) layer(p.halvings);
        layer(halved);
      }
      g.restore();
      return lacks;
    };
  };
}
