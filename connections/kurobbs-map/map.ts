import { sure, type Get, type MapData, type MapSource, type Picture } from "../../app/map/source";
import type { Place, Sheet } from "../../design/map/types";
import { open } from "../wuthering/tables";
import { AREAS, FAMILIES, KINDS, MAPS, REGIONS } from "./names";

// Kuro's own interactive map for Wuthering Waves, on its Chinese community website. It answers without a login.

const API = "https://api.kurobbs.com/map/core/config";
const FILES = "https://web-static.kurobbs.com/mcmap";
const ICONS = "https://web-static.kurobbs.com";
const WIKI = "https://wutheringwaves.fandom.com/api.php";
const MAIN = "8";

const SIGNS = {
  chest: "M4 11V8.500C4 6 6 5 8 5h8c2 0 4 1 4 3.500V11M4 11h16v8H4ZM10.500 11v3.500h3V11",
  casket: "M12 3 19 7.500v9L12 21l-7-4.500v-9ZM9 10v4M12 8.500v7M15 10v4",
  beacon: "M12 2.500 15 12 12 21.500 9 12ZM5 9.500 2.500 12 5 14.500M19 9.500 21.500 12 19 14.500",
  wave: "M3 12c2-5 4-5 6 0s4 5 6 0 4-5 6 0M7 18h10",
  puzzle: "M12 3 21 12 12 21 3 12ZM12 8 16 12 12 16 8 12Z",
  dot: "M12 7a5 5 0 1 0 .01 0Z",
};
const DRAWN: [RegExp, string][] = [[/奇藏箱$/, SIGNS.chest], [/^声匣/, SIGNS.casket], [/信标$/, SIGNS.beacon], [/^潮汐之遗/, SIGNS.wave]];
const FOUND = "收集物", EXPLORE = "探索";
/** The first two families only repeat where each character and weapon finds its materials. */
const LEFT_OUT = ["角色", "武器"];

interface Named { id: string; name: string; icon?: string }
interface Family { id: string; name: string; children: Named[] }
interface Spot { x: number; y: number }
interface Pins { id: string; location: (Spot & { id: string; countryId: number })[] }
interface Land { name: string; stateId: number; xPosition: number; yPosition: number; children?: Land[] | null }
interface Country { countryId: number; name: string; countrys: Land[] }
type English = (name: string) => string | undefined;

/** Spaces and dots differ between lists. */
const plain = (s: string) => s.replace(/[\s·・「」]/g, "").replace(/屛/g, "屏");

/** The website's numbers turned into dots of its picture. North is up, so down is minus. */
const DOTS = 1024 / 85_000;
const TILE = 1024;
const dot = (p: Spot): Spot => ({ x: p.x * DOTS + TILE, y: p.y * DOTS });

const files = <T>(get: Get, name: string, path: string, days: number): Promise<T> => sure(get, `kurobbs-map-${name}.json`, `${FILES}/${path}`, days, (t) => JSON.parse(t) as T);
const ask = <T>(get: Get, name: string, what: string): Promise<T> => sure((n, url, days) => get(n, url, days, true), `kurobbs-map-${name}.json`, `${API}/${what}`, 7, (text) => {
  const answer = JSON.parse(text) as { code: number; data: T | null };
  if (answer.code !== 200 || !answer.data) throw new Error(`Kuro's map answered with a problem (${answer.code}).`);
  return answer.data;
});
/** Which edition of the map is the newest. */
const edition = async (get: Get) => {
  const e = await ask<string>(get, "edition", "getMapResource");
  if (!/^\w+$/.test(e)) throw new Error("Kuro's map changed, so it can't be read.");
  return e;
};
const countries = async (get: Get, e: string) => files<Country[]>(get, `lands-${e.toLowerCase().slice(0, 12)}`, `country/${e}/country.json`, 30);

/** English names of places, from the pages of the game's wiki. Each page lists its own name in several languages. */
export function placeNames(pages: string[]): Map<string, string> {
  const names = new Map<string, string>();
  for (const page of pages) for (const p of (JSON.parse(page) as { query?: { pages?: { title: string; revisions?: { slots: { main: { content: string } } }[] }[] } }).query?.pages ?? []) {
    const zh = /\|\s*zhs\s*=[ \t]*([^\n|]+)/.exec(p.revisions?.[0]?.slots.main.content ?? "")?.[1]?.trim();
    if (zh) names.set(plain(zh), p.title.replace(/ \(\w+\)$/, ""));
  }
  return names;
}

async function wiki(get: Get): Promise<Map<string, string>> {
  const pages: string[] = [];
  try {
    for (const list of ["Regions", "Areas", "Locations"]) {
      let next = "";
      for (let n = 0; n < 12; n++) {
        const text = await get(`wuthering-places-${list.toLowerCase()}-${n}.json`, `${WIKI}?action=query&generator=categorymembers&gcmtitle=Category:${list}&gcmlimit=50&prop=revisions&rvprop=content&rvslots=main&format=json&formatversion=2${next}`, 30);
        const more = (JSON.parse(text) as { continue?: Record<string, string> }).continue;
        // Areas come last, so the name of a small place never takes that of a large one.
        pages.unshift(text);
        if (!more) break;
        next = `&${new URLSearchParams(more).toString()}`;
      }
    }
  } catch { /* Without the wiki the places keep their Chinese names. */ }
  return placeNames(pages);
}

/** English names of enemies and plants. */
async function things(get: Get): Promise<Map<string, string>> {
  const names = new Map<string, string>();
  try {
    const read = await open(get);
    const [zh, en, enemies] = await Promise.all([read<Record<string, { name?: string }>>("zh/item"), read<Record<string, { name?: string }>>("en/item"), read<Record<string, { zh?: string; en?: string }>>("monster")]);
    for (const [id, x] of Object.entries(zh)) if (x.name && en[id]?.name) names.set(plain(x.name), en[id].name);
    for (const m of Object.values(enemies)) if (m.zh && m.en) names.set(plain(m.zh), m.en);
  } catch { /* They keep their Chinese names then. */ }
  return names;
}

const known = (table: Record<string, string>, more: Map<string, string>): English => {
  const own = new Map(Object.entries(table).map(([zh, en]) => [plain(zh), en]));
  return (name) => own.get(plain(name)) ?? more.get(plain(name));
};

export function sheetsOf(ids: string[], lands: Country[], english: English): Sheet[] {
  const nameOf = (id: string) => {
    const inside = lands.flatMap((c) => c.countrys).filter((a) => String(a.stateId) === id);
    return MAPS[id] ?? (inside[0] ? english(inside[0].name) ?? inside[0].name : `Map ${id}`);
  };
  return [...ids].sort((a, b) => Number(b === MAIN) - Number(a === MAIN) || Number(a) - Number(b)).map((id) => ({ id, name: nameOf(id) }));
}

export function read(sheet: string, families: Family[], pins: Pins[], lands: Country[], place: English, thing: English): Pick<MapData, "kinds" | "areas" | "places"> {
  const counts = new Map(pins.map((p) => [p.id, p.location.length]));
  const seen = new Set<string>();
  const kinds: MapData["kinds"] = families.filter((f) => !LEFT_OUT.includes(f.name)).flatMap((f) => f.children.flatMap((k) => {
    if (!counts.get(k.id) || seen.has(k.id)) return [];
    seen.add(k.id);
    const sign = DRAWN.find(([name]) => name.test(k.name))?.[1] ?? (f.name === EXPLORE ? SIGNS.puzzle : undefined);
    const beacon = sign === SIGNS.beacon;
    const found = f.name === FOUND;
    return [{
      id: k.id, name: thing(k.name) ?? place(k.name) ?? k.name, group: FAMILIES[f.name] ?? f.name, sign: sign ?? SIGNS.dot,
      ...(!sign && k.icon && { icon: `${ICONS}/${k.icon}` }),
      once: found || f.name === EXPLORE, counts: found, first: found || beacon, ...(beacon && { landmark: true }),
    }];
  }));

  const areas: MapData["areas"] = [];
  const homes = new Map<number, { id: string; spots: (Spot & { id?: string })[] }[]>();
  // The website puts the newest land first, the game the oldest.
  for (const c of [...lands].reverse()) {
    const mine = c.countrys.filter((a) => String(a.stateId) === sheet);
    if (!mine.length) continue;
    const region = `region-${c.countryId}`;
    const regionName = REGIONS[c.countryId] ?? place(c.name) ?? c.name;
    areas.push({ id: region, name: regionName });
    homes.set(c.countryId, mine.map((a) => {
      const id = `${region} ${a.name}`;
      const name = place(a.name) ?? a.name;
      areas.push({ id, name, parent: region });
      const spots = (a.children ?? []).map((s) => {
        const at = { id: `${id} ${s.name}`, ...dot({ x: s.xPosition, y: s.yPosition }) };
        areas.push({ id: at.id, name: place(s.name) ?? s.name, parent: id, spot: true });
        return at;
      });
      return { id, spots: spots.length ? spots : [dot({ x: a.xPosition, y: a.yPosition })] };
    }));
  }
  const names = new Map(kinds.map((k) => [k.id, k.name]));
  const all = [...homes.values()].flat();
  const places = pins.filter((p) => names.has(p.id)).flatMap((k) => k.location.map((p): Place => {
    const at = dot(p);
    // The website has no borders, only the middle of each named place, so a pin goes to the nearest one.
    const near = (homes.get(p.countryId) ?? all).map((a) => {
      const [first] = a.spots.map((s) => ({ s, far: Math.hypot(s.x - at.x, s.y - at.y) })).sort((x, y) => x.far - y.far);
      return { id: a.id, spot: first!.s.id, far: first!.far };
    }).sort((x, y) => x.far - y.far);
    const home = near[0];
    // Where another area is almost as near, both must be complete before the pin counts as found.
    const others = near.slice(1).filter((a) => a.far < home!.far * 1.5 + 60).map((a) => a.id);
    return { id: p.id, kind: k.id, name: names.get(k.id)!, ...at, area: home?.id ?? "", ...(home?.spot && { spot: home.spot }), ...(others.length > 0 && { near: others }) };
  }));
  return { kinds, areas, places };
}

/** The squares the website has, by name: map, column and row, where rows count upwards. */
export function pictureOf(sheet: string, e: string, names: string[]): Picture | undefined {
  const have = new Set(names);
  const at = names.map((n) => n.split("_").slice(1).map(Number) as [number, number]);
  if (!at.length) return undefined;
  const [columns, rows] = [at.map(([c]) => c), at.map(([, r]) => -r)];
  const [left, top] = [Math.min(...columns), Math.min(...rows)];
  return {
    x: left * TILE, y: top * TILE, width: (Math.max(...columns) - left + 1) * TILE, height: (Math.max(...rows) - top + 1) * TILE, tile: TILE, halvings: 3, fixed: true, back: "#000",
    at: (halved, column, row) => {
      const name = `${sheet}_${column + left}_${-(row + top)}`;
      return have.has(name) ? `${FILES}/tiles/${e}/${sheet}/${name}.png?x-oss-process=image/resize,w_${TILE / 2 ** halved}/format,webp` : "";
    },
  };
}

const source: MapSource = {
  packId: "wuthering-waves",
  website: "Kuro's official map, with English names from Nanoka and the Wuthering Waves Wiki (CC BY-SA)",
  note: "The official map is in Chinese only. Whatever has no English name yet keeps its Chinese one. Which area a pin belongs to is estimated: it goes to the nearest named place.",
  words: { find: "Tidal Heritage", quick: ["Come back here", "Supply chest", "Puzzle", "Something odd"], counts: "Supply Chests, Sonance Caskets, Tidal Heritages and the rest of what is found once", landmark: "Resonance Beacon", opens: "chest" },
  async sheets(get) {
    const [e, ids, names] = await Promise.all([edition(get), ask<Record<string, string[]>>(get, "squares", "getMapIdList"), wiki(get)]);
    return sheetsOf(Object.keys(ids), await countries(get, e), known(AREAS, names));
  },
  async load(get, sheet) {
    const [e, squares, names, items] = await Promise.all([edition(get), ask<Record<string, string[]>>(get, "squares", "getMapIdList"), wiki(get), things(get)]);
    const [lands, families, pins] = await Promise.all([
      countries(get, e),
      files<Family[]>(get, `kinds-${sheet}-${e.toLowerCase().slice(0, 12)}`, `catalog/${e}/${sheet}/catalog.json`, 30),
      files<Pins[]>(get, `pins-${sheet}`, `position/${sheet}/position.json`, 7),
    ]);
    const picture = pictureOf(sheet, e, squares[sheet] ?? []);
    return { ...read(sheet, families, pins, lands, known(AREAS, names), known(KINDS, items)), ...(picture && { picture }) };
  },
};
export default source;
