// How Star Rail writes down what somebody wears, and what it is worth there. The numbers are the game's own.
import type { Facts } from "../core/own.ts";

/** How hard a trace hits at levels 1 to 10, and a little more for each level that Eidolons add. */
const TRACE = [0.5, 0.55, 0.6, 0.65, 0.7, 0.75, 0.8125, 0.875, 0.9375, 1];
const PATHS = ["destruction", "preservation", "harmony", "remembrance", "elation", "finality"];

export const facts = (): Facts => ({
  top: [80, 80, 15],
  places: { Body: "body", Feet: "feet", "Planar Sphere": "sphere", "Link Rope": "rope" },
  mains: {
    "CRIT Rate%": ["cr", 32.4], "CRIT DMG%": ["cd", 64.8], "ATK%": ["atk", 43.2], "HP%": ["hp", 43.2], "DEF%": ["def", 54], "Effect Hit Rate%": ["ehr", 43.2], SPD: ["spdf", 25], "Break Effect%": ["be", 64.8],
    "Energy Regeneration Rate%": ["err", 19.4], "Outgoing Healing Boost%": ["heal", 34.5], "* DMG Boost%": ["own", 38.8],
  },
  stats: { "CRIT Rate%": ["cr", 2.92], "CRIT DMG%": ["cd", 5.83], "ATK%": ["atk", 3.89], "HP%": ["hp", 3.89], "DEF%": ["def", 4.86], SPD: ["spdf", 2.3], "Effect Hit Rate%": ["ehr", 3.89], "Break Effect%": ["be", 5.83], ATK: ["atk", 45], HP: ["hp", 86], DEF: ["def", 49] },
  worn: 4, full: () => 4, extra: (place) => place === "Planar Sphere" || place === "Link Rope",
  // Basic attacks and techniques hardly count for anybody. What a memosprite does ends at level 6.
  skill: (level, name) => (/^(basic|technique)/i.test(name) ? undefined : /^memosprite/i.test(name) ? 0.5 + 0.1 * (Math.min(8, Math.max(1, level)) - 1) : level > 10 ? 1 + 0.05 * (Math.min(15, level) - 10) : TRACE[Math.max(1, level) - 1]!),
  alias: { aeonaha: "aha", evernight: "march-7th-evernight", fugue: "tingyun-fugue", march7thpreservation: "march-7th", march7thhunt: "march-7th-swordmaster", topaz: "topaz", trailblazer: "trailblazer-destruction" },
  along: (id) => (id.startsWith("trailblazer-") ? PATHS.map((p) => `trailblazer-${p}`) : []),
  words: {
    set: "4 pieces of", extra: "Ornaments:", skills: "traces", copies: "E",
    stats: { atk: "ATK%", hp: "HP%", def: "DEF%", cr: "CRIT Rate", cd: "CRIT DMG", ehr: "Effect Hit Rate", spdf: "SPD", be: "Break Effect", err: "Energy Regeneration", heal: "Healing" },
    places: { body: "Body", feet: "Feet", sphere: "Sphere", rope: "Rope" },
  },
});
