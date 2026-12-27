import type { GameContent } from "../screens/types";

// Sample numbers for looking at the design. None of them are real, and nothing here is game logic.
export const content: GameContent = {
  account: "Main account", server: "Europe",
  energy: { name: "Original Resin", short: "Resin", now: 124, cap: 200, full: "10h 8m", at: "tomorrow at 05:51", spends: [20, 40, 60] },
  headline: "Theater resets in 4 days",
  lists: [
    { name: "Today", ends: "ends in 8h 17m", items: [{ name: "Daily commissions", times: 4, done: 3 }, { name: "Katheryne's reward" }, { name: "Spend some Resin", done: 1 }, { name: "HoYoLAB check-in", done: 1 }] },
    { name: "This week", ends: "ends in 8h 17m", items: [{ name: "Weekly bosses at half Resin", times: 3, done: 2 }, { name: "Reputation bounties" }, { name: "Battle Pass missions", done: 1 }] },
  ],
  timers: [{ name: "Expeditions", left: "3h 40m", share: 0.82 }, { name: "Parametric Transformer", left: "2d 6h", share: 0.67 }, { name: "Teapot coins full", left: "19h", share: 0.45 }],
  trials: [{ name: "Spiral Abyss", ends: "20 days", done: 33, of: 36, unit: "stars" }, { name: "Imaginarium Theater", ends: "4 days", done: 8, of: 10, unit: "acts" }, { name: "Stygian Onslaught", ends: "30 days", done: 4, of: 6, unit: "levels" }],
  pulls: {
    word: "Wish", many: "Wishes", currency: "Primogems", saved: 11360, savedPulls: 71,
    banners: [
      { name: "Character", since: 41, soft: 74, hard: 90, chance: "57%", most: 139, sure: false, prize: "5-star", last: [{ name: "Featured character", pulls: 76, won: true }, { name: "Standard character", pulls: 79, won: false }, { name: "Featured character", pulls: 22, won: true }] },
      { name: "Weapon", since: 12, soft: 63, hard: 80, chance: "68%", most: 68, sure: true, prize: "5-star", last: [{ name: "Other featured weapon", pulls: 66, won: false }, { name: "Charted weapon", pulls: 58, won: true }] },
      { name: "Standard", since: 63, soft: 74, hard: 90, chance: "100%", most: 27, sure: null, prize: "5-star", last: [{ name: "Standard weapon", pulls: 81, won: null }, { name: "Standard character", pulls: 74, won: null }] },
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
  leaks: [
    { version: "Next version", when: "in about 5 weeks", items: [{ name: "New 5-star character", kind: "Cryo, sword", note: "Fights off the field, sample text." }, { name: "Returning 5-star", kind: "Second half", note: "Rerun with their own weapon, sample text." }] },
    { version: "The one after", when: "in about 11 weeks", items: [{ name: "New area", kind: "Map", note: "A snowy region with its own reputation, sample text." }] },
  ],
  next: [{ hours: 3.7, time: "23:23", what: "Expeditions are back" }, { hours: 10.1, time: "05:51", what: "Resin is full" }],
};
