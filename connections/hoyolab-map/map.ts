import { sure, type Get, type MapData, type MapSource } from "../../app/map/source";
import { atlas, type Anchor } from "./borders";

// HoYoLAB's own interactive map of Teyvat. It answers without a login.

const API = "https://sg-public-api.hoyolab.com/common/map_user/ys_obc";
const PICTURES = "https://act-webstatic.hoyoverse.com/map_manage/map";
const ASK = "app_sn=ys_obc&lang=en-us";

const SIGNS = {
  statue: "M12 2.5c3 3 3 6 1.500 8.500L16 21H8l2.500-10C9 8.500 9 5.500 12 2.500Z",
  waypoint: "M12 2.5 15 12 12 21.5 9 12ZM5 9.5 2.5 12 5 14.5M19 9.5 21.5 12 19 14.5",
  domain: "M5 21V11a7 7 0 0 1 14 0v10ZM9 21v-9a3 3 0 0 1 6 0v9",
  chest: "M4 11V8.5C4 6 6 5 8 5h8c2 0 4 1 4 3.5V11M4 11h16v8H4ZM10.5 11v3.5h3V11",
  oculus: "M12 3c4.5 3.6 6.5 6.5 6.5 9.5S16 20 12 21c-4-1-6.5-5.5-6.5-8.5S7.500 6.600 12 3ZM12 9.5a3 3 0 1 0 .01 0Z",
  puzzle: "M12 3 21 12 12 21 3 12ZM12 8 16 12 12 16 8 12Z",
  dot: "M12 7a5 5 0 1 0 .01 0Z",
};

const WAYPOINTS: Record<number, string> = { 2: SIGNS.statue, 3: SIGNS.waypoint, 154: SIGNS.domain };
const OCULI = [5, 6, 194, 403, 508, 626, 694, 833];
const FAMILY = { waypoints: 1, special: 4, chests: 13, experience: 51, puzzles: 186 };

interface Label { id: number; name: string; icon: string; children: Label[] }
interface Point { id: number; label_id: number; x_pos: number; y_pos: number; area_id: number }

const tidy = (s: string) => s.replace(/\s+/g, " ").trim();

const ask = <T>(get: Get, name: string, url: string, days: number): Promise<T> => sure(get, name, url, days, (text) => {
  const answer = JSON.parse(text) as { retcode: number; message: string; data: T | null };
  if (answer.retcode !== 0 || !answer.data) throw new Error(`HoYoLAB's map answered: ${answer.message}`);
  return answer.data;
});

export function read(tree: Label[], points: Point[], anchors: Anchor[]): Pick<MapData, "kinds" | "areas" | "places"> {
  const kinds: MapData["kinds"] = tree.flatMap((g) => g.children.map((k) => {
    const oculus = OCULI.includes(k.id);
    const counts = oculus || k.id in WAYPOINTS || g.id === FAMILY.chests || g.id === FAMILY.puzzles;
    return {
      id: String(k.id), name: tidy(k.name), group: tidy(g.name),
      sign: WAYPOINTS[k.id] ?? (oculus ? SIGNS.oculus : g.id === FAMILY.chests ? SIGNS.chest : g.id === FAMILY.puzzles ? SIGNS.puzzle : SIGNS.dot),
      // The kinds everyone looks for wear LODEST4R's own signs. The other few hundred need their pictures to be told apart.
      ...(k.icon && !(k.id in WAYPOINTS) && !oculus && g.id !== FAMILY.chests && { icon: k.icon }),
      once: counts || g.id === FAMILY.special || g.id === FAMILY.experience || g.id === FAMILY.waypoints,
      // Hundreds of kinds of puzzles would bury everything else.
      counts, first: k.id in WAYPOINTS || oculus || g.id === FAMILY.chests, ...(k.id in WAYPOINTS && { landmark: true }),
    };
  }));
  const names = new Map(kinds.map((k) => [k.id, k.name]));
  const { areas, homeOf } = atlas(anchors, new Set(points.map((p) => String(p.area_id))));
  const places = points.filter((p) => names.has(String(p.label_id))).map((p) => ({
    id: String(p.id), kind: String(p.label_id), name: names.get(String(p.label_id))!, x: p.x_pos, y: p.y_pos, ...homeOf(String(p.area_id), p.x_pos, p.y_pos),
  }));
  return { kinds, places, areas };
}

const look: MapSource["look"] = {
  sheet: "2",
  halved: 3,
  part: { left: 0.05, top: 0.08, right: 0.95, bottom: 0.92 },
  smallest: 2.8e-4,
  largest: 3.4e-3,
  signs: {
    words: ["Common Chest", "Exquisite Chest", "Precious Chest", "Luxurious Chest", "Remarkable Chest"],
    // Tried with Windows' text reader on 21 players' pictures of a chest's name: all 21 read.
    part: { left: 0.6, top: 0.36, right: 0.82, bottom: 0.7 },
    // "Obtained" stands above the list of what a chest gave, seen on players' own pictures.
    proof: ["Obtained", "Adventure EXP", "Primogem"],
    // Measured on three screenshots from other projects. All three fit best at the same size.
    small: { x: 0.1565, y: 0.115, radius: 0.0867, scale: 5.45e-4 },
  },
};

const source: MapSource = {
  look,
  packId: "genshin",
  website: "HoYoLAB's official map",
  closed: [`${API}/`],
  words: { find: "Windwheel", quick: ["Come back here", "Chest", "Puzzle", "Oculus", "Something odd"], counts: "Waypoints, chests, oculi and puzzles" },
  sheets: [
    { id: "2", name: "Teyvat" },
    { id: "7", name: "Enkanomiya" },
    { id: "9", name: "The Chasm: Underground Mines" },
    { id: "34", name: "Sea of Bygone Eras" },
    { id: "36", name: "Ancient Sacred Mountain" },
    { id: "37", name: "Temple of Space" },
    { id: "40", name: "Frost Moon" },
  ],
  async load(get, sheet) {
    const q = `map_id=${sheet}&${ASK}`;
    const [labels, list, info, named] = await Promise.all([
      ask<{ tree: Label[] }>(get, `labels-${sheet}.json`, `${API}/v2/map/label/tree?${q}`, 7),
      ask<{ point_list: Point[] }>(get, `pins-${sheet}.json`, `${API}/v3/map/point/list?${q}`, 7),
      ask<{ info: { detail_v2: { total_size: [number, number]; origin: [number, number]; map_version: string; min_zoom: number } } }>(get, `picture-${sheet}.json`, `${API}/v1/map/info?${q}`, 7),
      ask<{ list: Anchor[] }>(get, `areas-${sheet}.json`, `${API}/v1/map/map_anchor/list?${q}`, 7),
    ]);
    const d = info.info.detail_v2;
    if (!/^\w+$/.test(d.map_version)) throw new Error("HoYoLAB's map changed, so its pictures can't be found.");
    return {
      ...read(labels.tree, list.point_list, named.list),
      picture: {
        width: d.total_size[0], height: d.total_size[1], x: -d.origin[0], y: -d.origin[1], tile: 256, halvings: -d.min_zoom,
        at: (halved, column, row) => `${PICTURES}/${sheet}/${d.map_version}/${column}_${row}_${halved ? `N${halved}` : "P0"}.webp`,
      },
    };
  },
  async more(get, sheet, place) {
    const { info } = await ask<{ info: { content: string; img: string } }>(get, `pin-${sheet}-${place.id}.json`, `${API}/v1/map/point/info?map_id=${sheet}&point_id=${encodeURIComponent(place.id)}&${ASK}`, 30);
    return { text: tidy(info.content ?? "") || undefined, picture: info.img?.startsWith("https://") ? info.img : undefined };
  },
};
export default source;
