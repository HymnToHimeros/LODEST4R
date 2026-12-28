import type { MapArea } from "../../app/map/source";

// The website knows every named area, and every named place inside it, with a box around each. The regions are the only names kept here.

/** The regions and separate maps, by the number the website gives each. */
export const nations: Record<string, { id: string; name: string }> = {
  1: { id: "mondstadt", name: "Mondstadt" },
  2: { id: "liyue", name: "Liyue" },
  3: { id: "inazuma", name: "Inazuma" },
  4: { id: "sumeru", name: "Sumeru" },
  5: { id: "enkanomiya", name: "Enkanomiya" },
  6: { id: "the-chasm-underground-mines", name: "The Chasm: Underground Mines" },
  8: { id: "fontaine", name: "Fontaine" },
  9: { id: "sea-of-bygone-eras", name: "Sea of Bygone Eras" },
  11: { id: "natlan", name: "Natlan" },
  12: { id: "ancient-sacred-mountain", name: "Ancient Sacred Mountain" },
  13: { id: "nod-krai", name: "Nod-Krai" },
  14: { id: "temple-of-space", name: "Temple of Space" },
  15: { id: "frost-moon", name: "Frost Moon" },
  16: { id: "snezhnaya", name: "Snezhnaya" },
};

/** An area, or a place in it, as the website sends it: the box from the left top to the right bottom corner. */
export interface Anchor { id: string; name: string; l_x: number; l_y: number; r_x: number; r_y: number; area_id: number; children: Anchor[] }

/**
 * Areas that a region's percentage speaks for. All others stand alone: they are listed apart or came later, so a region at 100% says
 * nothing about them. An area that isn't in this list because it is new stands alone too.
 */
const WITHIN = new Set([
  23, 13, 17, 10, // Mondstadt
  32, 44, 50, 59, 64, // Liyue
  115, 104, 110, 90, 96, 80, // Inazuma
  204, 205, 192, 178, 184, 186, 170, 149, 150, 152, 153, 154, 155, // Sumeru
  253, 233, 238, 227, 229, 217, 222, 224, // Fontaine
  297, 291, 292, 293, 269, 270, 271, 272, // Natlan
  312, 313, 314, // Nod-Krai
  362, 363, 364, 365, 370, // Snezhnaya
  348, 349, 350, // Frost Moon
].map(String));
/** Where an account may have one name for several areas. */
const TOGETHER: Record<string, string> = { 240: "Chenyu Vale", 242: "Chenyu Vale", 243: "Chenyu Vale" };

const NEW_LAND = "new-land";
/** How far outside every box a pin may lie and still belong to the nearest one, in map units. */
const FAR = 250;

const away = (a: Anchor, x: number, y: number) => Math.hypot(Math.max(a.l_x - x, 0, x - a.r_x), Math.max(a.l_y - y, 0, y - a.r_y));
/** Some names come with odd spaces. */
const tidy = (name: string) => name.replace(/\s+/g, " ").trim();
const size = (a: Anchor) => (a.r_x - a.l_x) * (a.r_y - a.l_y);

export interface Home { area: string; spot?: string; near?: string[] }

/** Sorts one map's areas under their regions, and tells for each pin where it belongs. */
export function atlas(anchors: Anchor[], here: ReadonlySet<string>): { areas: MapArea[]; homeOf(region: string, x: number, y: number): Home } {
  const areas: MapArea[] = [];
  const by = new Map<string, { id: string; box: Anchor; spots: { id: string; box: Anchor }[] }[]>();
  for (const [n, region] of Object.entries(nations)) {
    const mine = anchors.filter((a) => String(a.area_id) === n);
    if (!here.has(n)) continue;
    areas.push({ ...region });
    by.set(n, mine.map((a) => {
      // A map with one area of its own name would only say the same thing twice.
      const same = mine.length === 1 && tidy(a.name) === region.name;
      const id = same ? region.id : `area-${a.id}`;
      if (!same) areas.push({ id, name: tidy(a.name), parent: region.id, ...(WITHIN.has(a.id) && { within: true }), ...(TOGETHER[a.id] && { also: [TOGETHER[a.id]!] }) });
      return { id, box: a, spots: a.children.map((c) => { areas.push({ id: `spot-${c.id}`, name: tidy(c.name), parent: id, spot: true }); return { id: `spot-${c.id}`, box: c }; }) };
    }));
  }
  const homeOf = (n: string, x: number, y: number): Home => {
    const region = nations[n]?.id;
    if (!region) {
      // A handful of pins come without a region. They go to the nearest area, but never count as found by themselves.
      const next = [...by].flatMap(([of, l]) => l.map((a) => ({ of, d: away(a.box, x, y) }))).sort((a, b) => a.d - b.d)[0];
      return next ? { ...homeOf(next.of, x, y), near: [NEW_LAND] } : { area: "", near: [NEW_LAND] };
    }
    const list = by.get(n) ?? [];
    // The named places are drawn tighter than the areas, so they decide first, the smallest before the larger.
    const spots = list.flatMap((a) => a.spots.filter((s) => away(s.box, x, y) === 0).map((s) => ({ ...s, area: a.id }))).sort((a, b) => size(a.box) - size(b.box));
    const others = (ids: string[], area: string) => { const near = [...new Set(ids)].filter((id) => id !== area); return near.length ? { near } : {}; };
    if (spots[0]) return { area: spots[0].area, spot: spots[0].id, ...others(spots.map((s) => s.area), spots[0].area) };
    // The boxes of neighbours overlap. Whoever has the pin nearer to its middle gets it, and the others are remembered.
    const inner = (a: Anchor) => Math.max(Math.abs(2 * x - a.l_x - a.r_x) / (a.r_x - a.l_x || 1), Math.abs(2 * y - a.l_y - a.r_y) / (a.r_y - a.l_y || 1));
    const inside = list.filter((a) => away(a.box, x, y) === 0).sort((a, b) => inner(a.box) - inner(b.box));
    if (inside[0]) return { area: inside[0].id, ...others(inside.map((a) => a.id), inside[0].id) };
    const closest = list.map((a) => ({ id: a.id, d: away(a.box, x, y) })).sort((a, b) => a.d - b.d);
    const first = closest[0];
    if (first && (first.d <= FAR || first.id === region)) return { area: first.id, ...others(closest.filter((a) => a.d < first.d + 100).map((a) => a.id), first.id) };
    // Outside everything the website has a name for. It never counts as found by itself.
    return { area: region, near: [NEW_LAND] };
  };
  return { areas, homeOf };
}
