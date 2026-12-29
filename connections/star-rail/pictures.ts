import type { Look, PictureSource } from "../../app/core/pictures";
import { plainName } from "../../app/core/state";
import { markOf } from "../names/mark";
import { elementOf, ENKA_LIST, nameOf, pathOf, slotOf, traceOf } from "./words";

// Enka.Network lists which picture belongs to what, and has the small ones. Nanoka has the artwork, much lighter than
// Enka's, and the materials. Only names of files are asked for. Nothing about the person goes along.

const ENKA = "https://enka.network";
const NANOKA = "https://static.nanoka.cc";
const TYPES = ["HEAD", "HAND", "BODY", "FOOT", "NECK", "OBJECT"];
/** The lists write "/ui/hsr/Folder/Name.png". Anything else is left alone. */
const file = (s?: string) => (s && /^\/ui\/hsr\/[\w/]+\.png$/.test(s) ? ENKA + s : undefined);
const thing = (s?: string) => { const m = s?.match(/ItemFigures\/(\w+)\.png$/); return m ? `${NANOKA}/assets/hsr/itemfigures/${m[1]!.toLowerCase()}.webp` : undefined; };

const item = (id: number) => `${NANOKA}/assets/hsr/itemfigures/${id}.webp`;
const SIGNS = {
  ...Object.fromEntries(["Physical", "Fire", "Ice", "Thunder", "Wind", "Quantum", "Imaginary"].map((e) => [elementOf(e), `https://raw.githubusercontent.com/Mar-7th/StarRailRes/master/icon/element/${e}.png`])),
  ...Object.fromEntries(["Warrior", "Rogue", "Mage", "Shaman", "Warlock", "Knight", "Priest", "Memory", "Elation"].map((p) => [pathOf(p), `${NANOKA}/assets/hsr/pathicon/${p.toLowerCase()}.webp`])),
  power: item(11), reserve: item(12), jade: item(900001), "special-pass": item(102), pass: item(101),
};

export interface Lists {
  who: Record<string, { AvatarName: { Hash: string }; Rarity: number; Element: string; AvatarBaseType: string; AvatarSideIconPath?: string; RankIDList?: number[] }>;
  names: Record<string, string>;
  cones: Record<string, { EquipmentName: { Hash: string }; AvatarBaseType?: string }>;
  pieces: { Items: Record<string, { Type: string; Icon: string; SetID: number }>; Sets: Record<string, { Name: string }> };
  skills: Record<string, { IconPath: string }>;
  ranks: Record<string, { IconPath: string }>;
  things: Record<string, { item_name: string; item_figure_icon_path?: string; item_sub_type?: string }>;
}

/** The game's own sorting, with a few groups put together. */
const KINDS: [name: string, types: string][] = [
  ["Character levels", "AvatarExp"], ["Light Cone levels", "EquipmentExp"], ["Relic levels", "RelicExp"], ["Traces", "TracePath WeeklyMonsterDrop"], ["Dropped by enemies", "CommonMonsterDrop"], ["Ascension and Eidolons", "AvatarRank"],
  ["Money and passes", "Virtual"], ["Fuel and shop goods", "Material Fiat Gift FindChest"], ["Ingredients", "ComposeMaterial"], ["Food", "Food"], ["Recipes", "Formula"],
];

export function find({ who, names, cones, pieces, skills, ranks, things }: Lists) {
  const traces = new Map<string, Record<string, string>>();
  for (const [id, s] of Object.entries(skills)) {
    const name = traceOf(id)?.[0];
    const icon = file(s.IconPath);
    const whose = id.slice(0, 4);
    if (name && icon) traces.set(whose, { ...traces.get(whose), [name]: icon });
  }
  const people = new Map<string, Look>(), everyone = new Set<string>();
  for (const [id, w] of Object.entries(who)) {
    const path = pathOf(w.AvatarBaseType);
    const look: Look = {
      art: `${NANOKA}/assets/hsr/avatardrawcard/${id}.webp`, card: `${NANOKA}/assets/hsr/avatarshopicon/${id}.webp`, face: `${NANOKA}/assets/hsr/avatarshopicon/${id}.webp`,
      skills: [], named: traces.get(id) ?? {}, ranks: (w.RankIDList ?? []).map((r) => file(ranks[r]?.IconPath) ?? ""), rarity: w.Rarity, element: elementOf(w.Element), kind: path,
    };
    const called = nameOf(id, names[w.AvatarName.Hash] ?? "", path), name = plainName(called);
    if (called) everyone.add(called);
    // The hero is listed twice under each path, once for each look.
    for (const k of [id, name]) if (k && !people.has(k)) people.set(k, look);
  }
  const weapons = new Map(Object.entries(cones).map(([id, c]) => [plainName(names[c.EquipmentName.Hash] ?? ""), `${ENKA}/ui/hsr/SpriteOutput/ItemIcon/LightConeIcons/${id}.png`]));
  const worn = new Map(Object.values(pieces.Items).map((p) => [`${plainName(names[pieces.Sets[p.SetID]?.Name ?? ""] ?? "")}/${slotOf(TYPES.indexOf(p.Type) + 1)}`, file(p.Icon)]));
  const stuff = new Map<string, string>();
  for (const t of Object.values(things)) {
    const k = plainName(t.item_name);
    const pic = thing(t.item_figure_icon_path);
    if (k && pic && !stuff.has(k)) stuff.set(k, pic);
  }
  const sorted = new Map(Object.values(things).map((t) => [plainName(t.item_name), KINDS.find(([, types]) => types.split(" ").includes(t.item_sub_type ?? ""))?.[0]]));
  const cone = new Map(Object.values(cones).flatMap((c) => (c.AvatarBaseType ? [[plainName(names[c.EquipmentName.Hash] ?? ""), pathOf(c.AvatarBaseType)] as const] : [])));
  return {
    everyone: [...everyone],
    kinds: KINDS.map(([name]) => name),
    kind: (name: string) => sorted.get(plainName(name)),
    gearKind: (name: string) => cone.get(plainName(name)),
    person: (name: string, id = "") => people.get(id) ?? people.get(plainName(name)),
    gear: (name: string) => weapons.get(plainName(name)),
    gearArt: (name: string) => { const id = weapons.get(plainName(name))?.match(/(\d+)\.png$/)?.[1]; return id && `${NANOKA}/assets/hsr/lightconemaxfigures/${id}.webp`; },
    piece: (set: string, slot: string) => worn.get(`${plainName(set)}/${slot}`),
    thing: (name: string) => stuff.get(plainName(name)),
  };
}

const source: PictureSource = {
  packId: "star-rail",
  signs: SIGNS,
  async load(get) {
    const list = async (name: string) => JSON.parse(await get(`enka-star-rail-${name}.json`, `${ENKA_LIST}/${name}.json`, 3));
    const materials = async () => {
      const live = JSON.parse(await get("nanoka-manifest.json", `${NANOKA}/manifest.json`, 1)).hsr.live as string;
      if (!/^[\w.-]+$/.test(live)) throw new Error("No live version.");
      return JSON.parse(await get("nanoka-star-rail-items.json", `${NANOKA}/hsr/${live}/en/item.json`, 7)) as Lists["things"];
    };
    const [mark, who, words, cones, pieces, skills, ranks, things] = await Promise.all([
      markOf(get, 1599719154), list("avatars"), list("hsr"), list("weapons"), list("relics"), list("skills"), list("ranks"),
      // Without the materials everything else still has its picture.
      materials().catch(() => ({})),
    ]);
    return { ...find({ who, names: words.en, cones, pieces, skills, ranks, things }), signs: mark };
  },
};
export default source;
