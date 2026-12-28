import type { Look, PictureSource } from "../../app/core/pictures";
import { markOf } from "../names/mark";
import { ELEMENTS, HOST, open, picture, WEAPONS, type Entry, type List } from "./tables";

// Nanoka offers the pictures of Wuthering Waves by their place in the game's files, and its lists say which one belongs to what.

const plain = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
const FILES = `https://${HOST}/assets/ww`;
const item = (id: string) => `${FILES}/UIResources/Common/Image/IconA/T_IconA_${id}_UI.webp`;
const SIGNS = {
  ...Object.fromEntries(["Ice", "Fire", "Thunder", "Wind", "Light", "Dark"].map((f, i) => [ELEMENTS[i + 1]!, `${FILES}/Static/T_IconElement${f}.webp`])),
  waveplates: item("yml"), crystals: item("yml_02"), astrite: item("zcpq"), radiant: item("jzmy"), forging: item("jzmy_01"), lustrous: item("qpmy"),
};

type Person = Entry & { background?: string; rank?: number; element?: number; weapon?: number };
export interface Lists { people: List<Person>; weapons: List; echoes: List; items: List; sets: List<{ icon?: string; name?: { en?: string } }> }

export function find({ people, weapons, echoes, items, sets }: Lists) {
  const looks = new Map<string, Look>();
  for (const p of Object.values(people)) {
    const art = picture(p.background), face = picture(p.icon);
    if (!p.en || !art || !face || looks.has(plain(p.en))) continue;
    looks.set(plain(p.en), { art, face, skills: [], ranks: [], rarity: p.rank ?? 0, element: ELEMENTS[p.element ?? 0], kind: WEAPONS[p.weapon ?? 0] });
  }
  const byName = (...lists: { name?: string; icon?: string }[][]) => {
    const all = new Map<string, string>();
    for (const x of lists.flat()) { const pic = picture(x.icon); if (x.name && pic && !all.has(plain(x.name))) all.set(plain(x.name), pic); }
    return (name: string) => all.get(plain(name));
  };
  const named = (l: List) => Object.values(l).map((x) => ({ name: x.en ?? x.name, icon: x.icon }));
  const set = byName(Object.values(sets).map((s) => ({ name: s.name?.en, icon: s.icon })));
  return { person: (name: string) => looks.get(plain(name)), gear: byName(named(weapons)), piece: (name: string) => set(name), thing: byName(named(echoes), named(items)) };
}

const source: PictureSource = {
  packId: "wuthering-waves",
  signs: SIGNS,
  async load(get) {
    const read = await open(get);
    const [mark, people, weapons, echoes, items, sets] = await Promise.all([markOf(get, 6475033368), read<Lists["people"]>("character"), read<List>("weapon"), read<List>("echo"), read<List>("en/item"), read<Lists["sets"]>("sonata")]);
    return { ...find({ people, weapons, echoes, items, sets }), signs: mark };
  },
};
export default source;
