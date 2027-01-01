import type { GameContent } from "../screens/types";

// Sample numbers for looking at the design. None of them are real, and nothing here is game logic.
export const content: GameContent = {
  id: "zenless", name: "Zenless Zone Zero", short: "Zenless", account: "Main account", server: "Europe",
  energies: [{ id: "energy", sure: "Estimated", name: "Battery Charge", short: "Battery", now: 231, cap: 240, full: "54m", at: "today at 20:37", spends: [20, 40, 60], extra: { name: "Engagement", now: 300, cap: 400, note: "One more errand to go" } }],
  headline: "Battery is nearly full",
  lists: [
    { name: "Today", daily: true, ends: "ends in 8h 17m", items: [{ id: "t1", name: "Scratch card", done: 1 }, { id: "t2", name: "Open the video store", done: 1 }, { id: "t3", name: "Cup of coffee" }, { id: "t4", name: "HoYoLAB check-in", done: 1 }] },
    { name: "This week", ends: "ends in 8h 17m", items: [{ id: "t5", name: "Notorious Hunt", times: 3, done: 1 }, { id: "t6", name: "Hollow Zero bounty", done: 1 }, { id: "t7", name: "New Eridu City Fund tasks" }] },
  ],
  timers: [{ name: "Video store sales", left: "8h 17m", share: 0.65 }, { name: "Bangboo errand", left: "2h 30m", share: 0.87 }],
  challenges: [{ name: "Shiyu Defense", left: "11 days", done: 6, of: 7, unit: "S ranks" }, { name: "Deadly Assault", left: "4 days", done: 7, of: 9, unit: "stars" }, { name: "Hollow Zero", left: "8 hours", done: 8, of: 12, unit: "stages" }],
  pulls: {
    one: "Search", many: "Searches",
    banners: [
      { id: "exclusive", name: "Exclusive", prize: "S-rank", since: 24, soft: 74, hard: 90, featured: "the featured one", sure: false, saved: 37, tries: 37, chance: "17%", chanceSure: "Estimated", most: 156, mostCost: "24,960 Polychromes", pays: [{ id: "main", name: "Polychromes", have: 5920 }, { id: "ticket", name: "Encrypted Master Tapes", have: 0 }], last: [{ name: "Featured agent", pulls: 77, won: true }, { name: "Standard agent", pulls: 75, won: false }] },
      { id: "w-engine", name: "W-Engine", prize: "S-rank", since: 51, soft: 65, hard: 80, featured: "the featured one", sure: false, saved: 37, tries: 37, chance: "74%", chanceSure: "Estimated", most: 109, mostCost: "17,440 Polychromes", pays: [{ id: "main", name: "Polychromes", have: 5920 }, { id: "ticket", name: "Encrypted Master Tapes", have: 0 }], last: [{ name: "Featured W-Engine", pulls: 61, won: true }] },
      { id: "bangboo", name: "Bangboo", prize: "S-rank", since: 33, soft: 65, hard: 80, saved: 37, tries: 37, chance: "79%", chanceSure: "Estimated", most: 47, mostCost: "7,520 Polychromes", pays: [{ id: "main", name: "Polychromes", have: 5920 }, { id: "ticket", name: "Encrypted Master Tapes", have: 0 }], last: [{ name: "Chosen Bangboo", pulls: 68 }] },
      { id: "stable", name: "Stable", prize: "S-rank", since: 48, soft: 74, hard: 90, saved: 37, tries: 37, chance: "86%", chanceSure: "Estimated", most: 42, mostCost: "6,720 Polychromes", pays: [{ id: "main", name: "Polychromes", have: 5920 }, { id: "ticket", name: "Encrypted Master Tapes", have: 0 }], last: [{ name: "Standard agent", pulls: 79 }] },
    ],
  },
  team: {
    score: 95, name: "Quick stun, big finish",
    good: ["Stuns fast", "Chain attacks line up"], weak: ["Hard to play against flying enemies"],
    slots: [{ role: "Main damage", kind: "Ether, Attack", tone: "#e0608f", level: "Level 60" }, { role: "Stun", kind: "Electric, Stun", tone: "#5ea4ec", level: "Level 60" }, { role: "Support", kind: "Physical, Support", tone: "#e3b549", level: "Level 50" }],
    helper: "Bangboo",
    others: [{ name: "Double Anomaly", score: 90 }, { name: "Ice burst", score: 79 }, { name: "Fire with shield", score: 71 }],
  },
  backlog: {
    pulls: 52, parts: [{ name: "Exploration", pulls: 23 }, { name: "Story and quests", pulls: 18 }, { name: "Events running now", pulls: 11 }],
    areas: [{ name: "Waifei Peninsula", share: 0.53, pulls: 12 }, { name: "Scott Outpost", share: 0.74, pulls: 6 }, { name: "Lumina Square", share: 0.88, pulls: 3 }, { name: "Sixth Street", share: 0.94, pulls: 2 }],
    events: [{ name: "Main version event", ends: "16 days left", pulls: 7 }, { name: "Arcade event", ends: "5 days left", pulls: 2 }, { name: "Login gifts", ends: "8 days left", pulls: 2 }],
  },
  leaksOn: true,
  leaks: [
    { version: "The next version", begins: { iso: "2027-01-13", day: "13 January", left: "in 17 days", sure: "Rule of thumb" },
      people: [{ id: "new-one", name: "Somebody New", kind: "Character", about: ["S-rank", "Ice", "Anomaly"] }, { id: "new-arm", name: "Frozen Engine", kind: "Weapon", about: ["S-rank", "Anomaly"] }],
      items: [{ id: "1", name: "Who comes back in the second half", kind: "Banner", note: "Sample text about two returning characters.", by: "Sample source", when: "2h ago", fresh: true }, { id: "2", name: "Scenes from the next chapter", kind: "Story", note: "Sample text that gives the story away.", by: "Sample source", when: "20 December", spoiler: true }] },
    { version: "No version named", people: [], items: [{ id: "3", name: "Another part of New Eridu", kind: "World", note: "Sample text about a place nobody has seen yet.", by: "Sample source", when: "18 December" }] },
  ],
  leaksFrom: "Sample text that says where it comes from and how fresh it is.",
  next: [{ hours: 0.9, time: "20:37", what: "Battery full" }, { hours: 2.5, time: "22:13", what: "Bangboo errand is done" }],
};
