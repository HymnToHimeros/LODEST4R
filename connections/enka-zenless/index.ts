import type { Connection } from "../../app/core/connection";
import type { Owned, Piece } from "../../app/core/types";
import { CORE, freeLevels, isShare, SKILL_ORDER, SKILLS, statName } from "../names/zenless";

// Enka.Network shows what a player put on display in the game. No login, only the account's number.
// Its names live in a public file of their own: https://github.com/EnkaNetwork/API-docs

const NAMES = "https://raw.githubusercontent.com/EnkaNetwork/API-docs/master/store/zzz";
const ELEMENTS: Record<string, string> = { Physics: "Physical", Fire: "Fire", Ice: "Ice", Elec: "Electric", Wind: "Wind", Ether: "Ether", Lumen: "Lumiflux" };
/** How much a main stat grows with each level, by Enka's own rarity number. */
const GROWS: Record<number, number> = { 4: 0.2, 3: 0.25, 2: 0.3 };

interface Stat { PropertyId: number; PropertyValue: number; PropertyLevel?: number }
interface Shown {
  Id: number; Level: number; TalentLevel?: number;
  Weapon?: { Id: number; Level: number; UpgradeLevel: number } | null;
  SkillLevelList?: { Index: number; Level: number }[];
  EquippedList?: { Slot: number; Equipment: { Id: number; Level: number; MainStatList: Stat[]; RandomPropertyList: Stat[] } }[];
}
export interface Names {
  avatars: Record<string, { Name: string; Rarity: number; ProfessionType: string; ElementTypes: string[] }>;
  weapons: Record<string, { ItemName: string; Rarity: number }>;
  equipments: { Items: Record<string, { Rarity: number; SuitId: number }>; Suits: Record<string, { Name: string }> };
  words: Record<string, string>;
}

/** Enka counts S, A and B as 4, 3 and 2. */
const rarity = (n: number) => n + 1;
const written = (id: number, v: number): string => (isShare(id) ? `${+(v / 100).toFixed(1)}%` : Math.floor(v).toLocaleString("en-GB"));

export function readShown(list: Shown[], n: Names): Owned[] {
  const word = (key?: string) => (key && n.words[key]) || "Unknown";
  return list.flatMap((a) => {
    const who = n.avatars[a.Id];
    if (!who) return [];
    const rank = a.TalentLevel ?? 0;
    const gear = a.Weapon && n.weapons[a.Weapon.Id];
    return [{
      id: `name-${a.Id}`, name: word(who.Name), rarity: rarity(who.Rarity), level: a.Level, rank, element: ELEMENTS[who.ElementTypes.at(-1) ?? ""], kind: who.ProfessionType,
      skills: SKILL_ORDER.flatMap((type) => (a.SkillLevelList ?? []).filter((s) => s.Index === type).map((s) => ({ name: SKILLS[type]!, level: s.Level + (type === CORE ? 0 : freeLevels(rank)) }))),
      ...(a.Weapon && { gear: { name: word(gear?.ItemName), rarity: rarity(gear?.Rarity ?? 2), level: a.Weapon.Level, rank: a.Weapon.UpgradeLevel } }),
      pieces: (a.EquippedList ?? []).toSorted((x, y) => x.Slot - y.Slot).map(({ Slot, Equipment: d }): Piece => {
        const item = n.equipments.Items[d.Id];
        const set = word(item && n.equipments.Suits[item.SuitId]?.Name);
        const main = d.MainStatList[0];
        return {
          slot: `Slot ${Slot}`, name: set, set, rarity: rarity(item?.Rarity ?? 2), level: d.Level,
          main: main ? [statName(main.PropertyId) ?? "Unknown", written(main.PropertyId, main.PropertyValue * (1 + d.Level * (GROWS[item?.Rarity ?? 4] ?? 0.2)))] : ["Unknown", ""],
          subs: d.RandomPropertyList.map((s) => [statName(s.PropertyId) ?? "Unknown", written(s.PropertyId, s.PropertyValue * (s.PropertyLevel ?? 1)), (s.PropertyLevel ?? 1) - 1]),
        };
      }),
    }];
  });
}

const profile: Connection = {
  id: "zenless-profile",
  open: ["enka.network", "raw.githubusercontent.com"],
  needsUid: true,
  everyMinutes: 360,
  async run({ ask, uid }) {
    if (!uid) throw new Error("Type in your UID first, under the game's name at \"Name and server\".");
    const read = async <T,>(url: string) => JSON.parse(await ask({ method: "GET", url, headers: {} })) as T;
    const shown = await read<{ PlayerInfo?: { ShowcaseDetail?: { AvatarList?: Shown[] | null } | null } }>(`https://enka.network/api/zzz/uid/${encodeURIComponent(uid)}`).catch((e: Error) => {
      throw new Error({ "It answered with error 404.": "Enka.Network knows no player with that UID.", "It answered with error 424.": "Enka.Network is waiting for the game's update to finish.", "It answered with error 429.": "Enka.Network asked to slow down. LODEST4R tries again in an hour." }[e.message] ?? e.message);
    });
    const list = shown.PlayerInfo?.ShowcaseDetail?.AvatarList;
    if (!list?.length) throw new Error("Your profile in the game shows no Agents. Put some on display there and make their details visible.");
    const names: Names = {
      avatars: await read(`${NAMES}/avatars.json`), weapons: await read(`${NAMES}/weapons.json`), equipments: await read(`${NAMES}/equipments.json`),
      words: (await read<{ en?: Record<string, string> }>(`${NAMES}/locs.json`)).en ?? {},
    };
    return { about: { owned: readShown(list, names) }, some: true };
  },
};
export default [profile];
