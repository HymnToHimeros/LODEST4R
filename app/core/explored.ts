import type { MapMarks } from "./map";
import type { About } from "./types";

// How far a region really is. A website's number for a region often leaves out land that came later, so a region is only finished when every part of it is.

type Known = NonNullable<About["areas"]>[number];
/** What the game file says about a region: the parts its number says nothing about, and what else those are called. */
export interface Region { name: string; alone?: { name: string; also?: string[] }[] }
export interface Part { name: string; /** Left out while nobody knows. */ share?: number; id?: string; typed?: boolean }
export interface Explored { id?: string; name: string; typed?: boolean; share: number; full: boolean; parts: Part[]; open: Part[] }

const plain = (s: string) => s.toLowerCase().normalize("NFD").replace(/[^a-z0-9\p{Script=Han}:]+/gu, "");
/** An account may have one name for several areas that differ after a colon. */
const same = (known: string, name: string) => { const [a, b] = [plain(known), plain(name)]; return a === b || b.startsWith(`${a}:`); };

/** Every region with its parts, in the game's own order as far as that is known. */
export function explored(areas: readonly Known[], map: Pick<MapMarks, "within" | "alone"> & Partial<Pick<MapMarks, "left">> | undefined, regions: readonly Region[] = []): Explored[] {
  const within = Object.entries(map?.within ?? {});
  const alone = new Set(map?.alone ?? []);
  const homes = new Map<string, Known>();
  /** Where several names fit, the least explored one speaks. */
  const find = (names: string[]) => areas.filter((a) => names.some((n) => plain(a.name) === plain(n))).sort((a, b) => a.share - b.share)[0] ?? areas.find((a) => names.some((n) => same(a.name, n)));
  /** Without a number, an area is finished once every pin in it was marked. */
  const marked = (name: string) => { const all = Object.values(map?.left?.[name] ?? {}); return all.some(([, n]) => n > 0) && all.every(([left]) => !left); };
  const build = (top: Known): Explored => {
    const parts = new Map<string, Part>();
    const add = (name: string, k: Known | undefined, apart: boolean, also: string[] = []) => {
      if (plain(name) === plain(top.name) || k === top) return;
      const label = also.length ? `${name} with ${also.join(", ")}` : name;
      if (k) homes.set(k.id, top);
      const share = k?.share ?? ((!apart && top.share >= 1) || marked(name) ? 1 : undefined);
      if (!parts.has(plain(name))) parts.set(plain(name), { name: label, ...(share !== undefined && { share }), ...(k && { id: k.id, ...(k.typed && { typed: true }) }) });
    };
    for (const p of regions.find((r) => plain(r.name) === plain(top.name))?.alone ?? []) add(p.name, find([p.name, ...(p.also ?? [])]), true, p.also);
    for (const [name] of within.filter(([, r]) => plain(r) === plain(top.name))) add(name, find([name]), alone.has(name));
    // Whatever else the account lists under it. One name for several areas is already in there.
    for (const k of areas) if (k.parent === top.id && ![...homes].some(([id, t]) => id === k.id && t === top)) add(k.name, k, true);
    const all = [...parts.values()];
    const open = all.filter((p) => (p.share ?? 0) < 1);
    const full = top.share >= 1 && !open.length;
    return { id: top.id, name: top.name, ...(top.typed && { typed: true }), full, parts: all, open, share: top.share < 1 || full ? top.share : (all.length - open.length + 1) / (all.length + 1) };
  };
  const child = (a: Known) => areas.some((p) => p.id === a.parent);
  const built = areas.filter((a) => !child(a)).map(build);
  const order = (name: string) => { const i = regions.findIndex((r) => plain(r.name) === plain(name)); return i < 0 ? regions.length : i; };
  // A part that is known by itself belongs under its region, not beside it.
  return built.filter((r) => !homes.has(r.id!)).map((r, i) => ({ r, i })).sort((a, b) => order(a.r.name) - order(b.r.name) || a.i - b.i).map(({ r }) => r);
}
