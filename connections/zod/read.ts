import type { Reading } from "../../app/core/connection";
import type { Bag, BagPiece, Owned } from "../../app/core/types";
import { freeLevels, RARITY } from "../names/zenless";

// ZOD is the file format of Zenless Optimizer (https://github.com/frzyc/genshin-optimizer). Some scanners can write it.
// Shapes and the size of one roll were read there on 28 December 2026.

/** Each extra stat: its name, and what one roll adds on a disc of rank S, A and B. */
const ROLLS: Record<string, [name: string, S: number, A: number, B: number]> = {
  hp: ["HP", 112, 79, 39], atk: ["ATK", 19, 15, 7], def: ["DEF", 15, 10, 5], hp_: ["HP", 3, 2, 1], atk_: ["ATK", 3, 2, 1], def_: ["DEF", 4.8, 3.2, 1.6],
  pen: ["PEN", 9, 6, 3], crit_: ["CRIT Rate", 2.4, 1.6, 0.8], crit_dmg_: ["CRIT DMG", 4.8, 3.2, 1.6], anomProf: ["Anomaly Proficiency", 9, 6, 3],
};
const MAIN: Record<string, string> = {
  pen_: "PEN Ratio", anomMas_: "Anomaly Mastery", impact_: "Impact", enerRegen_: "Energy Regen",
  physical_dmg_: "Physical DMG Bonus", fire_dmg_: "Fire DMG Bonus", ice_dmg_: "Ice DMG Bonus", electric_dmg_: "Electric DMG Bonus", ether_dmg_: "Ether DMG Bonus", wind_dmg_: "Wind DMG Bonus",
};

interface Zod {
  format?: string;
  characters?: ({ key: string; level: number; mindscape: number } & Partial<Record<"core" | "dodge" | "basic" | "chain" | "special" | "assist", number>>)[] | null;
  discs?: { setKey: string; slotKey: string; rarity: string; level: number; mainStatKey: string; location?: string; lock?: boolean; substats?: { key: string; upgrades: number }[] }[] | null;
  wengines?: { key: string; level: number; phase: number; location?: string }[] | null;
  /** Not part of the format, but some scanners add it the way GOOD does. */
  materials?: Record<string, number> | null;
}

/** "ShadowHarmony" becomes "Shadow Harmony", and "Soldier11" becomes "Soldier 11". */
const words = (key: string) => key.replace(/([a-z0-9])([A-Z])/g, "$1 $2").replace(/([a-z])(\d)/g, "$1 $2");
const COLUMN: Record<string, 1 | 2 | 3> = { S: 1, A: 2, B: 3 };

export function readZod(text: string): Reading {
  let z: Zod;
  try { z = JSON.parse(text) as Zod; } catch { throw new Error("That file can't be read."); }
  if (z?.format !== "ZOD") throw new Error("That isn't a ZOD file, the kind Zenless Optimizer writes.");
  const who = (x: { location?: string }) => (x.location ? { who: words(x.location) } : {});
  const bag: Bag = {
    pieces: (z.discs ?? []).map((d): BagPiece => ({
      slot: `Slot ${d.slotKey}`, name: words(d.setKey), set: words(d.setKey), rarity: RARITY[d.rarity] ?? 3, level: d.level, locked: d.lock ?? false, ...who(d),
      // The file doesn't say how big the main stat is, only which one.
      main: [ROLLS[d.mainStatKey]?.[0] ?? MAIN[d.mainStatKey] ?? words(d.mainStatKey), d.mainStatKey.endsWith("_") ? "%" : ""],
      subs: (d.substats ?? []).filter((s) => s.key && s.upgrades > 0).map((s) => {
        const roll = ROLLS[s.key];
        const size = roll ? roll[COLUMN[d.rarity] ?? 1] * s.upgrades : 0;
        return [roll?.[0] ?? words(s.key), s.key.endsWith("_") ? `${size.toFixed(1)}%` : String(size), s.upgrades - 1];
      }),
    })),
    gear: (z.wengines ?? []).map((w) => ({ name: words(w.key), level: w.level, rank: w.phase, ...who(w) })),
    things: Object.fromEntries(Object.entries(z.materials ?? {}).flatMap(([k, n]) => (typeof n === "number" ? [[k.includes(" ") ? k : words(k), n]] : []))),
  };
  const owned = (z.characters ?? []).map((c): Owned => {
    const name = words(c.key);
    const gear = bag.gear.find((w) => w.who === name);
    const pieces = bag.pieces.filter((p) => p.who === name);
    // The file holds what each skill was raised to. The app shows what the game shows, with the free levels on top.
    const skill = (label: string, level: number | undefined) => (level === undefined ? [] : [{ name: label, level: level + freeLevels(c.mindscape) }]);
    return {
      id: `name-${c.key}`, name, rarity: 0, level: c.level, rank: c.mindscape,
      skills: [
        ...skill("Basic Attack", c.basic), ...skill("Dodge", c.dodge), ...skill("Assist", c.assist), ...skill("Special Attack", c.special), ...skill("Chain Attack", c.chain),
        // It counts the core skill from 0, the game from 1.
        ...(c.core === undefined ? [] : [{ name: "Core Skill", level: c.core + 1 }]),
      ],
      ...(gear && { gear: { name: gear.name, rarity: 0, level: gear.level, rank: gear.rank } }),
      ...(pieces.length > 0 && { pieces }),
    };
  });
  return { about: { bag, ...(owned.length > 0 && { owned }) }, some: true };
}
