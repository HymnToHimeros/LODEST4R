import type { Look, PictureSource } from "../../app/core/pictures";
import { markOf } from "../names/mark";
import { ELEMENTS, SPECIALTIES } from "../names/zenless";

// Nanoka offers Zenless' pictures by the name of their file, and its lists say which file belongs to what.
// Only the version that is live is read. Nothing about the person goes along.

const DATA = "https://static.nanoka.cc";
const plain = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
/** The lists write "IconRole01" or a long path ending in "IconCoin.png". */
const file = (s?: string) => { const m = s?.match(/(?:^|\/)([\w&' -]+)(?:\.png)?$/); return m ? `${DATA}/assets/zzz/${encodeURIComponent(m[1]!)}.webp` : undefined; };

const SIGNS = {
  ...Object.fromEntries([...Object.values(ELEMENTS), ...Object.values(SPECIALTIES)].map((n) => [n, `${DATA}/assets/zzz/Icon${n}.webp`])),
  ...Object.fromEntries(Object.entries({ battery: "IconStamina", polychromes: "IconCurrency", "master-tapes": "GachaTicket1", "encrypted-tapes": "GachaTicket2", boopons: "GachaTicket3" }).map(([id, name]) => [id, `${DATA}/assets/zzz/${name}.webp`])),
};

interface Lists {
  agents: Record<string, { en?: string; icon?: string; rank?: number; element?: number; type?: number }>;
  engines: Record<string, { en?: string; icon?: string; type?: number }>;
  sets: Record<string, { en?: { name?: string }; icon?: string }>;
  items: Record<string, { name?: string; icon?: string; class?: number }>;
  bangboo?: Record<string, { en?: string; icon?: string }>;
}

/** The game sorts its items by number. These are the ones worth a folder of their own. */
const KINDS: [name: string, classes: number[]][] = [["Agent levels", [12, 14]], ["Skill chips", [10]], ["W-Engine levels", [13, 16]], ["Bangboo", [8, 9, 17]], ["Money and tapes", [1, 2]], ["Gifts and boxes", [22, 51]], ["Coupons and keepsakes", [19, 20, 23]]];

export function find({ agents, engines, sets, items, bangboo = {} }: Lists) {
  const people = new Map<string, Look>(), everyone = new Set<string>();
  for (const [id, a] of Object.entries(agents)) {
    const art = file(a.icon), face = file(a.icon?.replace("IconRole", "IconRoleCircle"));
    if (!a.en || !art || !face) continue;
    // Its rank 4 is an S, which the app counts as 5. Mindscapes and skills have no small pictures of their own.
    const look: Look = { art, face, skills: [], ranks: [], rarity: (a.rank ?? 3) + 1, element: ELEMENTS[a.element ?? 0], kind: SPECIALTIES[a.type ?? 0] };
    people.set(id, look);
    people.set(plain(a.en), look);
    everyone.add(a.en);
  }
  const byName = (list: { name?: string; icon?: string }[]) => {
    const all = new Map<string, string>();
    for (const x of list) { const f = file(x.icon); if (x.name && f && !all.has(plain(x.name))) all.set(plain(x.name), f); }
    return (name: string) => all.get(plain(name));
  };
  const set = byName(Object.values(sets).map((s) => ({ name: s.en?.name, icon: s.icon })));
  const sorted = new Map(Object.values(items).map((i) => [plain(i.name ?? ""), KINDS.find(([, classes]) => classes.includes(i.class ?? 0))?.[0]]));
  const shape = new Map(Object.values(engines).map((e) => [plain(e.en ?? ""), SPECIALTIES[e.type ?? 0]]));
  return {
    everyone: [...everyone],
    kinds: KINDS.map(([name]) => name),
    kind: (name: string) => sorted.get(plain(name)),
    gearKind: (name: string) => shape.get(plain(name)),
    person: (name: string, id = "") => people.get(id.match(/^(?:name-)?(\d{4})$/)?.[1] ?? "") ?? people.get(plain(name))
      // The list has "Jane" where the game says "Jane Doe".
      ?? people.get(plain(name.split(" ")[0] ?? "")),
    gear: byName(Object.values(engines).map((e) => ({ name: e.en, icon: e.icon }))),
    // All six discs of a set share one picture.
    piece: (name: string) => set(name),
    thing: byName([...Object.values(items), ...Object.values(bangboo).map((b) => ({ name: b.en, icon: b.icon }))]),
  };
}

const source: PictureSource = {
  packId: "zenless",
  signs: SIGNS,
  async load(get) {
    const live = JSON.parse(await get("nanoka-manifest.json", `${DATA}/manifest.json`, 1)).zzz?.live;
    if (!/^[\w.]+$/.test(live)) throw new Error("Nanoka doesn't say which version of the game is live.");
    const list = async (name: string) => JSON.parse(await get(`nanoka-zenless-${live}-${name.replace("/", "-")}.json`.toLowerCase(), `${DATA}/zzz/${live}/${name}.json`, 30));
    const [mark, agents, engines, sets, items, bangboo] = await Promise.all([markOf(get, 1606356401), list("character"), list("weapon"), list("equipment"), list("en/item").catch(() => ({})), list("bangboo").catch(() => ({}))]);
    return { ...find({ agents, engines, sets, items, bangboo }), signs: mark };
  },
};
export default source;
