import type { Connection } from "../../app/core/connection";
import type { Owned, Piece } from "../../app/core/types";

// Enka.Network shows what a player put on display in the game. No login, only the account's number.
// Its names live in a public file of their own: https://github.com/EnkaNetwork/API-docs
// What the answer looks like was learned from akef (MIT, Copyright (c) 2026 Vaibhav Shresth) and its samples, on 28 December 2026.

const NAMES = "https://raw.githubusercontent.com/EnkaNetwork/API-docs/master/store/ef";
const ELEMENTS: Record<string, string> = { Physical: "Physical", Fire: "Heat", Pulse: "Electric", Cryst: "Cryo", Natural: "Nature" };
const CLASSES: Record<string, string> = { ASSAULT: "Striker", VANGUARD: "Vanguard", GUARD: "Guard", DEFENDER: "Defender", SUPPORTER: "Supporter", CASTER: "Caster" };
const SLOTS: Record<string, string> = { body: "Armor", hand: "Gloves", edc: "Kit" };
/** The four skills, in the game's order. */
const SKILLS = [["dispNormalAttackSkill", "Basic Attack"], ["normalSkill", "Battle Skill"], ["comboSkill", "Combo Skill"], ["ultimateSkill", "Ultimate"]] as const;

interface Shown {
  templateId: number; level: number; potentialLevel?: number;
  weapon?: { templateId: number; weaponLv?: number; refineLv?: number } | null;
  equip?: { value: { templateid: number; enhance?: { key: number; value: number }[] } }[];
  skillInfo?: { levelInfo?: { skillId: string; skillLevel?: number }[] } & Partial<Record<(typeof SKILLS)[number][0], string>>;
}
export interface Names {
  avatars: Record<string, { NameHash: string; Rarity: number; Element: string; Profession: string }>;
  weapons: Record<string, { NameHash: string; Rarity: number }>;
  equips: { Items: Record<string, { Rarity: number; Icon: string; SuitId: string }>; Suits: Record<string, { NameHash: string }> };
  words: Record<string, string>;
}

export function readShown(list: Shown[], n: Names): Owned[] {
  const word = (key?: string) => (key && n.words[key]) || "Unknown";
  return list.flatMap((a) => {
    const who = n.avatars[a.templateId];
    if (!who) return [];
    const gear = a.weapon && n.weapons[a.weapon.templateId];
    const pieces = (a.equip ?? []).flatMap(({ value: g }): Piece[] => {
      const item = n.equips.Items[g.templateid];
      if (!item) return [];
      const slot = SLOTS[item.Icon.match(/_(body|hand|edc)_/)?.[1] ?? ""] ?? "Gear", set = item.SuitId ? word(n.equips.Suits[item.SuitId]?.NameHash) : "";
      const raised = [...(g.enhance ?? [])].sort((x, y) => x.key - y.key).map((e) => e.value);
      return [{ slot, name: set ? `${set} ${slot}` : slot, set, rarity: item.Rarity, level: 0, main: ["", ""], subs: raised.some((x) => x > 0) ? [["Raised", raised.join(", "), 0]] : [] }];
    });
    const order = Object.values(SLOTS);
    return [{
      id: `name-${a.templateId}`, name: word(who.NameHash), rarity: who.Rarity, level: a.level, rank: a.potentialLevel ?? 0, element: ELEMENTS[who.Element], kind: CLASSES[who.Profession],
      skills: SKILLS.flatMap(([key, name]) => { const s = a.skillInfo?.levelInfo?.find((x) => x.skillId === a.skillInfo?.[key]); return s ? [{ name, level: s.skillLevel ?? 1 }] : []; }),
      ...(a.weapon && gear && { gear: { name: word(gear.NameHash), rarity: gear.Rarity, level: a.weapon.weaponLv ?? 1, rank: a.weapon.refineLv ?? 0 } }),
      pieces: pieces.sort((x, y) => order.indexOf(x.slot) - order.indexOf(y.slot)),
    }];
  });
}

const WHY: Record<string, string> = {
  "It answered with error 400.": "Enka.Network knows no player with that UID.", "It answered with error 404.": "Enka.Network knows no player with that UID.",
  "It answered with error 424.": "Enka.Network is waiting for the game's update to finish.", "It answered with error 429.": "Enka.Network asked to slow down. LODEST4R tries again later.",
};
const profile: Connection = {
  id: "endfield-profile",
  open: ["enka.network", "raw.githubusercontent.com"],
  needsUid: true,
  everyMinutes: 360,
  async run({ ask, list, uid }) {
    if (!uid) throw new Error("Type in your UID first, under the game's name at \"Name and server\".");
    const shown = JSON.parse(await ask({ method: "GET", url: `https://enka.network/api/ef/uid/${encodeURIComponent(uid)}/`, headers: {} }).catch((e: Error) => { throw new Error(WHY[e.message] ?? e.message); })) as { playerInfo?: { charData?: Shown[] | null } };
    const people = shown.playerInfo?.charData;
    if (!people?.length) throw new Error("Your profile in the game shows no operators. Put some on display there and make their details visible.");
    const names = async <T,>(what: string) => JSON.parse(await list(`enka-endfield-${what}.json`, `${NAMES}/${what}.json`, 7)) as T;
    return {
      about: { owned: readShown(people, { avatars: await names("avatars"), weapons: await names("weapons"), equips: await names("equips"), words: (await names<{ en?: Record<string, string> }>("locs")).en ?? {} }) },
      some: true,
    };
  },
};
export default [profile];
