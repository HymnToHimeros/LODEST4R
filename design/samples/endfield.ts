import type { GameContent, Person, Print, TeamsView } from "../screens/types";
import teams from "./teams.json";
import { paying } from "./paying";

// Sample numbers for looking at the design. None of them are real, and nothing here is game logic.
const tones: Record<string, string> = { Heat: "#ff8a5c", Cryo: "#8fd8ee", Electric: "#d9b6ff", Nature: "#a8d86e", Physical: "#d5d8cf" };
const person = (id: string, name: string, group: string, kind: string, level: number, rank: number, rarity = 6): Person => ({ id, name, group, kind: `${group}, ${kind}`, tone: tones[group], level, rank: `P${rank}`, rarity, skills: [], ranks: Array.from({ length: 5 }, (_, i) => ({ on: i < rank })), sets: [], pieces: [], stats: [] });
const pays = [{ id: "main", name: "Oroberyl", have: 9200 }, { id: "ticket", name: "Permits", have: 14 }];

const part = (name: string, count: number, placed: number) => ({ id: name, name, count, placed });
const print = (id: string, name: string, more: Partial<Print>): Print => ({ id, name, note: "", codes: [], parts: [], placed: 0, of: 0, typed: {}, ...more });
const prints: Print[] = [
  print("b1", "Battery hub", { codes: [{ code: "SAMPLE0CODE0ONE" }], server: "Americas / Europe", size: [26, 18], makes: "Battery, 12 a minute", power: { value: "170", sure: "Added up from the machines on the list" }, placed: 7, of: 16, parts: [part("Refining Unit", 4, 4), part("Fitting Unit", 4, 3), part("Shredding Unit", 6, 0), part("Packaging Unit", 2, 0)] }),
  print("b2", "Capsules for a week", { codes: [{ code: "SAMPLE0CODE0TWO" }], server: "Asia", foreign: "This one is from Asia. The game only takes codes from your own server, so build it by looking.", size: [18, 12], makes: "Healing capsule" }),
];

export const content: GameContent = {
  ...paying("Oroberyl", "pull", "pulls", "Sanity"),
  id: "endfield", name: "Arknights: Endfield", short: "Endfield", account: "Main", server: "Americas / Europe",
  energies: [{ id: "energy", name: "Sanity", short: "Sanity", now: 276, cap: 360, full: "10h 5m", at: "tomorrow at 03:46", sure: "Estimated", spends: [40, 80], warn: "It fills while you sleep, and anything past 360 is lost. Spend 40 tonight and it lasts until 08:34." }],
  headline: "Spend 40 Sanity before you sleep",
  lists: [
    { name: "Today", daily: true, ends: "ends in 16h 19m", items: [{ id: "e1", name: "Daily activity", note: "60 of 100 points" }, { id: "e2", name: "Stock Redistribution" }, { id: "e3", name: "SKPORT sign-in", done: 1 }] },
    { name: "This week", ends: "ends in 6 days", items: [{ id: "e4", name: "Weekly routine", note: "6 of 10 done" }, { id: "e5", name: "Weekly materials", times: 3, done: 1 }] },
  ],
  timers: [{ name: "Depot is full", left: "9h 10m", share: 0.62 }, { name: "Plants ready to pick", left: "2h 5m", share: 0.85 }],
  pulls: {
    title: "Headhunting", one: "Pull", many: "Pulls",
    banners: [
      {
        id: "chartered", name: "Chartered", prize: "6-star operator", since: 34, soft: 66, hard: 80, featured: "the featured one", saved: 32, tries: 32, chance: "100%", chanceSure: "Certain, because 26 pulls are enough", most: 26, mostCost: "14 permits and 6,000 Oroberyl", pays,
        also: [{ id: "featured", name: "toward the featured operator", at: 94, of: 120, note: "Certain at 120, once per banner" }],
        gifts: [{ id: "free", name: "Free ten-pull", at: 30, of: 30, got: true, note: "After 30 pulls. It counts toward nothing" }, { id: "permit", name: "Ten pulls on the next banner", at: 60, of: 60, got: true, note: "After 60 pulls. Use it there or lose it" }, { id: "token", name: "Token of the featured one", at: 94, of: 240, note: "One every 240 pulls" }],
        note: "The 80 carries over to the next Chartered banner. The 120 starts again.",
        last: [{ name: "Standard operator", pulls: 60 }],
      },
      { id: "factor", name: "RE-Factor", prize: "6-star operator", since: 0, soft: 66, hard: 80, saved: 32, tries: 32, chance: "23%", chanceSure: "Estimated", most: 120, mostCost: "60,000 Oroberyl", pays, also: [{ id: "featured", name: "toward the featured operator", at: 0, of: 120, note: "Carries over when this banner returns" }] },
      { id: "basic", name: "Basic", prize: "6-star operator", since: 41, soft: 66, hard: 80, saved: 0, tries: 10, chance: "8%", chanceSure: "Estimated", most: 39, mostCost: "39 permits", pays: [], also: [{ id: "pick", name: "toward one you pick yourself", at: 181, of: 300, note: "Certain at 300, once" }] },
      { id: "arsenal", name: "Arsenal", prize: "6-star weapon", since: 20, hard: 40, saved: 2, tries: 20, chance: "100%", chanceSure: "Certain", most: 60, mostCost: "6 ten-pulls", pays: [], also: [{ id: "featured", name: "toward the featured weapon", at: 20, of: 80, note: "Certain with the 8th ten-pull" }] },
    ],
    running: [{ name: "Chartered", ends: "18 days left", prizes: [{ name: "Featured operator" }] }, { name: "RE-Factor", ends: "11 days left", prizes: [{ name: "Returning operator" }] }],
  },
  roster: {
    one: "Operator", many: "Operators", gear: "Weapon", pieces: "Gear", skills: "Skills", maxLevel: 90, maxRank: 5, maxSkill: 12,
    people: [
      {
        ...person("p1", "Operator A", "Heat", "Striker", 90, 1), gear: { name: "A 6-star sword", note: "Level 90, Essence 3 of 3" },
        skills: [{ name: "Basic Attack", level: 9 }, { name: "Battle Skill", level: 12 }, { name: "Combo Skill", level: 9 }, { name: "Ultimate", level: 12 }],
        kit: { name: "Gear", side: "Set bonus on, 3 of 3", note: "The fourth place is free for any piece, because the bonus needs only three.", slots: [{ slot: "Armor", name: "Set armor", note: "Raised 3, 3, 2", have: true }, { slot: "Gloves", name: "Set gloves", note: "Raised 3, 1, 0", have: true }, { slot: "Kit 1", name: "Set kit", note: "Not raised yet", have: true }, { slot: "Kit 2", name: "Better kit", note: "Still to make", have: false }] },
      },
      person("p2", "Operator B", "Cryo", "Striker", 90, 0), person("p3", "Operator C", "Nature", "Supporter", 90, 2), person("p4", "Operator D", "Electric", "Striker", 80, 0),
      person("p5", "Operator E", "Nature", "Supporter", 80, 0), person("p6", "Operator F", "Physical", "Vanguard", 80, 0), person("p7", "Operator G", "Heat", "Defender", 70, 0), person("p8", "Operator H", "Cryo", "Caster", 70, 0),
      person("p9", "Operator I", "Electric", "Caster", 70, 5, 5), person("p10", "Operator J", "Physical", "Guard", 70, 3, 5), person("p11", "Operator K", "Cryo", "Supporter", 60, 4, 5), person("p12", "Operator L", "Electric", "Vanguard", 60, 2, 5),
    ],
  },
  planner: {
    goals: [{ id: "p2", name: "Operator B", text: "Level 90, weapon 90, skills 12", tone: tones.Cryo }],
    groups: [
      { name: "Costs Sanity", today: true, items: [{ id: "n1", name: "Promotion material", left: 16, note: "80 Sanity a run, about 4 runs" }, { id: "n2", name: "Skill material", left: 28, note: "80 Sanity a run, about 5 runs" }] },
      { name: "Your factory makes it", items: [{ id: "n3", name: "Refined part", left: 120, note: "Ready in 4h 20m at the current pace" }] },
      { name: "Out in the world", items: [{ id: "n4", name: "Rare plant", left: 8, note: "Back tomorrow at 10:00" }] },
    ],
    days: [{ id: "any", name: "Any day" }],
  },
  workshop: {
    name: "Gear", stock: [{ name: "Gear component", have: 64 }, { name: "Refined part", have: 212 }, { name: "Advanced component", have: 14 }], known: ["Better kit"], people: ["Operator A", "Operator B"], kinds: ["One stat", "Two stats"], raiseSure: "Estimated", short: "Everything together still needs 86 gear components, about 3 days of Sanity. Estimated.",
    make: [
      { id: "m1", name: "Better kit", note: "Kit, for Operator A", needs: [{ name: "Gear component", have: 64, need: 50 }, { name: "Refined part", have: 212, need: 50 }] },
      { id: "m2", name: "Second set gloves", note: "Gloves, for Operator B", needs: [{ name: "Gear component", have: 64, need: 50 }, { name: "Refined part", have: 212, need: 50 }] },
      { id: "m3", name: "Second set armor", note: "Armor, for Operator B", needs: [{ name: "Advanced component", have: 14, need: 50 }, { name: "New metal", have: 96, need: 50 }] },
      { id: "m4", name: "Second set kit", note: "Kit, for Operator B", needs: [{ name: "Advanced component", have: 14, need: 50 }, { name: "New metal", have: 38, need: 50 }] },
    ],
    raise: [
      { id: "r1", name: "Set gloves", note: "Gloves, worn by Operator A", stat: "Strength 65", step: 1, of: 3, next: "2 tries failed. Sure within 3 more" },
      { id: "r2", name: "Set kit", note: "Kit, worn by Operator A", stat: "Arts 41.4", step: 0, of: 3, next: "Not tried yet" },
    ],
    matches: {
      name: "Essences", known: [], note: "A weapon wants three things from its Essence. Only this part of gear has luck in it.", sure: "Places taken from guides, not checked",
      items: [
        { name: "A 6-star sword", who: "Operator A", wants: [{ name: "Intellect", have: true }, { name: "Attack", have: true }, { name: "Twilight", have: true }], where: "Complete. Nothing left to farm." },
        { name: "A 6-star greatsword", who: "Operator B", wants: [{ name: "Strength", have: true }, { name: "Cryo", have: true }, { name: "Crushing", have: false }], where: "Best place: Severe Energy Alluvium, first region. Serves 2 of your weapons." },
        { name: "A 6-star arts unit", who: "Operator C", wants: [{ name: "Intellect", have: true }, { name: "Arts", have: false }, { name: "Medicant", have: false }], where: "Best place: Severe Energy Alluvium, second region." },
        { name: "A 6-star polearm", who: "Operator D", wants: [{ name: "Will", have: false }, { name: "Electric", have: true }, { name: "Combative", have: false }], where: "Best place: Severe Energy Alluvium, first region. Serves 2 of your weapons." },
      ],
    },
  },
  works: {
    name: "Factory", power: 3200, typed: [],
    sums: [{ name: "Power", value: "2,840", of: "3,200", share: 0.8875, note: "360 to spare" }, { name: "Lines running well", value: "2", of: "3", note: "One is short of ore" }, { name: "Depot is full in", value: "9h 10m", note: "Batteries first" }],
    lines: [
      { id: "l1", name: "Battery", rate: "12 a minute", each: "12", note: "Runs at full speed", steps: [{ name: "Ore", note: "180 a minute" }, { name: "Shredding Unit", note: "6 at work" }, { name: "Packaging Unit", note: "2 at work" }, { name: "Battery", note: "9h until the depot is full" }] },
      { id: "l2", name: "Healing capsule", rate: "4 a minute", each: "4", note: "Slowed down, short of powder", wrong: true, steps: [{ name: "Plant", note: "80 a minute" }, { name: "Grinding Unit", note: "2 at work, 3 needed", slow: true }, { name: "Filling Unit", note: "1 at work" }, { name: "Healing capsule", note: "6 a minute if fixed" }] },
      { id: "l3", name: "Refined part", rate: "30 a minute", each: "30", note: "Runs at full speed", steps: [{ name: "Metal ore", note: "30 a minute" }, { name: "Refining Unit", note: "1 at work" }, { name: "Fitting Unit", note: "1 at work" }, { name: "Refined part", note: "Used by 2 of your goals" }] },
    ],
    plan: {
      want: "Battery", rate: 12, choices: ["Battery", "Healing capsule", "Refined part"],
      branches: [
        [{ name: "Metal ore", note: "120 a minute" }, { name: "4 Refining Units", note: "Metal, 120 a minute" }, { name: "4 Fitting Units", note: "Metal parts, 120 a minute" }],
        [{ name: "Ore", note: "180 a minute" }, { name: "6 Shredding Units", note: "Powder, 180 a minute" }],
      ],
      end: { name: "2 Packaging Units", note: "Battery, 12 a minute" },
      totals: [{ name: "Machines", value: "16" }, { name: "Power", value: "170" }, { name: "Ore a minute", value: "300" }],
      sure: "Exact, worked out from the game's own recipes",
    },
    prints, pinned: prints[0], wide: 2, solid: 85, sharing: { how: "In the game, open Blueprints, choose Import and paste the code.", servers: [{ id: "one", name: "Americas / Europe" }, { id: "two", name: "Asia" }], mine: "one" },
  },
  records: {
    name: "Trials",
    groups: [
      { id: "g1", back: [], name: "Echoes of War", note: "This season", ends: "New season in 12 days. These pay only until then", cleared: 5, of: 8, items: [{ id: "c1", name: "Stage 6", note: "Enemies weak to Heat", worth: "Sample reward" }, { id: "c2", name: "Stage 7", note: "Two teams", worth: "Sample reward" }, { id: "c3", name: "Stage 8", note: "Two teams, enemies weak to Cryo", worth: "Sample reward" }] },
      { id: "g2", back: [], name: "Umbral Monument", note: "Newest series", ends: "Stays for good", cleared: 9, of: 12, items: [{ id: "c4", name: "Third monument, hard", note: "Time limit, sample text", worth: "Sample reward" }, { id: "c5", name: "Fourth monument", note: "Not opened yet", worth: "Sample reward" }, { id: "c6", name: "Fourth monument, hard", note: "Opens after the one before", worth: "Sample reward" }] },
    ],
  },
  leaksOn: false, leaks: [],
  next: [{ hours: 2.1, time: "19:46", what: "Plants are ready to pick" }, { hours: 10.1, time: "03:46", what: "Sanity full" }],
  team: teams["endfield"] as unknown as TeamsView,
};
