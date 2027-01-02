// How Genshin writes down what somebody wears, and what it is worth there. The numbers are the game's own.
import type { Facts } from "../core/own.ts";

/** How hard a talent hits at levels 1 to 13. Everybody is worked out at 9. */
const TALENT = [1, 1.075, 1.15, 1.25, 1.325, 1.4, 1.5, 1.6, 1.7, 1.8, 1.9, 2, 2.125];
const ELEMENTS = ["anemo", "geo", "electro", "dendro", "hydro", "pyro", "cryo"], hero = (c: { element?: string }) => `traveler-${(c.element ?? "anemo").toLowerCase()}`;

export const facts = (): Facts => ({
  top: [90, 90, 20],
  places: { "Sands of Eon": "sands", "Goblet of Eonothem": "goblet", "Circlet of Logos": "circlet" },
  mains: {
    "ATK%": ["atk", 46.6], "HP%": ["hp", 46.6], "DEF%": ["def", 58.3], "Elemental Mastery": ["em", 186.5], "Energy Recharge%": ["er", 51.8], "CRIT Rate%": ["cr", 31.1], "CRIT DMG%": ["cd", 62.2],
    "Healing Bonus%": ["heal", 35.9], "Physical DMG Bonus%": ["phys", 58.3], "* DMG Bonus%": ["own", 46.6],
  },
  // An average roll of a five-star piece. A fixed amount counts by what it is worth on somebody with an ordinary weapon.
  stats: { "CRIT Rate%": ["cr", 3.31], "CRIT DMG%": ["cd", 6.62], "ATK%": ["atk%", 4.96], "HP%": ["hp%", 4.96], "DEF%": ["def%", 6.2], "Elemental Mastery": ["em", 19.82], "Energy Recharge%": ["er", 5.51], ATK: ["atk%", 44.6], HP: ["hp%", 651], DEF: ["def%", 47] },
  worn: 5, full: () => 4,
  skill: (level) => TALENT[Math.min(TALENT.length, Math.max(1, level)) - 1]! / TALENT[8]!,
  alias: { traveler: hero, aether: hero, lumine: hero },
  along: (id) => (id.startsWith("traveler-") ? ELEMENTS.map((e) => `traveler-${e}`) : []),
  words: {
    set: "4 pieces of", skills: "talents", copies: "C",
    stats: { atk: "ATK%", hp: "HP%", def: "DEF%", em: "Elemental Mastery", er: "Energy Recharge", cr: "CRIT Rate", cd: "CRIT DMG", heal: "Healing Bonus", phys: "Physical DMG" },
    places: { sands: "Sands", goblet: "Goblet", circlet: "Circlet" },
  },
});
