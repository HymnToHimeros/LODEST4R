import { sure, type Get, type MapData, type MapSource, type Picture } from "../../app/map/source";
import type { Place, Sheet } from "../../design/map/types";

// HoYoLAB's own interactive map of the Star Rail worlds. It answers without a login. Every storey and every hidden room is a map of its own.

const API = "https://sg-act-public-api-static.hoyolab.com/common/srmap/sr_map/v1/map";
const PAGE = "https://act.hoyolab.com/sr/app/interactive-map";

const SIGNS = {
  chest: "M4 11V8.500C4 6 6 5 8 5h8c2 0 4 1 4 3.500V11M4 11h16v8H4ZM10.500 11v3.500h3V11",
  puzzle: "M12 3 21 12 12 21 3 12ZM12 8 16 12 12 16 8 12Z",
  anchor: "M12 2.500 15 12 12 21.500 9 12ZM5 9.500 2.500 12 5 14.500M19 9.500 21.500 12 19 14.500",
  door: "M6 21V4h9v17M15 6l4 2v13M11.500 12v1.500",
  critter: "M12 4c4 0 7 3.500 7 8s-3 8-7 8-7-3.500-7-8 3-8 7-8ZM9.500 11v1M14.500 11v1M10 15.500c1.300 1 2.700 1 4 0",
  page: "M6 4h9l3 3v13H6ZM9 10h6M9 13.500h6M9 17h3",
  dot: "M12 7a5 5 0 1 0 .01 0Z",
};
/** The website's families, by its own number. The first four are treasures. */
const FAMILY = { treasure: [16, 656, 657, 658], puzzles: 658, texts: 1, events: 394 };
const ANCHOR = 24;
/** The little ones a world hides: birds, nymphs and wispae. */
const CRITTERS = [447, 673, 839];
/** A door to another map. */
const DOORS = [836, 680, 463, 545, 548];

interface Node { id: number; name: string; node_type: number; is_hide?: boolean; related_id?: string; children: Node[] }
interface Label { id: number; name: string; icon: string; children: Label[] }
interface Point { id: number; label_id: number; x_pos: number; y_pos: number; related_jump_id: string }

const tidy = (s: string) => s.replace(/\s+/g, " ").trim();

/** The website only answers when it is told which version of its own page is asking. The page says so itself, so that is read first. */
const LAST_SEEN = "de16a09fca4e0ab89acf69fe0c12514f";
let version: Promise<string> | undefined;
async function lookUp(get: Get, days: number): Promise<string> {
  try {
    const program = /bundle_\w+\.js/.exec(await get("star-rail-map-page.html", `${PAGE}/index.html`, days))![0];
    return /app_version:"(\w+)"/.exec(await get(`star-rail-map-${program.replace("_", "-")}`, `${PAGE}/${program}`, 30))?.[1] ?? LAST_SEEN;
  } catch {
    return LAST_SEEN;
  }
}

async function ask<T>(get: Get, name: string, what: string, map: string, days: number, more = ""): Promise<T> {
  const once = (v: string, days: number) => sure(get, `star-rail-map-${name}.json`, `${API}/${what}?map_id=${map}&app_sn=sr_map&lang=en-us&app_version=${v}${more}`, days, (text) => {
    const answer = JSON.parse(text) as { retcode: number; message: string; data: T | null };
    if (answer.retcode !== 0 || !answer.data) throw new Error(`HoYoLAB's Star Rail map answered: ${answer.message}`);
    return answer.data;
  });
  const was = await (version ??= lookUp(get, 1));
  try { return await once(was, days); } catch (e) {
    // The page may have changed since it was read. Whoever notices first looks again for all.
    if ((await version) === was) version = lookUp(get, 0);
    const now = await version;
    if (now === was) throw e;
    return once(now, 0);
  }
}
const tree = async (get: Get) => (await ask<{ tree: Node[] }>(get, "worlds", "tree", "0", 7)).tree;

/** Every storey of every place, and every hidden room under the place it belongs to. */
export function sheetsOf(worlds: Node[]): Sheet[] {
  const zones = new Map(worlds.flatMap((w) => w.children.map((z) => [String(z.id), tidy(z.name)])));
  const seen = new Set<string>();
  return worlds.flatMap((w) => {
    const rooms = new Map<string, number>();
    return w.children.flatMap((z) => z.children.map((f): Sheet => {
      const world = tidy(w.name);
      const hidden = Boolean(z.is_hide || f.is_hide);
      let name = tidy(z.name);
      if (hidden && (!name || name === "Special Room")) {
        const home = zones.get(z.related_id ?? "") || world;
        const n = (rooms.get(home) ?? 0) + 1;
        rooms.set(home, n);
        name = `${home}, room ${n}`;
      }
      const floor = z.children.length > 1 ? tidy(f.name) || String(z.children.indexOf(f) + 1) : "";
      // Two maps with the same name would be counted as one.
      if (seen.has(`${name} ${floor}`)) name += `, ${world}`;
      for (let n = 2, base = name; seen.has(`${name} ${floor}`); n++) name = `${base} (${n})`;
      seen.add(`${name} ${floor}`);
      return { id: String(f.id), name, group: hidden ? `${world}, hidden rooms` : world, ...(hidden && { world }), ...(floor && { floor }) };
    }));
  // The train has next to nothing to find, so it comes after the worlds, and the hidden rooms after everything.
  }).sort((a, b) => Number(isRoom(a)) - Number(isRoom(b)) || Number(a.group === "Astral Express") - Number(b.group === "Astral Express"));
}
const isRoom = (s: Sheet) => s.group!.endsWith(", hidden rooms");

export function read(sheet: { id: string; name: string }, families: Label[], points: Point[]): Pick<MapData, "kinds" | "areas" | "places"> {
  const here = new Set(points.map((p) => p.label_id));
  const kinds: MapData["kinds"] = families.flatMap((f) => f.children.filter((k) => here.has(k.id)).map((k) => {
    const treasure = FAMILY.treasure.includes(f.id);
    const critter = CRITTERS.includes(k.id);
    const door = DOORS.includes(k.id);
    const sign = k.id === ANCHOR ? SIGNS.anchor : door ? SIGNS.door : critter ? SIGNS.critter : f.id === FAMILY.puzzles ? SIGNS.puzzle : treasure ? SIGNS.chest : f.id === FAMILY.texts ? SIGNS.page : undefined;
    return {
      id: String(k.id), name: tidy(k.name) || "Something without a name", group: tidy(f.name), sign: sign ?? SIGNS.dot, ...(!sign && k.icon && { icon: k.icon }),
      once: treasure || critter || k.id === ANCHOR || f.id === FAMILY.texts,
      counts: treasure || critter, first: treasure || critter || door || k.id === ANCHOR, ...((k.id === ANCHOR || door) && { landmark: true }),
    };
  }));
  const names = new Map(kinds.map((k) => [k.id, k.name]));
  const places = points.filter((p) => names.has(String(p.label_id))).map((p): Place => ({
    id: String(p.id), kind: String(p.label_id), name: names.get(String(p.label_id))!, area: sheet.id, x: p.x_pos, y: p.y_pos,
    ...(Number(p.related_jump_id) > 0 && { leads: p.related_jump_id }),
  }));
  return { kinds, places, areas: [{ id: sheet.id, name: sheet.name }] };
}

/** Wider pictures than this are fetched smaller. Full size, the largest would need 128 MB of memory for lines that look the same. */
const WIDEST = 4096;
export function pictureOf(detail: string): Picture | undefined {
  const { slices, origin, total_size, padding } = JSON.parse(detail || "{}") as { slices?: { url: string }[][]; origin?: [number, number]; total_size?: [number, number]; padding?: [number, number] };
  const url = slices?.[0]?.[0]?.url;
  if (!url?.startsWith("https://") || !origin || !total_size) return undefined;
  const [width, height] = total_size;
  return {
    width, height, x: -origin[0], y: -origin[1], whole: true, tile: Math.max(width, height), halvings: 0, ...(padding && { margin: padding }),
    at: () => `${url}?x-oss-process=image/resize,w_${Math.min(width, WIDEST)}/format,webp`,
  };
}

const nameOf = (s?: Sheet) => (s ? (s.floor ? `${s.name}, ${s.floor}` : s.name) : "This map");

const source: MapSource = {
  packId: "star-rail",
  website: "HoYoLAB's official map",
  closed: [`${API}/`],
  note: "Each storey and each hidden room is a map of its own. Press a door to see where it leads.",
  words: { find: "Precious", quick: ["Come back here", "Treasure", "Puzzle", "Something odd"], counts: "Treasures, puzzles, and the birds, nymphs and wispae", landmark: "Space Anchor", opens: "treasure" },
  sheets: async (get) => sheetsOf(await tree(get)),
  async count(get, sheet) {
    const [worlds, labels, list] = await Promise.all([
      tree(get),
      // One list of kinds is good for every map.
      ask<{ tree: Label[] }>(get, "kinds", "label/tree", "38", 7),
      ask<{ point_list: Point[] }>(get, `pins-${sheet}`, "point/list", sheet, 7),
    ]);
    return read({ id: sheet, name: nameOf(sheetsOf(worlds).find((s) => s.id === sheet)) }, labels.tree, list.point_list ?? []);
  },
  async load(get, sheet) {
    const [d, { info }] = await Promise.all([source.count!(get, sheet), ask<{ info: { detail: string } }>(get, `picture-${sheet}`, "info", sheet, 7)]);
    const picture = pictureOf(info.detail);
    return { ...d, ...(picture && { picture }) };
  },
  async more(get, sheet, place) {
    const { info } = await ask<{ info: { content: string; img: string } }>(get, `pin-${place.id}`, "point/info", sheet, 30, `&point_id=${encodeURIComponent(place.id)}`);
    return { text: tidy(info.content ?? "") || undefined, picture: info.img?.startsWith("https://") ? info.img : undefined };
  },
};
export default source;
