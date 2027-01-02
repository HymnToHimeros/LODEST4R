import type { Look, PictureSource } from "../../app/core/pictures";
import { markOf } from "../names/mark";
import { ELEMENTS, NAMES, SLOTS, WEAPONS } from "./words";

// Enka.Network offers the game's pictures by the name of their file, and lists which file belongs to what.
// Materials aren't on its lists. Project Amber's list has them, with the same file names.
// The large portraits come from the game's own website, where faces are four times as large as in the wish artwork.
// Only names of files are asked for. Nothing about the person goes along.

const UI = "https://enka.network/ui";
const THINGS = "https://gi.yatta.moe/api/v2/en/material";
const plain = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
/** The lists write "/ui/Name.png", "Name.png" or "Name". Anything else is left alone. */
const file = (s?: string) => { const m = s?.match(/^(?:\/ui\/)?([\w-]+?)(?:\.png)?$/); return m ? `${UI}/${m[1]}.png` : undefined; };

// Enka lacks the icons of many materials from the newer regions, and Project Amber has them all.
const thing = (s?: string) => file(s)?.replace(UI, "https://gi.yatta.moe/assets/UI");

// Nanoka has the icons of the elements and the weapon types.
const NANOKA = "https://static.nanoka.cc/assets/gi";
const SIGNS = {
  ...Object.fromEntries(Object.values(ELEMENTS).map((e) => [e, `${NANOKA}/${e}.webp`])),
  ...Object.fromEntries(Object.entries(WEAPONS).map(([file, name]) => [name, `${NANOKA}/${file}.webp`])),
  resin: `${NANOKA}/UI_ItemIcon_210.webp`, primogems: `${NANOKA}/UI_ItemIcon_201.webp`, intertwined: `${NANOKA}/UI_ItemIcon_223.webp`, acquaint: `${NANOKA}/UI_ItemIcon_224.webp`,
};

/** The list's own sorting is finer than anybody needs, so a few of its groups share a folder. The first word that fits decides. */
const KINDS: [name: string, types: RegExp][] = [
  ["Character levels", /^characterEXP|^characterLevelUp|^characterAscension/], ["Talents", /^characterTalent/], ["Weapon materials", /^weapon/], ["Dropped by enemies", /^characterandWeapon/],
  ["Local specialties", /^localSpecialty/], ["Wishes and money", /Currency$|Voucher$|ishingItem$/], ["Food and potions", /^cooking|^potion/], ["Resin and other helpers", /^consumable|^challengeResult/],
  ["Ores and wood", /^material|^forging/], ["Oculi and sigils", /^adventureItem|^cityStates/], ["Gadgets", /^gadget|^windGlider/],
];

/** Everybody on the game's website, whatever region they are from. "407_1" is the large portrait. */
const WEBSITE = "https://sg-public-api-static.hoyoverse.com/content_v2_user/app/a1b1f9d3315447cc/getContentList?iPageSize=300&iPage=1&sLangKey=en-us&iChanId=407";
export function portraits(text: string): Map<string, string> {
  const all = new Map<string, string>();
  for (const { sTitle, sExt } of (JSON.parse(text) as { data?: { list?: { sTitle?: string; sExt?: string }[] } }).data?.list ?? []) try {
    const url = (JSON.parse(sExt ?? "{}") as Record<string, { url?: string }[] | undefined>)["407_1"]?.[0]?.url;
    if (sTitle && url?.startsWith("https://fastcdn.hoyoverse.com/")) all.set(plain(sTitle), url);
  } catch { /* One that can't be read. The wish artwork stands in. */ }
  return all;
}

interface Who { Element: string; WeaponType?: string; QualityType?: string; NameTextMapHash: number | string; SideIconName?: string; SkillOrder?: number[]; Skills?: Record<string, string>; Consts?: string[] }
interface Lists {
  who: Record<string, Who>;
  names: Record<string, string>;
  gear: Record<string, { NameTextMapHash: number | string; Icon: string }>;
  pieces: { Items: Record<string, { EquipType: number; Icon: string; SetId: number }>; Sets: Record<string, { Name: string }> };
  things: Record<string, { name?: string; icon?: string; type?: string }>;
  large?: Map<string, string>;
}

/** The word in the file name of a weapon says what kind it is. */
const SHAPES: Record<string, string> = { Sword: "Sword", Claymore: "Claymore", Pole: "Polearm", Catalyst: "Catalyst", Bow: "Bow" };

export function find({ who, names, gear, pieces, things, large = new Map() }: Lists) {
  // The website sometimes gives a longer name, such as "Columbina Hyposelenia".
  const portrait = (name: string) => large.get(plain(name)) ?? (name.length > 5 ? [...large].find(([k]) => k.startsWith(plain(name)))?.[1] : undefined);
  const people = new Map<string, Look>(), everyone = new Set<string>();
  for (const [key, w] of Object.entries(who)) {
    const name = names[String(w.NameTextMapHash)];
    const id = w.SideIconName?.match(/UI_AvatarIcon_Side_(\w+)/)?.[1];
    if (!name || !id) continue;
    const look: Look = {
      art: portrait(name) ?? `${UI}/UI_Gacha_AvatarImg_${id}.png`, face: `${UI}/UI_AvatarIcon_${id}.png`,
      skills: (w.SkillOrder ?? []).map((s) => file(w.Skills?.[s]) ?? ""), ranks: (w.Consts ?? []).map((c) => file(c) ?? ""),
      rarity: w.QualityType?.startsWith("QUALITY_ORANGE") ? 5 : 4, element: ELEMENTS[w.Element], kind: WEAPONS[w.WeaponType ?? ""],
    };
    // Some share a name, so the number is tried first.
    everyone.add(name);
    for (const k of [key, plain(name)]) if (!people.has(k)) people.set(k, look);
  }
  const weapons = new Map(Object.values(gear).map((g) => [plain(names[String(g.NameTextMapHash)] ?? ""), file(g.Icon)]));
  const order = Object.keys(SLOTS);
  const worn = new Map(Object.values(pieces.Items).map((p) => [`${plain(names[pieces.Sets[p.SetId]?.Name ?? ""] ?? "")}/${plain(SLOTS[order[p.EquipType]!] ?? "")}`, file(p.Icon)]));
  const stuff = new Map(Object.values(things).map((t) => [plain(t.name ?? ""), thing(t.icon)]));
  const sorted = new Map(Object.values(things).map((t) => [plain(t.name ?? ""), KINDS.find(([, types]) => types.test(t.type ?? ""))?.[0]]));
  return {
    everyone: [...everyone],
    kinds: KINDS.map(([name]) => name),
    kind: (name: string) => sorted.get(plain(name)),
    gearKind: (name: string) => SHAPES[weapons.get(plain(name))?.match(/UI_EquipIcon_([A-Za-z]+)_/)?.[1] ?? ""],
    person: (name: string, id = "") => people.get(id.match(/\d{5,}/)?.[0] ?? "") ?? people.get(plain(name)),
    gear: (name: string) => weapons.get(plain(name)),
    gearArt: (name: string) => weapons.get(plain(name))?.replace("/UI_EquipIcon_", "/UI_Gacha_EquipIcon_"),
    piece: (set: string, slot: string) => worn.get(`${plain(set)}/${plain(slot)}`),
    thing: (name: string) => stuff.get(plain(name)),
  };
}

const source: PictureSource = {
  packId: "genshin",
  signs: SIGNS,
  async load(get) {
    const list = async (name: string) => JSON.parse(await get(`enka-${name}.json`, `${NAMES}/${name}.json`, 3));
    const [mark, who, words, gear, pieces, things, large] = await Promise.all([
      markOf(get, 1517783697), list("avatars"), list("locs"), list("weapons"), list("relics"),
      // Without the materials everything else still has its picture.
      get("amber-materials.json", THINGS, 7).then((t) => JSON.parse(t).data.items, () => ({})),
      get("website-characters.json", WEBSITE, 3).then(portraits).catch(() => new Map<string, string>()),
    ]);
    return { ...find({ who, names: words.en, gear, pieces, things, large }), signs: mark };
  },
};
export default source;
