import type { GameContent, Person, TeamsView } from "../screens/types";
import teams from "./teams.json";
import { paying } from "./paying";

// Sample numbers for looking at the design. None of them are real, and nothing here is game logic.
const stats = [{ id: "cr", name: "Crit. Rate", on: true }, { id: "cd", name: "Crit. DMG", on: true }, { id: "er", name: "Energy Regen", on: true }, { id: "hp", name: "HP%", on: true }, { id: "atk", name: "ATK%", on: false }];
const tones: Record<string, string> = { Glacio: "#7fd0f0", Fusion: "#f0785a", Electro: "#b98af2", Aero: "#63dcb4", Spectro: "#f3dc86", Havoc: "#e0608f" };
const person = (id: string, name: string, group: string, weapon: string, level: number, rank: number, rarity = 5): Person => ({ id, name, group, kind: `${group}, ${weapon}`, tone: tones[group], level, rank: `S${rank}`, rarity, skills: [], ranks: Array.from({ length: 6 }, (_, i) => ({ on: i < rank })), sets: [], pieces: [], stats });
const echo = (slot: string, name: string, level: number, main: string, subs: string[], score: string) => ({ slot, name, level, main, subs, score });
const worn = [
  echo("Cost 4", "Large Echo", 25, "Healing Bonus 26.4%", ["Crit. Rate 8.1%", "Crit. DMG 17.4%", "HP 9.4%", "Energy Regen 10.8%", "DEF 50"], "82%"),
  echo("Cost 3", "Swift Echo", 25, "Energy Regen 32%", ["Crit. DMG 15%", "HP 8.6%", "Crit. Rate 6.9%", "ATK 40", "Energy Regen 9.2%"], "71%"),
  echo("Cost 3", "Quiet Echo", 25, "Energy Regen 32%", ["HP 10.1%", "Crit. DMG 12.6%", "HP 430", "Crit. Rate 7.5%", "ATK 7.9%"], "64%"),
  echo("Cost 1", "Small Echo", 25, "HP 22.8%", ["Crit. Rate 9.3%", "Energy Regen 11.6%", "Crit. DMG 13.8%", "DEF 60", "HP 7.9%"], "77%"),
  echo("Cost 1", "Tiny Echo", 20, "HP 20.1%", ["ATK 30", "Crit. DMG 18.6%", "DEF 8.1%", "Energy Regen 8.4%"], "48%"),
];
const pays = [{ id: "main", name: "Astrite", have: 4320 }, { id: "ticket", name: "Radiant Tides", have: 13 }];

export const content: GameContent = {
  ...paying("Astrite", "Convene", "Convenes", "Waveplates"),
  id: "wuthering-waves", name: "Wuthering Waves", short: "Wuthering", account: "Main", server: "Europe",
  energies: [{ id: "energy", name: "Waveplates", short: "Waveplates", now: 186, cap: 240, full: "5h 24m", at: "today at 23:05", sure: "Estimated", spends: [40, 60], extra: { name: "Waveplate Crystals", now: 36, cap: 480, note: "They fill only once Waveplates are full, one every 12 minutes" } }],
  headline: "15 boosted Echo drops, 6 still to use",
  lists: [
    { name: "Today", daily: true, ends: "ends in 10h 19m", items: [{ id: "w1", name: "Daily activity", note: "80 of 100 points" }, { id: "w2", name: "Spend Waveplates", done: 1 }, { id: "w3", name: "Synthesis" }] },
    { name: "This week", ends: "ends in 6 days", items: [{ id: "w4", name: "Weekly Challenges", times: 3, done: 1 }, { id: "w5", name: "Boosted Echo drops", times: 15, done: 9 }, { id: "w6", name: "Weekly activity", done: 1 }] },
  ],
  timers: [],
  challenges: [{ name: "Tower of Adversity", left: "16 days", done: 27, of: 30, unit: "crests" }, { name: "Whimpering Wastes", left: "9 days", done: 8, of: 12, unit: "stages" }, { name: "Endstate Matrix", left: "23 days", done: 1, of: 2, unit: "goals" }],
  pulls: {
    one: "Convene", many: "Convenes",
    banners: [
      { id: "character", name: "Resonator", prize: "5-star Resonator", since: 52, soft: 66, hard: 80, featured: "the featured one", sure: true, saved: 40, tries: 40, chance: "100%", chanceSure: "Certain, because the next one is guaranteed", most: 28, mostCost: "4,480 Astrite", pays, last: [{ name: "Standard Resonator", pulls: 71, won: false }, { name: "Featured Resonator", pulls: 44, won: true }] },
      { id: "weapon", name: "Weapon", prize: "5-star weapon", since: 21, soft: 66, hard: 80, saved: 40, tries: 40, chance: "28%", chanceSure: "Estimated", most: 59, mostCost: "9,440 Astrite", pays, note: "A 5-star here is always the featured weapon, so there is nothing to lose." },
      { id: "standard", name: "Standard", prize: "5-star", since: 9, soft: 66, hard: 80, saved: 40, tries: 40, chance: "27%", chanceSure: "Estimated", most: 71, mostCost: "11,360 Astrite", pays },
    ],
    running: [{ name: "Resonator", ends: "9 days left", prizes: [{ name: "Featured Resonator" }] }, { name: "Resonator, second banner", ends: "9 days left", prizes: [{ name: "Another Resonator" }] }],
  },
  roster: {
    one: "Resonator", many: "Resonators", gear: "Weapon", pieces: "Echoes", skills: "Forte", maxLevel: 90, maxRank: 6,
    people: [
      { ...person("p1", "Resonator A", "Spectro", "Rectifier", 90, 2), gear: { name: "A 5-star Rectifier", note: "Level 90, R1, 5 stars" }, skills: [{ name: "Normal Attack", level: 6 }, { name: "Resonance Skill", level: 10 }, { name: "Forte Circuit", level: 8 }, { name: "Resonance Liberation", level: 10 }, { name: "Intro Skill", level: 9 }], sets: ["Cost 12 of 12", "5 of one set"], pieces: worn, score: "68%" },
      person("p2", "Resonator B", "Glacio", "Pistols", 90, 0), person("p3", "Resonator C", "Fusion", "Sword", 90, 1), person("p4", "Resonator D", "Aero", "Sword", 90, 0),
      person("p5", "Resonator E", "Havoc", "Rectifier", 80, 0), person("p6", "Resonator F", "Electro", "Broadblade", 80, 0), person("p7", "Resonator G", "Spectro", "Gauntlets", 70, 0), person("p8", "Resonator H", "Fusion", "Sword", 70, 0),
      person("p9", "Resonator I", "Glacio", "Sword", 70, 6, 4), person("p10", "Resonator J", "Havoc", "Sword", 60, 3, 4), person("p11", "Resonator K", "Glacio", "Rectifier", 60, 4, 4), person("p12", "Resonator L", "Fusion", "Pistols", 40, 2, 4),
    ],
  },
  planner: {
    goals: [{ id: "p5", name: "Resonator E", text: "Level 90, weapon 90, Forte 9", tone: tones.Havoc }],
    groups: [
      { name: "Costs Waveplates", today: true, items: [{ id: "n1", name: "Weekly boss material", left: 9, note: "Weekly Challenge, 60 each, 2 left this week" }, { id: "n2", name: "World boss material", left: 14, note: "60 Waveplates each, about 4 runs" }, { id: "n3", name: "Forgery material", left: 22, note: "Forgery Challenge, 40 Waveplates each" }] },
      { name: "Free, out in the world", items: [{ id: "n4", name: "Regional plant", left: 34, note: "Back every 48 hours" }, { id: "n5", name: "Enemy drop", left: 41, note: "Also on the way to 3 missing Echoes" }] },
    ],
    days: [{ id: "any", name: "Any day" }],
  },
  album: {
    name: "Echoes", one: "Echo", many: "Echoes", kinds: ["Cost 4", "Cost 3", "Cost 1"], found: 203, of: 209,
    luck: { id: "w5", name: "boosted drops left this week", left: 6, of: 15, note: "The big ones drop more often until these are used. Back on Monday at 04:00." },
    items: [
      { name: "Missing Echo A", kind: "Cost 4", have: false, where: "Weekly Challenge, 1 fight waiting" }, { name: "Missing Echo B", kind: "Cost 4", have: false, where: "Open world, 60 Waveplates for the rest" },
      { name: "Missing Echo C", kind: "Cost 3", have: false, where: "Tacet Field" }, { name: "Missing Echo D", kind: "Cost 3", have: false, where: "Open world" },
      { name: "Missing Echo E", kind: "Cost 1", have: false, where: "Open world, in groups" }, { name: "Missing Echo F", kind: "Cost 1", have: false, where: "Open world, near water" },
      ...["Large Echo", "Swift Echo", "Quiet Echo", "Small Echo", "Tiny Echo", "Stone Echo", "Ember Echo", "Frost Echo", "Storm Echo", "Night Echo", "River Echo", "Glass Echo"].map((name, i) => ({ name, kind: ["Cost 4", "Cost 3", "Cost 1"][i % 3]!, have: true })),
    ],
  },
  bag: {
    name: "Bag", pieces: "Echoes", gear: "Weapon", stats, slots: ["Cost 4", "Cost 3", "Cost 1"], sets: [...new Set(worn.map((w) => w.name))],
    items: worn.map((w, i) => ({ ...w, set: w.name, who: i < 3 ? "Resonator A" : undefined, stars: 5 })),
    weapons: [], things: [], kinds: [],
  },
  leaksOn: false, leaks: [],
  next: [{ hours: 5.4, time: "23:05", what: "Waveplates full" }],
  team: teams["wuthering-waves"] as unknown as TeamsView,
};
