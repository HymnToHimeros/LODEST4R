import type { Lay } from "./types";

// The map is painted in square chunks a little beyond the edges of the screen. Moving it only pushes them along, which costs next to nothing.
// Painting the whole screen again on every step was what made the map stutter on a large one.

/** Paints a piece of the map. Lines start in the colour of the text. Says whether something was still missing, such as a picture on its way. */
export type Paint = (g: OffscreenCanvasRenderingContext2D, lay: Lay, side: number, dots: number) => boolean;

/** Side of a chunk in dots of the screen. */
const SIDE = 768;
/** How long painting may take before the screen gets its turn, in milliseconds. */
const TURN = 6;
/** The map counts as at rest this long after its last change of size. */
const REST = 110;
/** Between these the old chunks are good enough while the size changes. */
const [SMALLER, LARGER] = [0.72, 1.6];

interface Chunk { el: HTMLCanvasElement; column: number; row: number; stale: boolean; lacks: boolean }
/** All chunks painted at one size. */
interface Coat { box: HTMLDivElement; s: number; dots: number; scene: unknown; chunks: Map<string, Chunk> }

export class Chunks {
  private front?: Coat;
  /** The next coat, painted out of sight until it covers the screen. */
  private back?: Coat;
  private resized = 0;
  private last?: Lay;
  /** Everything is painted on this one sheet and then handed over whole. A canvas that can still be drawn on is copied again on every step. */
  private desk = new OffscreenCanvas(SIDE, SIDE).getContext("2d")!;
  constructor(private root: HTMLElement, private paint: Paint, private clock = () => performance.now()) {}

  private coat(s: number, dots: number, scene: unknown): Coat {
    const box = document.createElement("div");
    box.className = "map-coat";
    box.style.visibility = "hidden";
    this.root.append(box);
    return { box, s, dots, scene, chunks: new Map() };
  }

  /** Something arrived that was missing before. With `all`, everything is painted once more. */
  arrived(all = false) {
    for (const coat of [this.front, this.back]) for (const c of coat?.chunks.values() ?? []) if (all || c.lacks) c.stale = true;
  }

  /** Puts everything in its place. Says whether it wants to be called again soon. */
  frame(lay: Lay, w: number, h: number, dots: number, scene: unknown): boolean {
    const now = this.clock();
    if (this.last && this.last.s !== lay.s) this.resized = now;
    this.last = lay;
    if (this.back && (this.back.scene !== scene || this.back.dots !== dots)) this.drop();
    const old = this.front;
    const by = old ? lay.s / old.s : 0;
    const off = Math.abs(by - 1) > 0.002;
    const waits = off && now - this.resized < REST && by > SMALLER && by < LARGER;
    if (!old || old.scene !== scene || old.dots !== dots || (off && !waits)) this.back ??= this.coat(lay.s, dots, scene);
    const until = now + TURN;
    let more = waits;
    if (this.back) {
      if (this.fill(this.back, lay, w, h, until, 0)) more = true;
      else {
        this.back.box.style.visibility = "";
        this.front?.box.remove();
        this.front = this.back;
        this.back = undefined;
        more = true;
      }
    }
    if (this.front) {
      // Newly uncovered ground always comes first. The ring around the screen is painted when there is time.
      if (!this.back && this.fill(this.front, lay, w, h, until, 1)) more = true;
      this.place(this.front, lay);
    }
    return more;
  }

  private place(c: Coat, lay: Lay) {
    const k = lay.s / c.s;
    const exact = Math.abs(k - 1) < 1e-6;
    // Whole dots at rest, so the small signs stay sharp.
    const at = (v: number) => (exact ? Math.round(v * c.dots) / c.dots : v);
    c.box.style.transform = `translate(${at(lay.x)}px, ${at(lay.y)}px)${exact ? "" : ` scale(${k})`}`;
  }

  /** Paints what is missing in sight and `ring` chunks around it, the middle first. Says whether anything is left to do. */
  private fill(c: Coat, lay: Lay, w: number, h: number, until: number, ring: number): boolean {
    const side = (SIDE / c.dots) * (lay.s / c.s);
    const [left, right, top, bottom] = [Math.floor(-lay.x / side), Math.floor((w - lay.x) / side), Math.floor(-lay.y / side), Math.floor((h - lay.y) / side)];
    for (const [key, x] of c.chunks) if (x.column < left - 2 || x.column > right + 2 || x.row < top - 2 || x.row > bottom + 2) { x.el.remove(); c.chunks.delete(key); }
    const due: { column: number; row: number; far: number }[] = [];
    for (let row = top - ring; row <= bottom + ring; row++) for (let column = left - ring; column <= right + ring; column++) {
      const have = c.chunks.get(`${column} ${row}`);
      if (have && !have.stale) continue;
      const outside = column < left || column > right || row < top || row > bottom;
      due.push({ column, row, far: (outside ? 1000 : 0) + (have ? 500 : 0) + Math.hypot(column - (left + right) / 2, row - (top + bottom) / 2) });
    }
    due.sort((a, b) => a.far - b.far);
    for (const [i, { column, row }] of due.entries()) {
      if (i > 0 && this.clock() > until) return true;
      this.one(c, column, row);
    }
    return false;
  }

  private one(c: Coat, column: number, row: number) {
    const key = `${column} ${row}`;
    let x = c.chunks.get(key);
    const side = SIDE / c.dots;
    if (!x) {
      const el = document.createElement("canvas");
      el.width = el.height = SIDE;
      el.style.cssText = `width:${side}px;height:${side}px;left:${column * side}px;top:${row * side}px`;
      c.box.append(el);
      c.chunks.set(key, (x = { el, column, row, stale: false, lacks: false }));
    }
    const g = this.desk;
    g.strokeStyle = getComputedStyle(this.root).color;
    x.lacks = this.paint(g, { s: c.s, x: -column * side, y: -row * side }, side, c.dots);
    x.el.getContext("bitmaprenderer")!.transferFromImageBitmap(g.canvas.transferToImageBitmap());
    x.stale = false;
  }

  private drop() {
    this.back?.box.remove();
    this.back = undefined;
  }

  clear() {
    this.drop();
    this.front?.box.remove();
    this.front = undefined;
  }
}
