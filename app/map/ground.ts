import type { DrawGround } from "../../design/map/MapView";
import { getPicture } from "./fetch";
import type { Picture } from "./source";

/** Draws the map picture. Fetches only the squares in sight, in the sharpness that is needed. */
export function groundOf(p: Picture, faint = false) {
  return (again: () => void): DrawGround => {
    const squares = new Map<string, HTMLImageElement | null>();
    const square = (url: string) => {
      const have = squares.get(url);
      if (have !== undefined) return have;
      squares.set(url, null);
      void getPicture(url).then(async (src) => {
        const i = new Image();
        i.src = src;
        await i.decode();
        squares.set(url, i);
        again();
      }).catch(() => {});
      return null;
    };
    return (g, lay, w, h, dots) => {
      if (squares.size > 500) squares.clear();
      const halved = Math.min(p.halvings, Math.max(0, Math.floor(Math.log2(1 / (lay.s * dots)) + 0.35)));
      const layer = (by: number) => {
        const span = p.tile * 2 ** by;
        const size = span * lay.s;
        const [left, top] = [p.x * lay.s + lay.x, p.y * lay.s + lay.y];
        const from = (start: number) => Math.max(0, Math.floor(-start / size));
        const to = (start: number, screen: number, whole: number) => Math.min(Math.ceil(whole / span) - 1, Math.floor((screen - start) / size));
        for (let row = from(top); row <= to(top, h, p.height); row++)
          for (let column = from(left); column <= to(left, w, p.width); column++) {
            const i = square(p.at(by, column, row));
            // Edges on whole dots, so no seam shows between two squares.
            const [x, y, r, b] = [left + column * size, top + row * size, left + (column + 1) * size, top + (row + 1) * size].map((v) => Math.round(v * dots)) as [number, number, number, number];
            if (i) g.drawImage(i, x, y, r - x, b - y);
          }
      };
      g.save();
      if (faint) g.globalAlpha = 0.5;
      // The coarse picture stays underneath while the sharp squares arrive. See-through it would show twice.
      if (halved < p.halvings && !faint) layer(p.halvings);
      layer(halved);
      g.restore();
    };
  };
}
