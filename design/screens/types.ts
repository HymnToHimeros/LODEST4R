import type { ComponentChildren, ComponentType } from "preact";

/** How one game looks. Nothing here says how a game works. */
export interface Skin {
  id: string;
  name: string;
  /** Place in the list of games. */
  order: number;
  scene: string;
  /** Which part of the scene to keep in view when it is cropped, 0 to 100 from the left. */
  focus: number;
  Dial: ComponentType<{ share: number; children?: ComponentChildren }>;
  Mark: ComponentType;
}

/** What a screen shows. Today these are samples. Later the app fills in the real ones. */
export interface GameContent {
  account: string;
  server: string;
  energy: { name: string; short: string; now: number; cap: number; full: string; at: string; spends: number[]; extra?: { name: string; now: number; cap: number; note: string } };
  /** The one thing worth knowing at a glance. */
  headline: string;
  lists: { name: string; ends: string; items: { name: string; times?: number; done?: number }[] }[];
  timers: { name: string; left: string; share: number }[];
  trials: { name: string; ends: string; done: number; of: number; unit: string }[];
  pulls: {
    word: string;
    many: string;
    currency: string;
    saved: number;
    savedPulls: number;
    banners: { name: string; since: number; soft: number; hard: number; chance: string; most: number; sure: boolean | null; prize: string; last: { name: string; pulls: number; won: boolean | null }[] }[];
  };
  team: {
    score: number;
    name: string;
    good: string[];
    weak: string[];
    slots: { role: string; kind: string; tone: string; level: string }[];
    helper?: string;
    others: { name: string; score: number }[];
  };
  backlog: { pulls: number; parts: { name: string; pulls: number }[]; areas: { name: string; share: number; pulls: number }[]; events: { name: string; ends: string; pulls: number }[] };
  leaks: { version: string; when: string; items: { name: string; kind: string; note: string }[] }[];
  next: { hours: number; time: string; what: string }[];
}

export interface Game { skin: Skin; content: GameContent }
