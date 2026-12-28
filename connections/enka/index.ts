import type { Connection } from "../../app/core/connection";
import type { Owned, Piece } from "../../app/core/types";

// Enka.Network shows what a player put on display in the game. No login, only the account's number.
// Its names live in a public file of their own: https://github.com/EnkaNetwork/API-docs

const NAMES = "https://raw.githubusercontent.com/EnkaNetwork/API-docs/master/store/gi";
const ELEMENTS: Record<string, string> = { Fire: "Pyro", Water: "Hydro", Wind: "Anemo", Electric: "Electro", Grass: "Dendro", Ice: "Cryo", Rock: "Geo" };
const WEAPONS: Record<string, string> = { WEAPON_SWORD_ONE_HAND: "Sword", WEAPON_CATALYST: "Catalyst", WEAPON_CLAYMORE: "Claymore", WEAPON_BOW: "Bow", WEAPON_POLE: "Polearm" };
const SLOTS: Record<string, string> = { EQUIP_BRACER: "Flower of Life", EQUIP_NECKLACE: "Plume of Death", EQUIP_SHOES: "Sands of Eon", EQUIP_RING: "Goblet of Eonothem", EQUIP_DRESS: "Circlet of Logos" };
const FLAT: Record<string, string> = { HP: "HP", ATTACK: "ATK", DEFENSE: "DEF", ELEMENT_MASTERY: "Elemental Mastery" };
const SHARE: Record<string, string> = {
  HP_PERCENT: "HP", ATTACK_PERCENT: "ATK", DEFENSE_PERCENT: "DEF", CRITICAL: "CRIT Rate", CRITICAL_HURT: "CRIT DMG", CHARGE_EFFICIENCY: "Energy Recharge", HEAL_ADD: "Healing Bonus", PHYSICAL_ADD_HURT: "Physical DMG Bonus",
  ...Object.fromEntries(Object.entries({ FIRE: "Pyro", WATER: "Hydro", WIND: "Anemo", ELEC: "Electro", GRASS: "Dendro", ICE: "Cryo", ROCK: "Geo" }).map(([k, v]) => [`${k}_ADD_HURT`, `${v} DMG Bonus`])),
};

interface Who { Element: string; SkillOrder: number[]; NameTextMapHash: number | string; QualityType: string; WeaponType: string }
interface Equip {
  reliquary?: { level: number };
  weapon?: { level: number; affixMap?: Record<string, number> };
  flat: { nameTextMapHash: string; rankLevel: number; equipType?: string; setId?: number; reliquaryMainstat?: { mainPropId: string; statValue: number }; reliquarySubstats?: { appendPropId: string; statValue: number }[] };
}
interface Shown { avatarId: number; propMap: Record<string, { val?: string }>; talentIdList?: number[]; skillLevelMap: Record<string, number>; skillDepotId?: number; equipList?: Equip[] }

function stat(id: string, v: number): [string, string] {
  const k = id.replace("FIGHT_PROP_", "");
  return FLAT[k] ? [FLAT[k], v.toLocaleString("en-GB")] : [SHARE[k] ?? k, `${v.toFixed(1)}%`];
}

export function readShown(list: Shown[], who: Record<string, Who>, names: Record<string, string>, sets: Record<string, { Name: string }>): Owned[] {
  return list.flatMap((a) => {
    const w = who[String(a.avatarId)] ?? who[`${a.avatarId}-${a.skillDepotId}`];
    if (!w) return [];
    const name = (hash: string | number | undefined) => names[String(hash)] ?? "Unknown";
    const gear = a.equipList?.find((e) => e.weapon);
    return [{
      id: `name-${a.avatarId}`, name: name(w.NameTextMapHash), rarity: w.QualityType.startsWith("QUALITY_ORANGE") ? 5 : 4, level: Number(a.propMap["4001"]?.val ?? 1), rank: a.talentIdList?.length ?? 0,
      element: ELEMENTS[w.Element] ?? w.Element, kind: WEAPONS[w.WeaponType] ?? "",
      skills: w.SkillOrder.map((id, i) => ({ name: ["Normal Attack", "Elemental Skill", "Elemental Burst"][i]!, level: a.skillLevelMap[id] ?? 1 })),
      ...(gear && { gear: { name: name(gear.flat.nameTextMapHash), rarity: gear.flat.rankLevel, level: gear.weapon!.level, rank: (Object.values(gear.weapon!.affixMap ?? {})[0] ?? 0) + 1 } }),
      pieces: (a.equipList ?? []).filter((e) => e.reliquary).map(({ reliquary, flat: f }): Piece => ({
        slot: SLOTS[f.equipType ?? ""] ?? "Artifact", name: SLOTS[f.equipType ?? ""] ?? "Artifact", set: name(sets[String(f.setId)]?.Name), rarity: f.rankLevel, level: reliquary!.level - 1,
        main: f.reliquaryMainstat ? stat(f.reliquaryMainstat.mainPropId, f.reliquaryMainstat.statValue) : ["Unknown", ""],
        subs: (f.reliquarySubstats ?? []).map((s) => [...stat(s.appendPropId, s.statValue), 0]),
      })),
    }];
  });
}

const profile: Connection = {
  id: "enka-profile",
  open: ["enka.network", "raw.githubusercontent.com"],
  needsUid: true,
  everyMinutes: 360,
  async run({ ask, uid }) {
    if (!uid) throw new Error("Type in your UID first, under the game's name at \"Name and server\".");
    const read = async <T,>(url: string) => JSON.parse(await ask({ method: "GET", url, headers: {} })) as T;
    const shown = await read<{ avatarInfoList?: Shown[] }>(`https://enka.network/api/uid/${uid}`).catch((e: Error) => {
      throw new Error({ "It answered with error 404.": "Enka.Network knows no player with that UID.", "It answered with error 424.": "Enka.Network is waiting for the game's update to finish.", "It answered with error 429.": "Enka.Network asked to slow down. LODEST4R tries again in an hour." }[e.message] ?? e.message);
    });
    if (!shown.avatarInfoList?.length) throw new Error("Your profile in the game shows no characters. Put some on display there and switch on \"Show Character Details\".");
    const who = await read<Record<string, Who>>(`${NAMES}/avatars.json`);
    const { en = {} } = await read<{ en?: Record<string, string> }>(`${NAMES}/locs.json`);
    const { Sets = {} } = await read<{ Sets?: Record<string, { Name: string }> }>(`${NAMES}/relics.json`);
    return { about: { owned: readShown(shown.avatarInfoList, who, en, Sets) }, some: true };
  },
};
export default [profile];
