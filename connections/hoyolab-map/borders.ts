// Drawn by eye, in the map's own units. Everything outside belongs to the nation the website names.
// The later ones were added to the game after their nation. An old nation at 100% says nothing about them, so each stands
// alone, and its pins stay open until the person's account names it or they say so themselves.

export interface Border { area: string; inside: string; line: [number, number][] }

export const borders: Border[] = [
  { area: "windrest-peak", inside: "1", line: [[-520, -400], [-420, -540], [-270, -560], [-180, -470], [60, -480], [290, -620], [400, -760], [400, -2500], [-1100, -2500], [-900, -900], [-690, -720], [-560, -590]] },
  { area: "easybreeze", inside: "11", line: [[-16500, 0], [-13800, 0], [-13800, 3000], [-16500, 3000]] },
  { area: "dunanna-pit", inside: "13", line: [[-9700, -3800], [-8600, -3800], [-8600, -2900], [-9700, -2900]] },
  { area: "voidsea-outlook", inside: "13", line: [[-11900, -4800], [-9200, -4800], [-9200, -2000], [-11900, -2000]] },
  { area: "nokovitezhgrad", inside: "16", line: [[-5750, -9100], [-2000, -9100], [-2000, -5800], [-5750, -5800]] },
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
  { id: "windrest-peak", name: "Windrest Peak and Dornman Port", also: ["Windrest Peak", "Dornman Port"] },
  { id: "easybreeze", name: "Easybreeze Holiday Resort" },
  { id: "dunanna-pit", name: "Dunanna Pit" },
  { id: "voidsea-outlook", name: "Voidsea Outlook and Ashveil Peak", also: ["Voidsea Outlook", "Wavechaser Plain", "Ashveil Peak"] },
  { id: "nokovitezhgrad", name: "Nokovitezhgrad and Wingspan Peak", also: ["Nokovitezhgrad", "Wingspan Peak"] },
];

/** How far each nation reached on 28 December 2026: left, top, right, bottom. Whatever is added further out is new land. */
const known: Record<string, [number, number, number, number]> = {
  1: [-1500, -2500, 2000, 2100], 2: [-4000, -600, 600, 3600], 3: [-600, 4000, 4300, 9300], 4: [-7900, 600, -2500, 5900],
  8: [-6300, -3000, -3300, 1400], 11: [-16500, 300, -7300, 6500], 13: [-12200, -4300, -8900, 1300], 16: [-9900, -8900, -2500, -4500],
};
const NEW_LAND = "new-land";

/** Pins this close to a border could belong to either side. */
const CLOSE = 45;

export function areaAt(nation: string, x: number, y: number): { area: string; near?: string } {
  const home = nations[nation]?.id ?? "";
  const k = known[nation];
  // Nobody has said yet which percentage it belongs to, so it never counts as found by itself.
  if (k && (x < k[0] || y < k[1] || x > k[2] || y > k[3])) return { area: home, near: NEW_LAND };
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
