import type { GameContent, Person, TeamsView } from "../screens/types";
import teams from "./teams.json";
import { paying } from "./paying";

// Sample numbers for looking at the design. None of them are real, and nothing here is game logic.
const stats = [{ id: "cr", name: "CRIT Rate", on: true }, { id: "cd", name: "CRIT DMG", on: true }, { id: "atk", name: "ATK %", on: true }, { id: "sk", name: "Skill DMG Bonus", on: false }, { id: "br", name: "Break DMG Bonus", on: false }, { id: "hp", name: "HP %", on: false }];
const person = (id: string, name: string, kind: string, tone: string, level: number, rarity = 5): Person => ({ id, name, kind, tone, level, rank: "First copy", rarity, skills: [], ranks: [], sets: [], pieces: [], stats });
const pays = [{ id: "main", name: "Reactor Crystals", have: 6240 }];

export const content: GameContent = {
  ...paying("Reactor Crystals", "Revelation", "Revelations", "Vitality"),
  id: "silver-palace", name: "Silver Palace", short: "Silver Palace", account: "Main", server: "Europe",
  energies: [
    { id: "vitality", name: "Vitality", short: "Vitality", now: 168, cap: 240, full: "7h 12m", at: "tomorrow at 00:53", sure: "Estimated", spends: [30, 60] },
    { id: "time", name: "Free Time", short: "Free Time", now: 184, cap: 300, full: "1d 22h", at: "Wednesday at 16:05", sure: "Estimated", spends: [20, 25] },
  ],
  headline: "2 Case Reviews left this week",
  lists: [
    { name: "Today", daily: true, ends: "ends in 10h 19m", items: [{ id: "s1", name: "City Roaming tasks", done: 1 }, { id: "s2", name: "Claim City Property income" }, { id: "s3", name: "Daily Records" }, { id: "s4", name: "Gifts", times: 3, done: 2 }] },
    { name: "This week", ends: "ends in 6 days", items: [{ id: "s5", name: "Case Review", times: 3, done: 1 }, { id: "s6", name: "Weekly Records" }] },
  ],
  timers: [],
  challenges: [{ name: "Hilbert's Hotel", left: "6 days", done: 1800, of: 3000, unit: "Merits" }, { name: "Thought Experiment", left: "", done: 7, of: 10, unit: "stages, stays for good" }, { name: "Brainstorm", left: "13 days", done: 2, of: 4, unit: "stages" }],
  pulls: {
    one: "Revelation", many: "Revelations",
    banners: [
      { id: "character", name: "Limited character", prize: "featured character", since: 58, soft: 66, hard: 100, saved: 39, tries: 39, chance: "88%", chanceSure: "Estimated", most: 42, mostCost: "6,720 Reactor Crystals", pays, note: "There is no 50/50 in this game. Another 5-star can turn up on the way, and it doesn't reset this count. The count goes with you to the next limited character.", last: [{ name: "Featured character", pulls: 83 }] },
      { id: "motive", name: "Limited Motive", prize: "featured Motive", since: 12, soft: 66, hard: 80, saved: 39, tries: 39, chance: "15%", chanceSure: "Estimated", most: 68, mostCost: "10,880 Reactor Crystals", pays, note: "Always the featured Motive at 80. Another 5-star on the way doesn't reset this count." },
      { id: "standard", name: "Standard", prize: "5-star character", since: 31, soft: 66, hard: 80, saved: 0, tries: 10, chance: "8%", chanceSure: "Estimated", most: 49, mostCost: "49 tickets", pays: [], also: [{ id: "pick", name: "toward one you pick yourself", at: 111, of: 200, note: "Free pick at 200, once" }] },
      { id: "beginner", name: "Beginner", prize: "5-star character", since: 22, hard: 50, saved: 0, tries: 10, chance: "8%", chanceSure: "Estimated", most: 28, mostCost: "28 tickets", pays: [], note: "The game forgets these pulls once the banner is finished. Import them before that." },
    ],
    running: [{ name: "Limited character", ends: "6 days left", prizes: [{ name: "Featured character" }] }, { name: "Next, from 4 January", ends: "not open yet", prizes: [{ name: "Next character" }] }],
  },
  roster: {
    one: "Character", many: "Characters", gear: "Motive", pieces: "Epiphany", skills: "Skills", maxLevel: 80, maxRank: 6,
    people: [
      {
        ...person("p1", "Character A", "Dancer", "#d8344a", 70), gear: { name: "A 5-star Motive", note: "Level 70, 5 stars" },
        skills: [{ name: "Basic Attack", level: 6 }, { name: "Skill", level: 8 }, { name: "Tactical Assault", level: 5 }, { name: "Ultimate", level: 8 }],
        kit: { name: "Implements", side: "3 of 4 from one set", note: "The bonus needs all four. One more piece and it is on.", slots: [{ slot: "Head", name: "First piece", note: "Level 70", have: true }, { slot: "Neck", name: "Second piece", note: "Level 70", have: true }, { slot: "Secondary Weapon", name: "Third piece", note: "Level 60", have: true }, { slot: "Accessory", name: "Fourth piece", note: "Still missing", have: false }] },
        sets: ["The only piece with luck in it"], score: "74%",
        pieces: [{ slot: "Epiphany", name: "A book", level: 70, main: "ATK 14%", subs: ["CRIT Rate 6.4%", "CRIT DMG 12.8%", "ATK 7.2%", "Skill DMG Bonus 5.1%"], score: "74%" }],
      },
      person("p2", "Character B", "Detective", "#7a5cf0", 70), person("p3", "Character C", "Superintendent", "#9c2136", 60), person("p4", "Character D", "Gravekeeper", "#9d8aa6", 60),
      person("p5", "Character E", "Messenger", "#7cc0e8", 60), person("p6", "Character F", "Bartender", "#2ea6a0", 50), person("p7", "Character G", "Doctor", "#d8cfc4", 50), person("p8", "Character H", "Secretary", "#a884d8", 40),
      person("p9", "Character I", "Journalist", "#b98a5c", 50, 4), person("p10", "Character J", "Strategist", "#e89a3a", 50, 4), person("p11", "Character K", "Host", "#6fb2f0", 40, 4), person("p12", "Character L", "Star Student", "#5a62c8", 40, 4),
    ],
  },
  planner: {
    goals: [{ id: "p3", name: "Character C", text: "Level 70, Motive 70, skills 8", tone: "#9c2136" }],
    groups: [
      { name: "Costs Vitality", today: true, items: [{ id: "n1", name: "Case Review material", left: 6, note: "60 Vitality each, 2 left this week" }, { id: "n2", name: "Fourth piece", left: 1, note: "Accessory for Character A, 30 Vitality a run" }] },
      { name: "Paid for with city life", items: [{ id: "n3", name: "Levelling material", left: 40, note: "Curio Exchange, for Antique Coins" }] },
    ],
    days: [{ id: "any", name: "Any day" }],
  },
  town: {
    name: "City", energy: "time", worth: "184,000", unit: "Antique Coins in your Free Time", sure: "Reported by one guide",
    note: "Everything pays the same, 1,000 coins for each Free Time. So the big ones simply save you clicks.",
    ways: [
      { name: "Royal Equestrian Tournament", note: "The quickest way to spend it", cost: 25, gain: "25,000 coins", times: "7 times" },
      { name: "Uncover the Perilous Personage", note: "Also for 10", cost: 20, gain: "20,000 coins", times: "9 times" },
      { name: "Coffeehouse shift", note: "Any length from 4 to 20", cost: 20, gain: "20,000 coins", times: "9 times" },
      { name: "Scarlet Gambit", note: "A card game", cost: 5, gain: "5,000 coins", times: "36 times" },
    ],
    waiting: { value: "5,040", what: "coins waiting", note: "6 a minute since you last collected, 14 hours ago. Estimated." },
    owned: [
      { id: "o0", name: "Old Tower", own: true, earns: "2 a minute", note: "Yours" }, { id: "o1", name: "Skea Private Hospital", own: true, earns: "4 a minute", note: "Yours, and 6 Stock" },
      { id: "o2", name: "Viola Tricolor Hotel", own: false, earns: "6 a minute", note: "300,000 Stock to buy, and 80 Stock back" }, { id: "o3", name: "Freemen Square", own: false, earns: "8 a minute", note: "1,500,000 Stock to buy, and 400 Stock back" },
    ],
    standing: { name: "Popularity", level: 6, now: 140000, next: 250000, note: "Your Free Time alone would take you there." },
  },
  leaksOn: false, leaks: [],
  next: [{ hours: 7.2, time: "00:53", what: "Vitality full" }],
  team: teams["silver-palace"] as unknown as TeamsView,
};
