import type { GameContent } from "../screens/types";

// Sample numbers for looking at the design. None of them are real, and nothing here is game logic.
export const content: GameContent = {
  id: "star-rail", name: "Honkai: Star Rail", short: "Star Rail", account: "Main account", server: "Europe",
  energies: [{ id: "energy", sure: "Estimated", name: "Trailblaze Power", short: "Power", now: 218, cap: 300, full: "8h 12m", at: "tomorrow at 03:55", spends: [30, 40, 60], extra: { name: "Reserve", now: 1140, cap: 2400, note: "Fills once your Power is full" } }],
  headline: "One Echo of War left this week",
  lists: [
    { name: "Today", daily: true, ends: "ends in 8h 17m", items: [{ id: "t1", name: "Daily training", times: 5, done: 4 }, { id: "t2", name: "Send assignments", done: 1 }, { id: "t3", name: "Support reward" }, { id: "t4", name: "HoYoLAB check-in", done: 1 }] },
    { name: "This week", ends: "ends in 8h 17m", items: [{ id: "t5", name: "Echo of War", times: 3, done: 2 }, { id: "t6", name: "Universe points", done: 1 }, { id: "t7", name: "Nameless Honor missions" }] },
  ],
  timers: [{ name: "Assignments", left: "6h 5m", share: 0.7 }, { name: "Next Reserve point", left: "after Power is full", share: 0 }],
  challenges: [{ name: "Memory of Chaos", left: "15 days", done: 34, of: 36, unit: "stars" }, { name: "Pure Fiction", left: "29 days", done: 12, of: 12, unit: "stars" }, { name: "Apocalyptic Shadow", left: "1 day", done: 9, of: 12, unit: "stars" }],
  pulls: {
    one: "Warp", many: "Warps",
    banners: [
      { id: "character", name: "Character", prize: "5-star", since: 67, soft: 74, hard: 90, featured: "the featured one", sure: true, saved: 52, tries: 52, chance: "97%", chanceSure: "Estimated", most: 23, mostCost: "3,680 Stellar Jade", pays: [{ id: "main", name: "Stellar Jade", have: 8320 }, { id: "ticket", name: "Star Rail Special Passes", have: 0 }], last: [{ name: "Standard character", pulls: 71, won: false }, { name: "Featured character", pulls: 80, won: true }, { name: "Featured character", pulls: 35, won: true }] },
      { id: "light-cone", name: "Light Cone", prize: "5-star", since: 8, soft: 66, hard: 80, featured: "the featured one", sure: false, saved: 52, tries: 52, chance: "31%", chanceSure: "Estimated", most: 152, mostCost: "24,320 Stellar Jade", pays: [{ id: "main", name: "Stellar Jade", have: 8320 }, { id: "ticket", name: "Star Rail Special Passes", have: 0 }], last: [{ name: "Featured Light Cone", pulls: 64, won: true }] },
      { id: "stellar", name: "Stellar", prize: "5-star", since: 29, soft: 74, hard: 90, saved: 52, tries: 52, chance: "79%", chanceSure: "Estimated", most: 61, mostCost: "9,760 Stellar Jade", pays: [{ id: "main", name: "Stellar Jade", have: 8320 }, { id: "ticket", name: "Star Rail Special Passes", have: 0 }], last: [{ name: "Standard Light Cone", pulls: 77 }, { name: "Standard character", pulls: 52 }] },
    ],
  },
  team: {
    score: 87, name: "Follow-up attacks",
    good: ["Turns come often", "Breaks shields quickly"], weak: ["Short on skill points"],
    slots: [{ role: "Main damage", kind: "Fire, The Hunt", tone: "#e2705d", level: "Level 80" }, { role: "Second damage", kind: "Imaginary, Nihility", tone: "#dfc25a", level: "Level 80" }, { role: "Support", kind: "Wind, Harmony", tone: "#62c7a5", level: "Level 80" }, { role: "Healer", kind: "Quantum, Abundance", tone: "#8a7be6", level: "Level 70" }],
    others: [{ name: "Super Break", score: 84 }, { name: "Damage over time", score: 73 }, { name: "Single big hitter", score: 70 }],
  },
  backlog: {
    pulls: 64, parts: [{ name: "Exploration", pulls: 31 }, { name: "Story and quests", pulls: 24 }, { name: "Events running now", pulls: 9 }],
    areas: [{ name: "Amphoreus", share: 0.38, pulls: 17 }, { name: "Penacony", share: 0.77, pulls: 9 }, { name: "The Xianzhou Luofu", share: 0.92, pulls: 4 }, { name: "Jarilo-VI", share: 0.98, pulls: 1 }],
    events: [{ name: "Main version event", ends: "12 days left", pulls: 6 }, { name: "Double drops", ends: "3 days left", pulls: 0 }, { name: "Login gifts", ends: "6 days left", pulls: 3 }],
  },
  leaksOn: true,
  leaks: [
    { version: "Next version", when: "in about 4 weeks", items: [{ name: "New 5-star character", kind: "Ice, Remembrance", note: "Brings a companion into battle, sample text." }, { name: "New relic set", kind: "Gear", note: "Made for follow-up attacks, sample text." }] },
    { version: "The one after", when: "in about 10 weeks", items: [{ name: "New world", kind: "Story", note: "The next stop of the train, sample text." }] },
  ],
  next: [{ hours: 6.1, time: "01:48", what: "Assignments are back" }, { hours: 8.2, time: "03:55", what: "Power is full" }],
};
