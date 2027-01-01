// How Zenless Zone Zero writes down what somebody wears, and what it is worth there. The numbers are the game's own.
import type { Facts } from "../core/own.ts";

export const facts = (): Facts => ({
  top: [60, 60, 15],
  places: { "Slot 4": "four", "Slot 5": "five", "Slot 6": "six" },
  mains: {
    "CRIT Rate%": ["cr", 24], "CRIT DMG%": ["cd", 48], "ATK%": ["atk", 30], "HP%": ["hp", 30], "DEF%": ["def", 48], "Anomaly Proficiency": ["ap", 92], "PEN Ratio%": ["pen", 24], "Anomaly Mastery%": ["am", 30],
    "Impact%": ["imp", 18], "Energy Regen%": ["er", 60], "* DMG Bonus%": ["own", 30],
  },
  stats: { "CRIT Rate%": ["cr", 2.4], "CRIT DMG%": ["cd", 4.8], "ATK%": ["atkp", 3], "HP%": ["hpp", 3], "DEF%": ["defp", 4.8], "Anomaly Proficiency": ["ap", 9], ATK: ["atkp", 45], HP: ["hpp", 232], DEF: ["defp", 30], PEN: ["atkp", 27] },
  worn: 6, full: () => 4,
  // The core skill has seven steps, and even the first does most of what it is there for.
  skill: (level, name) => (/^core/i.test(name) ? 0.6 + 0.4 * (Math.min(7, Math.max(1, level)) - 1) / 6 : (1 + (Math.min(16, Math.max(1, level)) - 1) / 11) / 2),
  alias: { jane: "jane-doe", soldier0anby: "anby-demara-soldier-0", starlightbilly: "billy-starlight", anbydemara: "anby-demara", billykid: "billy-kid", nicoledemara: "nicole-demara", gracehoward: "grace-howard", ukinamiyuzuha: "ukinami-yuzuha" },
  like: { frost: "ice", auricink: "ether" },
  words: {
    set: "4 pieces of", skills: "skills", copies: "M",
    stats: { atk: "ATK%", hp: "HP%", def: "DEF%", cr: "CRIT Rate", cd: "CRIT DMG", ap: "Anomaly Proficiency", am: "Anomaly Mastery", pen: "PEN Ratio", imp: "Impact", er: "Energy Regen" },
    places: { four: "Slot 4", five: "Slot 5", six: "Slot 6" },
  },
});
