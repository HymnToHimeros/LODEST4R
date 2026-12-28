// Drawn by eye, in the map's own units. Everything outside belongs to the nation the website names.

export interface Border { area: string; inside: string; line: [number, number][] }

export const borders: Border[] = [
  { area: "dragonspine", inside: "1", line: [[-423, 853], [-303, 773], [-175, 853], [-87, 805], [73, 725], [217, 685], [289, 789], [409, 845], [441, 1013], [457, 1093], [593, 1229], [593, 1589], [473, 1813], [273, 1733], [33, 1765], [-143, 1685], [-223, 1605], [-367, 1509], [-415, 1333], [-431, 1189], [-399, 1029]] },
  { area: "the-chasm", inside: "2", line: [[-2831, 2749], [-2687, 2645], [-2511, 2629], [-2351, 2749], [-2167, 2949], [-2191, 3109], [-2271, 3285], [-2447, 3365], [-2647, 3373], [-2783, 3253], [-2887, 3069], [-2903, 2885]] },
  { area: "chenyu-vale", inside: "2", line: [[-1743, 269], [-1887, 453], [-2031, 517], [-2247, 749], [-2383, 909], [-2431, 1109], [-2543, 1189], [-2687, 1309], [-2863, 1389], [-3087, 1309], [-3327, 1229], [-3847, 1349], [-3887, -411], [-3007, -811], [-1743, -811]] },
];

/** The areas as HoYoLAB names them, by the number its map gives each nation or separate map. */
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

export const smaller = [
  { id: "dragonspine", name: "Dragonspine" },
  { id: "the-chasm", name: "The Chasm" },
  { id: "chenyu-vale", name: "Chenyu Vale" },
];

/** Pins this close to a border could belong to either side. */
const CLOSE = 45;

export function areaAt(nation: string, x: number, y: number): { area: string; near?: string } {
  const home = nations[nation]?.id ?? "";
  for (const b of borders) {
    if (b.inside !== nation) continue;
    let inside = false;
    let gap = Infinity;
    for (let i = 0, j = b.line.length - 1; i < b.line.length; j = i++) {
      const [ax, ay] = b.line[i]!;
      const [bx, by] = b.line[j]!;
      if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) inside = !inside;
      const t = Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / ((bx - ax) ** 2 + (by - ay) ** 2)));
      gap = Math.min(gap, Math.hypot(x - ax - t * (bx - ax), y - ay - t * (by - ay)));
    }
    if (inside) return gap < CLOSE ? { area: b.area, near: home } : { area: b.area };
    if (gap < CLOSE) return { area: home, near: b.area };
  }
  return { area: home };
}
