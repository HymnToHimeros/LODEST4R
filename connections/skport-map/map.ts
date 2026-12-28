import { sure, type Get, type MapData, type MapSource, type Picture } from "../../app/map/source";
import type { Place, Sheet } from "../../design/map/types";

// SKPORT's own interactive map. It answers without a login.

const API = "https://zonai.skport.com/web/v1/game/endfield/map";
const TILES = "https://assets.skport.com/game-map/endfield";

/** Maps whose pictures were redrawn, and since which version. The website keeps this list in its own program, so it is copied here. */
const REDRAWN: Record<string, string> = { map02: "1_7", indie_dg007: "1_2", indie_dg005: "1_2", indie_dg016: "1_5_2" };

/** The website's sharpest picture has four dots for each of the game's metres. Those dots are the map's units. */
const DOTS = 4;
const HALVINGS = 4;
const TILE = 256;
/** One square of the coarsest picture. Whatever begins on such a line begins on a whole square at every sharpness. */
const WHOLE = TILE * 2 ** HALVINGS;

const SIGNS = {
  crate: "M4 8.5 12 4l8 4.500v7L12 20l-8-4.500ZM4 8.500l8 4.500 8-4.500M12 13v7",
  star: "M12 3 14 10 21 12 14 14 12 21 10 14 3 12 10 10Z",
  gate: "M12 2.500 20 7v10l-8 4.500L4 17V7ZM12 8v8M8.500 11.500 12 8l3.500 3.500",
  log: "M6 4h9l3 3v13H6ZM9 10h6M9 13.500h6M9 17h3",
  dot: "M12 7a5 5 0 1 0 .01 0Z",
};
const DRAWN: [RegExp, string][] = [[/crate/i, SIGNS.crate], [/^(aurylene|talosite)$/i, SIGNS.star], [/^tp point$/i, SIGNS.gate], [/datalogger|repair logic|findings|audio/i, SIGNS.log]];

/** The website's families of pins, by its own number. */
const FAMILY = { finds: "maintype_2", explore: "maintype_3", archive: "maintype_11" };

interface Spot { x: number; y: number }
interface Level { id: string; name: string; polygons?: { points: Spot[] }[] | null; subLevels?: { id: string; name: string; pos: Spot }[] | null; regionSets?: { regions: { id: number; name: string }[] }[] | null }
interface World { id: string; name: string; levels: Level[] }
interface Mark { id: string; templateId: string; pos: { x: number; y: number; z: number }; levelId: string; regionId: number }
interface Template { id: string; name: string; pic: string }
interface Family { id: string; name: string; subTypes: { id: string; name: string; pic: string; templateIds: string[] }[] }

const ask = <T>(get: Get, name: string, path: string, days: number): Promise<T> => sure(get, `endfield-map-${name}.json`, `${API}/${path}`, days, (text) => {
  const answer = JSON.parse(text) as { code: number; message: string; data: T | null };
  if (answer.code !== 0 || !answer.data) throw new Error(`SKPORT's map answered: ${answer.message}`);
  return answer.data;
});
const tree = async (get: Get) => (await ask<{ maps: World[] }>(get, "tree", "tree", 7)).maps;

/** Places apart from the land around them have a sheet and a set of numbers of their own. */
const apart = (l: Level) => l.id.startsWith("indie_");

export function sheetsOf(worlds: World[]): Sheet[] {
  // The ship is no land to explore, so it comes last.
  const order = [...worlds].sort((a, b) => Number(a.id.startsWith("base")) - Number(b.id.startsWith("base")));
  return order.flatMap((w) => [{ id: w.id, name: w.name }, ...w.levels.filter(apart).map((l) => ({ id: l.id, name: l.name }))]);
}

export function read(worlds: World[], sheet: string, families: Family[], marks: Mark[], templates: Template[]): Pick<MapData, "kinds" | "areas" | "places"> {
  const world = worlds.find((w) => w.id === sheet || w.levels.some((l) => l.id === sheet));
  if (!world) throw new Error("SKPORT's map no longer has this part.");
  const alone = world.id !== sheet;
  const levels = world.levels.filter((l) => (alone ? l.id === sheet : !apart(l)));

  const kindOf = new Map<string, string>();
  const kinds: MapData["kinds"] = families.flatMap((f) => f.subTypes.map((k) => {
    for (const t of k.templateIds) kindOf.set(t, k.id);
    const sign = DRAWN.find(([name]) => name.test(k.name))?.[1];
    const gate = sign === SIGNS.gate;
    const finds = f.id === FAMILY.finds;
    return {
      id: k.id, name: k.name, group: f.name, sign: sign ?? SIGNS.dot, ...(!sign && k.pic && { icon: k.pic }),
      once: finds || f.id === FAMILY.explore || f.id === FAMILY.archive,
      // What an account's numbers are about: crates, Aurylene, Talosite, Dataloggers and the like. Teleport points aren't among them.
      counts: finds, first: finds || gate, ...(gate && { landmark: true }),
    };
  }));
  const names = new Map(templates.map((t) => [t.id, t.name]));
  // Aboard the ship, most things are in no family.
  for (const t of templates) if (!kindOf.has(t.id)) {
    kindOf.set(t.id, t.id);
    kinds.push({ id: t.id, name: t.name, group: "Facilities", sign: SIGNS.dot, ...(t.pic && { icon: t.pic }), once: false, counts: false, first: true });
  }
  const kindNames = new Map(kinds.map((k) => [k.id, k.name]));

  const areas: MapData["areas"] = [{ id: sheet, name: alone ? levels[0]!.name : world.name }];
  /** The same name twice would only say the same thing twice. */
  const homes = new Map(levels.map((l) => [l.id, l.name === areas[0]!.name ? sheet : l.id]));
  for (const l of levels) {
    const id = homes.get(l.id)!;
    if (id !== sheet) areas.push({ id, name: l.name, parent: sheet });
    for (const s of l.subLevels ?? []) areas.push({ id: s.id, name: s.name, parent: id, spot: true });
  }
  const byId = new Map(levels.map((l) => [l.id, l]));
  const floors = new Map(levels.flatMap((l) => (l.regionSets ?? []).flatMap((s) => s.regions.map((r) => [`${l.id} ${r.id}`, r.name] as const))));
  const places = marks.flatMap((m): Place[] => {
    const level = byId.get(m.levelId);
    if (!level) return [];
    const kind = kindOf.get(m.templateId);
    if (!kind) return [];
    // The website only knows the middle of each named place, so a pin goes to the nearest one.
    const spot = (level.subLevels ?? []).map((s) => ({ id: s.id, far: Math.hypot(s.pos.x - m.pos.x, s.pos.y - m.pos.z) })).sort((a, b) => a.far - b.far)[0];
    const floor = floors.get(`${m.levelId} ${m.regionId}`);
    return [{
      id: m.id, kind, area: homes.get(m.levelId)!, name: (names.get(m.templateId) ?? kindNames.get(kind)!) + (floor ? ` (${floor})` : ""),
      x: m.pos.x * DOTS, y: -m.pos.z * DOTS, ...(spot && { spot: spot.id }),
    }];
  });
  return { kinds: kinds.filter((k) => places.some((p) => p.kind === k.id)), areas, places };
}

/** The part of the endless grid of squares that has land on it. */
export function pictureOf(sheet: string, land: Spot[]): Picture {
  const version = REDRAWN[sheet];
  const [xs, ys] = [land.map((p) => p.x), land.map((p) => p.y)];
  // A little more than the outermost points, because the coast goes on for a bit.
  const from = (v: number[]) => Math.floor((Math.min(...v) - 300) / WHOLE) * WHOLE;
  const to = (v: number[]) => Math.ceil((Math.max(...v) + 300) / TILE) * TILE;
  const [x, y] = [from(xs), from(ys)];
  return {
    x, y, width: to(xs) - x, height: to(ys) - y, tile: TILE, halvings: HALVINGS,
    at: (halved, column, row) => {
      const side = TILE * 2 ** halved;
      return `${TILES}/tile${version ? `_${version}` : ""}/${sheet}/${HALVINGS - halved}/${column + x / side}_${row + y / side}.png`;
    },
  };
}

const source: MapSource = {
  packId: "endfield",
  website: "SKPORT's official map",
  note: "Which named place a pin belongs to is estimated: it goes to the nearest one.",
  words: { find: "Aurylene", quick: ["Come back here", "Crate", "Aurylene", "Puzzle", "Something odd"], counts: "Crates, Aurylene, Talosite, Dataloggers, Repair Logic", landmark: "teleport point", opens: "crate" },
  sheets: async (get) => sheetsOf(await tree(get)),
  async load(get, sheet) {
    const [worlds, { mainTypes }] = await Promise.all([tree(get), ask<{ mainTypes: Family[] }>(get, "families", "catalog", 7)]);
    const world = worlds.find((w) => w.levels.some((l) => l.id === sheet))?.id ?? sheet;
    const { marks, markTemplates } = await ask<{ marks: Mark[]; markTemplates: Template[] }>(get, `pins-${world}`, `mark/list?mapId=${encodeURIComponent(world)}`, 7);
    const d = read(worlds, sheet, mainTypes, marks, markTemplates);
    const corners = (worlds.find((w) => w.id === sheet)?.levels ?? []).flatMap((l) => (apart(l) ? [] : (l.polygons ?? []).flatMap((p) => p.points.map((c) => ({ x: c.x * DOTS, y: -c.y * DOTS })))));
    const land = [...corners, ...d.places];
    return { ...d, ...(land.length > 0 && { picture: pictureOf(sheet, land) }) };
  },
  async more(get, sheet, place) {
    const world = sheet.startsWith("indie_") ? (await tree(get)).find((w) => w.levels.some((l) => l.id === sheet))?.id ?? sheet : sheet;
    const { info } = await ask<{ info: { desc: string; defaultDesc: string; pic: string } }>(get, `pin-${place.id}`, `mark/info?markId=${encodeURIComponent(place.id)}&mapId=${encodeURIComponent(world)}`, 30);
    return { text: (info.desc || info.defaultDesc).trim() || undefined, picture: info.pic.startsWith("https://") ? info.pic : undefined };
  },
};
export default source;
