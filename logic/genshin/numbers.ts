import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import type { Num, StatId, Element } from "./types.ts";

// Reads the game's own numbers from a copy on this computer. That copy is made by
// `npm run logic-data` and never goes into the repository.

const FILE = fileURLToPath(new URL("../.data/genshin.json", import.meta.url));
export const hasNumbers = existsSync(FILE);

interface Stats { base: Record<string, number>; curve: Record<string, string>; promotion: Record<string, number>[]; specialized: string }
interface Data {
  curve: { characters: Record<string, Record<string, number>>; weapons: Record<string, Record<string, number>> };
  characters: Record<string, { name: string; stats: Stats; talents: Record<string, Record<string, number[]>> }>;
  weapons: Record<string, { name: string; stats: Stats; ranks: string[][] }>;
  source: string;
}
export const data: Data = hasNumbers ? JSON.parse(readFileSync(FILE, "utf8")) : { curve: { characters: {}, weapons: {} }, characters: {}, weapons: {}, source: "none" };

const SPECIAL: Record<string, [StatId, Element?]> = {
  FIGHT_PROP_CRITICAL: ["cr"], FIGHT_PROP_CRITICAL_HURT: ["cd"], FIGHT_PROP_CHARGE_EFFICIENCY: ["er"], FIGHT_PROP_ELEMENT_MASTERY: ["em"],
  FIGHT_PROP_ATTACK_PERCENT: ["atk"], FIGHT_PROP_HP_PERCENT: ["hp"], FIGHT_PROP_DEFENSE_PERCENT: ["def"],
  FIGHT_PROP_FIRE_ADD_HURT: ["dmg", "pyro"], FIGHT_PROP_WATER_ADD_HURT: ["dmg", "hydro"], FIGHT_PROP_ELEC_ADD_HURT: ["dmg", "electro"], FIGHT_PROP_ICE_ADD_HURT: ["dmg", "cryo"],
  FIGHT_PROP_WIND_ADD_HURT: ["dmg", "anemo"], FIGHT_PROP_ROCK_ADD_HURT: ["dmg", "geo"], FIGHT_PROP_GRASS_ADD_HURT: ["dmg", "dendro"], FIGHT_PROP_PHYSICAL_ADD_HURT: ["dmg", "physical"],
};

/** Everything is worked out at level 90. */
const LEVEL = 90;
export function character(id: string) {
  const c = data.characters[id];
  if (!c) throw new Error(`No game numbers for the character "${id}".`);
  const s = c.stats, grow = data.curve.characters[LEVEL]!, top = s.promotion.at(-1)!;
  const v = (k: string) => s.base[k]! * grow[s.curve[k]!]! + top[k]!;
  const [stat, el] = SPECIAL[s.specialized] ?? ["atk"];
  return { hp: v("hp"), atk: v("attack"), def: v("defense"), extra: { stat, el, value: top.specialized! } };
}
export function weapon(id: string) {
  const w = data.weapons[id];
  if (!w) throw new Error(`No game numbers for the weapon "${id}".`);
  const s = w.stats, grow = data.curve.weapons[LEVEL]!;
  const [stat, el] = SPECIAL[s.specialized] ?? ["atk"];
  return { atk: s.base.attack! * grow[s.curve.attack!]! + s.promotion.at(-1)!.attack!, extra: { stat, el, value: s.base.specialized! * grow[s.curve.specialized!]! } };
}

/** "combat2.1" is a talent number, "w.0" the weapon's first effect number. */
export function read(n: Num, who: string, level: (talent: string) => number, gear?: { weapon: string; rank: number }): number {
  if (typeof n === "number") return n;
  const [part, i] = n.split(".") as [string, string];
  if (part === "w") {
    const text = data.weapons[gear!.weapon]?.ranks[gear!.rank - 1]?.[Number(i)];
    if (!text) throw new Error(`${gear!.weapon} has no effect number ${i}.`);
    return text.includes("%") ? parseFloat(text) / 100 : parseFloat(text);
  }
  const v = data.characters[who]?.talents[part]?.[`param${i}`]?.[level(part) - 1];
  if (v === undefined) throw new Error(`${who} has no number ${n}.`);
  return v;
}
