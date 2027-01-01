import type { GameContent } from "../screens/types";

// Sample numbers for looking at the design. None of them are real, and nothing here is game logic.
export const content: GameContent = {
  id: "genshin", name: "Genshin Impact", short: "Genshin", account: "Main account", server: "Europe",
  energies: [{ id: "energy", sure: "Estimated", name: "Original Resin", short: "Resin", now: 124, cap: 200, full: "10h 8m", at: "tomorrow at 05:51", spends: [20, 40, 60] }],
  headline: "Theater resets in 4 days",
  lists: [
    { name: "Today", daily: true, ends: "ends in 8h 17m", items: [{ id: "t1", name: "Daily commissions", times: 4, done: 3 }, { id: "t2", name: "Katheryne's reward" }, { id: "t3", name: "Spend some Resin", done: 1 }, { id: "t4", name: "HoYoLAB check-in", done: 1 }] },
    { name: "This week", ends: "ends in 8h 17m", items: [{ id: "t5", name: "Weekly bosses at half Resin", times: 3, done: 2 }, { id: "t6", name: "Reputation bounties" }, { id: "t7", name: "Battle Pass missions", done: 1 }] },
  ],
  timers: [{ name: "Expeditions", left: "3h 40m", share: 0.82 }, { name: "Parametric Transformer", left: "2d 6h", share: 0.67 }, { name: "Teapot coins full", left: "19h", share: 0.45 }],
  challenges: [{ name: "Spiral Abyss", left: "20 days", done: 33, of: 36, unit: "stars" }, { name: "Imaginarium Theater", left: "4 days", done: 8, of: 10, unit: "acts" }, { name: "Stygian Onslaught", left: "30 days", done: 4, of: 6, unit: "levels" }],
  pulls: {
    one: "Wish", many: "Wishes",
    banners: [
      { id: "character", name: "Character", prize: "5-star", since: 41, soft: 74, hard: 90, featured: "the featured one", sure: false, saved: 71, tries: 71, chance: "57%", chanceSure: "Estimated", most: 139, mostCost: "22,240 Primogems", pays: [{ id: "main", name: "Primogems", have: 11360 }, { id: "ticket", name: "Intertwined Fates", have: 0 }], last: [{ name: "Featured character", pulls: 76, won: true }, { name: "Standard character", pulls: 79, won: false }, { name: "Featured character", pulls: 22, won: true }] },
      { id: "weapon", name: "Weapon", prize: "5-star", since: 12, soft: 63, hard: 80, featured: "your charted weapon", sure: true, saved: 71, tries: 71, chance: "68%", chanceSure: "Estimated", most: 68, mostCost: "10,880 Primogems", pays: [{ id: "main", name: "Primogems", have: 11360 }, { id: "ticket", name: "Intertwined Fates", have: 0 }], last: [{ name: "Other featured weapon", pulls: 66, won: false }, { name: "Charted weapon", pulls: 58, won: true }] },
      { id: "standard", name: "Standard", prize: "5-star", since: 63, soft: 74, hard: 90, saved: 71, tries: 71, chance: "100%", chanceSure: "Estimated", most: 27, mostCost: "4,320 Primogems", pays: [{ id: "main", name: "Primogems", have: 11360 }, { id: "ticket", name: "Intertwined Fates", have: 0 }], last: [{ name: "Standard weapon", pulls: 81 }, { name: "Standard character", pulls: 74 }] },
    ],
  },
  team: {
    score: 92, name: "Vaporize burst",
    good: ["Strong reactions", "Energy comes back fast"], weak: ["Weak healing"],
    slots: [{ role: "Main damage", kind: "Pyro, polearm", tone: "#e0714f", level: "Level 90" }, { role: "Off-field damage", kind: "Hydro, sword", tone: "#4aa6dc", level: "Level 90" }, { role: "Support", kind: "Anemo, catalyst", tone: "#5fc9ab", level: "Level 80" }, { role: "Shield", kind: "Geo, polearm", tone: "#d9ae4f", level: "Level 70" }],
    others: [{ name: "Freeze control", score: 88 }, { name: "Bloom with double Dendro", score: 81 }, { name: "Geo core", score: 64 }],
  },
  backlog: {
    pulls: 86, parts: [{ name: "Exploration", pulls: 47 }, { name: "Story and quests", pulls: 28 }, { name: "Events running now", pulls: 11 }],
    areas: [{ name: "Natlan", share: 0.42, pulls: 21 }, { name: "Fontaine", share: 0.71, pulls: 14 }, { name: "Sumeru", share: 0.86, pulls: 9 }, { name: "Inazuma", share: 0.95, pulls: 3 }],
    events: [{ name: "Main version event", ends: "9 days left", pulls: 6 }, { name: "Combat event", ends: "4 days left", pulls: 3 }, { name: "Web event", ends: "2 days left", pulls: 2 }],
  },
  bag: {
    name: "Bag", pieces: "Artifacts", gear: "Weapon", stats: [{ id: "a", name: "CRIT Rate%", on: true }, { id: "b", name: "CRIT DMG%", on: true }, { id: "c", name: "ATK%", on: false }], slots: ["Flower", "Sands"], sets: ["Marechaussee Hunter"],
    items: [{ slot: "Sands", name: "Sample", set: "Sample Set", stars: 5, level: 20, main: "HP 46.6%", subs: ["CRIT DMG 21.0%", "CRIT Rate 10.1%"], score: "76%", who: "Main damage" }, { slot: "Flower", name: "Sample", set: "Sample Set", stars: 5, level: 0, main: "HP 717", subs: ["CRIT Rate 3.9%", "ATK 14"], score: "14%", left: "5 upgrades to go" }],
    weapons: [{ name: "Sample spear", note: "Level 90, R1, Main damage" }], things: [{ name: "Sample flower", count: 28 }], kinds: [],
  },
  planner: {
    goals: [{ id: "a", name: "Main damage", text: "Level 90, weapon 90, talents 9", tone: "#e0714f" }],
    groups: [
      { name: "Open today", today: true, items: [{ id: "1", name: "Guide to a sample virtue", left: 14, note: "Sample domain, for Main damage" }] },
      { name: "Any day", items: [{ id: "2", name: "Sample flower", left: 32, note: "for Main damage" }] },
    ],
    days: [{ id: "", name: "Any day" }],
  },
  roster: {
    one: "Character", many: "Characters", gear: "Weapon", pieces: "Artifacts", skills: "Talents", maxLevel: 100, maxRank: 6,
    people: [
      { id: "a", name: "Main damage", rarity: 5, level: 90, rank: "C1", kind: "Pyro, Polearm", tone: "#e0714f", group: "Pyro", ranks: [], gear: { name: "Sample spear", note: "Level 90, R1, 5 stars" }, skills: [{ name: "Normal attack", level: 10 }, { name: "Skill", level: 10 }, { name: "Burst", level: 8 }], sets: ["4 of Sample Set"], score: "64%", stats: [{ id: "a", name: "CRIT Rate%", on: true }, { id: "b", name: "ATK%", on: false }],
        pieces: ["Flower", "Plume", "Sands", "Goblet", "Circlet"].map((slot, i) => ({ slot, name: `Sample ${slot}`, level: 20, main: ["HP 4,780", "ATK 311", "HP 46.6%", "Pyro DMG 46.6%", "CRIT Rate 31.1%"][i]!, subs: ["CRIT DMG 21.0%", "ATK 5.8%", "Energy Recharge 11.0%", "DEF 23"], score: "64%" })) },
      { id: "b", name: "Off-field damage", rarity: 4, level: 80, rank: "C6", kind: "Hydro, Sword", tone: "#4aa6dc", ranks: [], skills: [], sets: [], pieces: [], stats: [] },
      { id: "c", name: "Support", rarity: 4, level: 80, rank: "C4", kind: "Anemo, Catalyst", tone: "#5fc9ab", ranks: [], skills: [], sets: [], pieces: [], stats: [] },
      { id: "d", name: "Shield", rarity: 5, level: 70, rank: "C0", kind: "Geo, Polearm", tone: "#d9ae4f", ranks: [], skills: [], sets: [], pieces: [], stats: [] },
    ],
  },
  leaksOn: true,
  leaks: [
    { version: "The next version", begins: { iso: "2027-01-27", day: "27 January", left: "in 31 days", sure: "Rule of thumb" },
      people: [{ id: "new-one", name: "Somebody New", kind: "Character", about: ["5-star", "Cryo", "Sword"] }, { id: "new-arm", name: "A Sword Like Glass", kind: "Weapon", about: ["5-star", "Sword"] }],
      items: [{ id: "1", name: "Who comes back in the second half", kind: "Banner", note: "Sample text about two returning characters.", by: "Sample source", when: "2h ago", fresh: true }, { id: "2", name: "Scenes from the next chapter", kind: "Story", note: "Sample text that gives the story away.", by: "Sample source", when: "20 December", spoiler: true }] },
    { version: "No version named", people: [], items: [{ id: "3", name: "A snowy region with its own reputation", kind: "World", note: "Sample text about a place nobody has seen yet.", by: "Sample source", when: "18 December" }] },
  ],
  leaksFrom: "Sample text that says where it comes from and how fresh it is.",
  next: [{ hours: 3.7, time: "23:23", what: "Expeditions are back" }, { hours: 10.1, time: "05:51", what: "Resin full" }],
};
