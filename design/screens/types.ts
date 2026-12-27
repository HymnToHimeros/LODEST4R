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
  last?: { name: string; pulls: number; won?: boolean }[];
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
  pulls?: { one: string; many: string; banners: Banner[] };
  team?: {
    score: number;
    name: string;
    good: string[];
    weak: string[];
    slots: { role: string; kind: string; tone: string; level: string }[];
    helper?: string;
    others: { name: string; score: number }[];
  };
  backlog?: { pulls: number; parts: { name: string; pulls: number }[]; areas: { name: string; share: number; pulls: number }[]; events: { name: string; ends: string; pulls: number }[] };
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
  showLeaks(on: boolean): void;
}

export interface Game { skin: Skin; content: GameContent; act: Actions }
