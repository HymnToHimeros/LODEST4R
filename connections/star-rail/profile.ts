import type { Connection } from "../../app/core/connection";
import type { Owned, Piece } from "../../app/core/types";
import { ENKA_LIST, LIST_HOST, nameOf, pathOf, skillsOf, slotOf } from "./words";

// Enka.Network shows what a player put on display in the game. No login, only the account's number.

interface Who { AvatarName: { Hash: string }; Rarity: number; Element: string; AvatarBaseType: string }
interface Relic { type: number; level?: number; tid: number; _flat?: { props?: { type: string; value: number }[]; setName?: string } }
export interface Shown {
  avatarId: number; level: number; rank?: number;
  equipment?: { tid: number; level?: number; rank?: number; _flat?: { name?: string } };
  relicList?: Relic[]; skillTreeList?: { pointId: number; level: number }[];
}
interface Answer { detailInfo?: { avatarDetailList?: Shown[]; assistAvatarList?: Shown[] } }

const ELEMENTS: Record<string, string> = { Thunder: "Lightning" };

export function readShown(list: Shown[], who: Record<string, Who>, names: Record<string, string>): Owned[] {
  const stat = ({ type, value }: { type: string; value: number }): [string, string] =>
    [names[type] ?? type, type.endsWith("Delta") ? String(Math.floor(value * (type === "SpeedDelta" ? 10 : 1) + 1e-6) / (type === "SpeedDelta" ? 10 : 1)) : `${(value * 100).toFixed(1)}%`];
  // Someone can be on display and lent to friends at once.
  return list.filter((a, i) => list.findIndex((b) => b.avatarId === a.avatarId) === i).flatMap((a) => {
    const w = who[a.avatarId];
    if (!w) return [];
    const path = pathOf(w.AvatarBaseType);
    const gear = a.equipment;
    return [{
      id: String(a.avatarId), name: nameOf(a.avatarId, names[w.AvatarName.Hash] ?? "Unknown", path), rarity: w.Rarity, level: a.level, rank: a.rank ?? 0,
      element: ELEMENTS[w.Element] ?? w.Element, kind: path, skills: skillsOf((a.skillTreeList ?? []).map((s) => ({ id: s.pointId, level: s.level }))),
      // Light Cones numbered 20 thousand something have three stars, 21 and 22 thousand four, and the rest five.
      ...(gear?.tid && { gear: { name: names[gear._flat?.name ?? ""] ?? "Unknown", rarity: { 20: 3, 21: 4, 22: 4 }[Math.floor(gear.tid / 1000)] ?? 5, level: gear.level ?? 1, rank: gear.rank ?? 1 } }),
      pieces: (a.relicList ?? []).map((r): Piece => {
        const [main, ...subs] = r._flat?.props ?? [];
        const slot = slotOf(r.type);
        // The first digit is one more than the stars.
        return { slot, name: slot, set: names[r._flat?.setName ?? ""] ?? "Unknown", rarity: Math.floor(r.tid / 10_000) - 1, level: r.level ?? 0, main: main ? stat(main) : ["Unknown", ""], subs: subs.map((s) => [...stat(s), 0]) };
      }),
    }];
  });
}

const TROUBLE: Record<string, string> = {
  "It answered with error 404.": "Enka.Network knows no player with that UID.",
  "It answered with error 424.": "Enka.Network is waiting for the game's update to finish.",
  "It answered with error 429.": "Enka.Network asked to slow down. LODEST4R tries again in an hour.",
};

const profile: Connection = {
  id: "star-rail-profile",
  open: ["enka.network", LIST_HOST],
  needsUid: true,
  everyMinutes: 360,
  async run({ ask, uid }) {
    if (!uid) throw new Error("Type in your UID first, under the game's name at \"Name and server\".");
    const read = async <T,>(url: string) => JSON.parse(await ask({ method: "GET", url, headers: {} })) as T;
    const { detailInfo: d } = await read<Answer>(`https://enka.network/api/hsr/uid/${encodeURIComponent(uid)}`).catch((e: Error) => { throw new Error(TROUBLE[e.message] ?? e.message); });
    const shown = [...(d?.avatarDetailList ?? []), ...(d?.assistAvatarList ?? [])];
    if (!shown.length) throw new Error("Your profile in the game shows no characters. Put some on display there and let others see their details.");
    const who = await read<Record<string, Who>>(`${ENKA_LIST}/avatars.json`);
    const { en = {} } = await read<{ en?: Record<string, string> }>(`${ENKA_LIST}/hsr.json`);
    return { about: { owned: readShown(shown, who, en) }, some: true };
  },
};

export default profile;
