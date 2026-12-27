import type { ComponentChildren, ComponentType } from "preact";

/** How one game looks. Nothing here says how a game works. */
export interface Skin {
  id: string;
  /** Place in the list of games. */
  order: number;
  scene: string;
  /** Which part of the scene to keep in view when it is cropped, 0 to 100 from the left. */
  focus: number;
  Dial: ComponentType<{ share: number; children?: ComponentChildren }>;
  Mark: ComponentType;
}

export interface Energy {
  id: string;
  name: string;
  short: string;
  /** Null until it has been typed in once. */
  now: number | null;
  cap: number;
  /** "10h 8m", or empty when it is full. */
  full: string;
  at: string;
  sure: string;
  spends: number[];
  /** A connection says something else than what was typed. */
  other?: number;
  extra?: { name: string; now: number; cap: number; note: string };
}

export interface Item { id: string; name: string; times?: number; done?: number; note?: string }

export interface Banner {
  id: string;
  name: string;
  /** What is being counted, such as "5-star character". */
  prize: string;
  /** The one people are after, if there is one. */
  featured?: string;
  since: number;
  soft?: number;
  hard: number;
  /** Is the next one certain to be the featured one? */
  sure?: boolean;
  /** How many pulls the savings pay for, and the chance over `tries` pulls. */
  saved: number;
  tries: number;
  chance: string;
  chanceSure: string;
  most: number;
  mostCost: string;
  pays: { id: string; name: string; have: number }[];
  note?: string;
  /** `least` marks one whose count began before the history does. */
  last?: { name: string; pulls: number; won?: boolean; least?: boolean }[];
  /** How many pulls the history holds. */
  kept?: number;
  /** The history says something else than what was typed. */
  other?: { since: number; sure?: boolean };
}

export interface Person {
  id: string;
  name: string;
  rarity: number;
  level: number;
  /** Such as "C2". */
  rank: string;
  kind: string;
  tone?: string;
  gear?: { name: string; note: string };
  skills: { name: string; level: number }[];
  /** Such as "4 of Some Set". */
  sets: string[];
  pieces: { slot: string; name: string; level: number; main: string; subs: string[] }[];
  typed?: boolean;
}

/** What the screens show. A part that is missing simply isn't drawn. */
export interface GameContent {
  id: string;
  name: string;
  short: string;
  account: string;
  server: string;
  energies: Energy[];
  /** The one thing worth knowing at a glance. */
  headline: string;
  lists: { name: string; ends: string; items: Item[] }[];
  timers: { name: string; left: string; share: number }[];
  trials?: { name: string; ends: string; done: number; of: number; unit: string }[];
  pulls?: { one: string; many: string; banners: Banner[]; running?: { name: string; ends: string; prizes: string[] }[] };
  team?: {
    score: number;
    name: string;
    good: string[];
    weak: string[];
    slots: { role: string; kind: string; tone: string; level: string }[];
    helper?: string;
    others: { name: string; score: number }[];
  };
  backlog?: {
    /** Null when nothing is known yet. */
    pulls: number | null;
    /** What `pulls` counts. */
    what?: string;
    parts: { name: string; pulls: number }[];
    areas: { id?: string; name: string; share: number; note?: string; pulls?: number; typed?: boolean }[];
    events: { name: string; ends: string; pulls?: number; worth?: string }[];
    read?: string;
  };
  roster?: { one: string; many: string; gear: string; pieces: string; skills: string; maxLevel: number; maxRank: number; people: Person[]; read?: string };
  leaksOn: boolean;
  leaks: { version: string; when?: string; items: { name: string; kind: string; note: string; source?: string }[] }[];
  next: { hours: number; time: string; what: string }[];
}

/** Everything a person can do on the screens. Whoever shows a screen decides what happens. */
export interface Actions {
  spend(energy: string, amount: number): void;
  setEnergy(energy: string, value: number): void;
  settle(energy: string, take: "import" | "mine"): void;
  tick(item: string, count: number): void;
  setPity(banner: string, pulls: number): void;
  gotOne(banner: string, featured: boolean): void;
  setSure(banner: string, on: boolean): void;
  save(currency: string, amount: number): void;
  settlePity(banner: string, take: "import" | "mine"): void;
  addPerson(p: { name: string; rarity: number; level: number; rank: number }): void;
  dropPerson(id: string): void;
  setArea(name: string, percent: number): void;
  dropArea(id: string): void;
  showLeaks(on: boolean): void;
}

export interface Game { skin: Skin; content: GameContent; act: Actions }
