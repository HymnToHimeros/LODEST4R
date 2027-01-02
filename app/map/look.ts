import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { useEffect, useState } from "preact/hooks";
import type { Following, Lay, Place, Spot, Watching } from "../../design/map/types";
import type { Look, MapData } from "./source";

// The two extras that look at the screen. The Windows side does the looking, in app/shell/src/look.

interface Follows { lay: Lay | null; how: Following }
export interface Opened { word: string; x: number; y: number }
/** What the watching side sees on its way to an opened chest. */
export interface Step { word: string; step: "beside" | "nowhere" | "left" }

/** The map picture as one piece, so that the screen can be compared with it. */
async function fetchWhole(d: MapData, look: Look) {
  const p = d.picture;
  if (!p) throw new Error("There is no map picture to compare the screen with.");
  const halved = Math.min(look.halved, p.halvings);
  const unit = 2 ** halved;
  const [width, height] = [Math.ceil(p.width / unit), Math.ceil(p.height / unit)];
  const squares = [];
  for (let row = 0; row * p.tile < height; row++) for (let column = 0; column * p.tile < width; column++) {
    const url = p.at(halved, column, row);
    squares.push({ column, row, url, name: nameOf(url) });
  }
  await invoke("look_map", { whole: { id: squares[0]!.name, squares, tile: p.tile, width, height, unit, x: p.x, y: p.y } });
}

/** A name for the copy on this PC. A minus sign or a question in the address would get lost in it, so then a number made from the whole address stands in front. */
export const nameOf = (url: string) => {
  const { pathname, search } = new URL(url);
  const plain = pathname.toLowerCase().replace(/[^a-z0-9.]+/g, "-").slice(-100).replace(/^[-.]+/, "");
  if (!search && !/[/_]-\d/.test(pathname)) return plain;
  let n = 7;
  for (const c of url) n = (Math.imul(n, 31) + c.codePointAt(0)!) >>> 0;
  return `${n.toString(36)}-${plain}`;
};

/** Runs `job` until the returned function is called, however early that is. */
function whileOn(job: (gone: () => boolean, onEnd: (f: () => void) => void) => Promise<void>, failed: (e: string) => void) {
  let over = false;
  const ends: (() => void)[] = [];
  job(() => over, (f) => { if (over) f(); else ends.push(f); }).catch((e) => over || failed(String(e)));
  return () => { over = true; for (const f of ends) f(); };
}

/** Keeps telling where the game's map is. The screen's own dots are turned into the window's. */
export function follow(d: MapData, look: Look, was: Lay | null, tell: (f: Follows) => void, failed: (e: string) => void) {
  const by = (l: Lay | null, n: number) => l && { s: l.s * n, x: l.x * n, y: l.y * n };
  return whileOn(async (gone, onEnd) => {
    await fetchWhole(d, look);
    // They come faster than the screen can show them, so only the newest counts.
    let newest: Follows | null = null;
    onEnd(await listen<Follows>("map-follows", (e) => {
      if (!newest) requestAnimationFrame(() => { const f = newest!; newest = null; if (!gone()) tell({ how: f.how, lay: by(f.lay, 1 / devicePixelRatio) }); });
      newest = e.payload;
    }));
    if (gone()) return;
    await invoke("look_follow", { on: true, was: by(was, devicePixelRatio), part: look.part, smallest: look.smallest, largest: look.largest });
    onEnd(() => void invoke("look_follow", { on: false, was: null, part: look.part, smallest: 0, largest: 0 }));
  }, failed);
}

/** Tells which chest was opened, once for each. */
export function collect(load: () => Promise<MapData>, look: Look, tell: (d: MapData, o: Opened) => void, step: (s: Step) => void, failed: (e: string) => void) {
  return whileOn(async (gone, onEnd) => {
    const d = await load();
    await fetchWhole(d, look);
    onEnd(await listen<Opened>("map-opened", (e) => gone() || tell(d, e.payload)));
    onEnd(await listen<Step>("map-step", (e) => gone() || step(e.payload)));
    onEnd(await listen<string>("map-trouble", (e) => gone() || failed(e.payload)));
    if (gone()) return;
    await invoke("look_collect", { on: true, signs: look.signs });
    onEnd(() => void invoke("look_collect", { on: false, signs: null }));
  }, failed);
}

/** In map units. About a sixth of the way across the small round map. */
const REACH = 30;

/** The place that was opened, or nothing when two are equally likely. */
export function nearest(d: MapData, o: Opened, done: (p: Place) => boolean): Place | undefined {
  const kinds = new Set(d.kinds.filter((k) => k.name === o.word).map((k) => k.id));
  const near = d.places.filter((p) => kinds.has(p.kind) && !done(p)).map((p) => ({ p, far: Math.hypot(p.x - o.x, p.y - o.y) })).filter((n) => n.far < REACH).sort((a, b) => a.far - b.far);
  return near[1] && near[1].far - near[0]!.far < 8 ? undefined : near[0]?.p;
}

/** Where the mouse is over this window, also while the game has it. */
export function mouse(cb: (at: Spot) => void) {
  const off = listen<Spot>("map-mouse", (e) => cb({ x: e.payload.x / devicePixelRatio, y: e.payload.y / devicePixelRatio }));
  return () => void off.then((f) => f());
}
export const hold = (on: boolean) => void invoke("overlay_hold", { on });

// What "Mark what I open" last did. Kept outside the screens, because they come and go with the game.
let last: Watching | undefined;
const listeners = new Set<(w: Watching | undefined) => void>();
export function say(text: string) {
  last = { text };
  for (const cb of listeners) cb(last);
}
export function useWatching() {
  const [w, set] = useState(last);
  useEffect(() => { listeners.add(set); set(last); return () => void listeners.delete(set); }, []);
  return w;
}
