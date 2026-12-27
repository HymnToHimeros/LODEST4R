import type { GameContent } from "../screens/types";

// Sample numbers for looking at the design. None of them are real, and nothing here is game logic.
export const content: GameContent = {
  account: "Main account", server: "Europe",
  energy: { name: "Battery Charge", short: "Battery", now: 231, cap: 240, full: "54m", at: "today at 20:37", spends: [20, 40, 60], extra: { name: "Engagement", now: 300, cap: 400, note: "One more errand to go" } },
  headline: "Battery is nearly full",
  lists: [
    { name: "Today", ends: "ends in 8h 17m", items: [{ name: "Scratch card", done: 1 }, { name: "Open the video store", done: 1 }, { name: "Cup of coffee" }, { name: "HoYoLAB check-in", done: 1 }] },
    { name: "This week", ends: "ends in 8h 17m", items: [{ name: "Notorious Hunt", times: 3, done: 1 }, { name: "Hollow Zero bounty", done: 1 }, { name: "New Eridu City Fund tasks" }] },
  ],
  timers: [{ name: "Video store sales", left: "8h 17m", share: 0.65 }, { name: "Bangboo errand", left: "2h 30m", share: 0.87 }],
  trials: [{ name: "Shiyu Defense", ends: "11 days", done: 6, of: 7, unit: "S ranks" }, { name: "Deadly Assault", ends: "4 days", done: 7, of: 9, unit: "stars" }, { name: "Hollow Zero", ends: "8 hours", done: 8, of: 12, unit: "stages" }],
  pulls: {
    word: "Search", many: "Searches", currency: "Polychromes", saved: 5920, savedPulls: 37,
    banners: [
      { name: "Exclusive", since: 24, soft: 74, hard: 90, chance: "17%", most: 156, sure: false, prize: "S-rank", last: [{ name: "Featured agent", pulls: 77, won: true }, { name: "Standard agent", pulls: 75, won: false }] },
      { name: "W-Engine", since: 51, soft: 65, hard: 80, chance: "74%", most: 109, sure: false, prize: "S-rank", last: [{ name: "Featured W-Engine", pulls: 61, won: true }] },
      { name: "Bangboo", since: 33, soft: 65, hard: 80, chance: "79%", most: 47, sure: null, prize: "S-rank", last: [{ name: "Chosen Bangboo", pulls: 68, won: null }] },
      { name: "Stable", since: 48, soft: 74, hard: 90, chance: "86%", most: 42, sure: null, prize: "S-rank", last: [{ name: "Standard agent", pulls: 79, won: null }] },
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
  leaks: [
    { version: "Next version", when: "in about 3 weeks", items: [{ name: "New S-rank agent", kind: "Ice, Anomaly", note: "Joins an existing faction, sample text." }, { name: "New Bangboo", kind: "Helper", note: "Pulls enemies together, sample text." }] },
    { version: "The one after", when: "in about 9 weeks", items: [{ name: "New district", kind: "City", note: "Another part of New Eridu, sample text." }] },
  ],
  next: [{ hours: 0.9, time: "20:37", what: "Battery is full" }, { hours: 2.5, time: "22:13", what: "Bangboo errand is done" }],
};
