// How Wuthering Waves writes down what somebody wears, and what it is worth there. The numbers are the game's own.
import type { Facts } from "../core/own.ts";

/** How hard a skill hits at levels 1 to 10. */
const FORTE = [1, 1.0824, 1.1648, 1.2798, 1.3622, 1.4549, 1.5863, 1.7177, 1.8491, 1.9885];
const ELEMENTS = ["spectro", "havoc", "aero", "electro"];

export const facts = ({ gear }: { gear: string }): Facts => {
  /** Some sets are complete with fewer than five Echoes. */
  const full = new Map(gear.split(/^# /m).slice(1).map((b) => b.split("\n")[0]!).filter((h) => / set /.test(h)).map((h) => [h.split(/\s/)[0]!, Number(/ n=(\d)/.exec(h)?.[1] ?? 5)]));
  return {
    top: [90, 90, 25],
    places: { "Cost 4": "four", "Cost 3": "five", "Cost 1": "six" }, second: { five: "four" },
    // The same main stat is larger on an Echo that costs more.
    mains: {
      "Crit. Rate%": ["cr", 22], "Crit. DMG%": ["cd", 44], "ATK%": ["atk", { four: 33, five: 30, six: 18 }], "HP%": ["hp", { four: 33, five: 30, six: 22.8 }], "DEF%": ["def", { four: 41.5, five: 38, six: 18 }],
      "Energy Regen%": ["er", 32], "Healing Bonus%": ["heal", 26.4], "* DMG Bonus%": ["own", 30],
    },
    stats: {
      "Crit. Rate%": ["cr", 8.1], "Crit. DMG%": ["cd", 16.2], "ATK%": ["atkp", 8.6], "HP%": ["hpp", 8.6], "DEF%": ["defp", 10.9], "Energy Regen%": ["er", 9.2], "Basic Attack DMG Bonus%": ["basic", 8.6], "Heavy Attack DMG Bonus%": ["heavy", 8.6],
      "Resonance Skill DMG Bonus%": ["skill", 8.6], "Resonance Liberation DMG Bonus%": ["lib", 8.6], ATK: ["atkp", 78], HP: ["hpp", 900], DEF: ["defp", 120],
    },
    worn: 5, full: (set) => full.get(set) ?? 5,
    skill: (level) => FORTE[Math.min(10, Math.max(1, level)) - 1]! / FORTE[9]!,
    alias: { shorekeeper: "the-shorekeeper", rover: (c) => `rover-${(c.element ?? "spectro").toLowerCase()}` },
    along: (id) => (id.startsWith("rover-") ? ELEMENTS.map((e) => `rover-${e}`) : []),
    words: {
      set: "# pieces of", skills: "Forte", copies: "S",
      stats: { atk: "ATK%", hp: "HP%", def: "DEF%", cr: "Crit. Rate", cd: "Crit. DMG", er: "Energy Regen", heal: "Healing Bonus" },
      places: { four: "The Cost 4 Echo", five: "The Cost 3 Echoes", six: "The Cost 1 Echoes" },
    },
  };
};
