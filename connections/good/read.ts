import type { Reading } from "../../app/core/connection";
import type { Bag, BagPiece, Owned } from "../../app/core/types";

// GOOD is the file format of Genshin Optimizer (https://frzyc.github.io/genshin-optimizer/#/doc). Most scanners can write it.

const STATS: Record<string, string> = {
  hp: "HP", hp_: "HP", atk: "ATK", atk_: "ATK", def: "DEF", def_: "DEF", eleMas: "Elemental Mastery", enerRech_: "Energy Recharge", critRate_: "CRIT Rate", critDMG_: "CRIT DMG", heal_: "Healing Bonus",
  physical_dmg_: "Physical DMG Bonus", anemo_dmg_: "Anemo DMG Bonus", geo_dmg_: "Geo DMG Bonus", electro_dmg_: "Electro DMG Bonus", hydro_dmg_: "Hydro DMG Bonus", pyro_dmg_: "Pyro DMG Bonus", cryo_dmg_: "Cryo DMG Bonus", dendro_dmg_: "Dendro DMG Bonus",
};
const SLOTS: Record<string, string> = { flower: "Flower of Life", plume: "Plume of Death", sands: "Sands of Eon", goblet: "Goblet of Eonothem", circlet: "Circlet of Logos" };

interface Good {
  format?: string;
  characters?: { key: string; level: number; constellation: number; talent?: { auto: number; skill: number; burst: number } }[];
  artifacts?: { setKey: string; slotKey: string; rarity: number; level: number; mainStatKey: string; location?: string; lock?: boolean; substats?: { key: string; value: number }[] }[];
  weapons?: { key: string; level: number; refinement: number; location?: string }[];
  materials?: Record<string, number>;
}

/** "StaffOfHoma" becomes "Staff Of Homa". The Traveler's element at the end is left out. */
export const words = (key: string) => key.replace(/^Traveler[A-Z]\w*$/, "Traveler").replace(/([a-z0-9])([A-Z])/g, "$1 $2");
const digits = (key: string, v: number) => (key.endsWith("_") ? `${v.toFixed(1)}%` : v.toLocaleString("en-GB"));

export function readGood(text: string): Reading {
  let g: Good;
  try { g = JSON.parse(text) as Good; } catch { throw new Error("That file can't be read."); }
  if (g?.format !== "GOOD") throw new Error("That isn't a GOOD file, the kind Genshin Optimizer and most scanners write.");
  const who = (x: { location?: string }) => (x.location ? { who: words(x.location) } : {});
  const bag: Bag = {
    pieces: (g.artifacts ?? []).map((a): BagPiece => ({
      slot: SLOTS[a.slotKey] ?? words(a.slotKey), name: words(a.setKey), set: words(a.setKey), rarity: a.rarity, level: a.level, locked: a.lock ?? false, ...who(a),
      // The file doesn't say how big the main stat is, only which one.
      main: [STATS[a.mainStatKey] ?? words(a.mainStatKey), a.mainStatKey.endsWith("_") ? "%" : ""],
      subs: (a.substats ?? []).filter((s) => s.key).map((s) => [STATS[s.key] ?? words(s.key), digits(s.key, s.value), 0]),
    })),
    gear: (g.weapons ?? []).map((w) => ({ name: words(w.key), level: w.level, rank: w.refinement, ...who(w) })),
    things: Object.fromEntries(Object.entries(g.materials ?? {}).map(([k, n]) => [words(k), n])),
  };
  const owned = (g.characters ?? []).map((c): Owned => {
    const name = words(c.key);
    const gear = bag.gear.find((w) => w.who === name);
    const pieces = bag.pieces.filter((p) => p.who === name);
    return {
      id: `name-${c.key}`, name, rarity: 0, level: c.level, rank: c.constellation,
      ...(c.talent && { skills: [["Normal Attack", c.talent.auto], ["Elemental Skill", c.talent.skill], ["Elemental Burst", c.talent.burst]].map(([name, level]) => ({ name: name as string, level: level as number })) }),
      ...(gear && { gear: { name: gear.name, rarity: 0, level: gear.level, rank: gear.rank } }),
      ...(pieces.length > 0 && { pieces }),
    };
  });
  return { about: { bag, ...(owned.length > 0 && { owned }) }, some: true };
}
