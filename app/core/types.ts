// The shapes every game piece and every saved file must follow.
// Nothing in app/ may name a real game or assume how one works.

export type Support = "supported" | "manual" | "absent";
export type FeatureId = "stamina" | "checklist" | "resets" | "pulls";
export const FEATURES: FeatureId[] = ["stamina", "checklist", "resets", "pulls"];

/** How far a number can be trusted. Shown wherever the number is shown. */
export type Certainty = "exact" | "estimated" | "rule of thumb";

export interface StaminaDef {
  id: string;
  name: string;
  /** For places with little room. */
  shortName?: string;
  cap: number;
  secondsPerPoint: number;
  /** Common amounts to spend, offered as quick buttons. */
  spends?: number[];
}

export interface ResetDef {
  id: string;
  name: string;
  every: "day" | "week" | "month";
  /** Hour on the game server's own clock. */
  hour: number;
  /** 0 is Sunday. Only for weekly resets. */
  weekday?: number;
  /** 1 to 28. Only for monthly resets. */
  day?: number;
  /** For things that run on a clock of their own, whatever the server. */
  utcOffset?: number;
  /** False keeps it out of the reset panel. */
  listed?: boolean;
}

/** Something to tick off. It comes back at a reset, or some hours after it was done. */
export interface ChecklistDef {
  id: string;
  name: string;
  reset?: string;
  cooldownHours?: number;
  /** How often it can be done each time. One if missing. */
  times?: number;
}

export interface CounterDef {
  id: string;
  name: string;
  /** Chance per pull, 0 to 1. */
  base: number;
  /** First pull on which the chance starts to rise. */
  softFrom?: number;
  softStep?: number;
  /** Pull on which it is guaranteed. */
  hard: number;
  certainty: Certainty;
  /** The one people are after. If another one drops instead, the next is guaranteed to be it. */
  featured?: { name: string; share: number };
  /** Anything the numbers leave out, in plain words. */
  note?: string;
}

export interface BannerDef {
  id: string;
  name: string;
  /** What pays for a pull, main one first, naming entries in the game's currencies. */
  pays: { currency: string; perPull: number }[];
  /** A game may count several things at once, each with its own guarantee. */
  counters: CounterDef[];
}

export type Risk = "low" | "medium" | "high";

export interface ConnectionDef {
  id: string;
  name: string;
  risk: Risk;
  uses: string;
  sentTo: string;
  couldGoWrong: string;
  gives: string;
  instead: string;
}

export interface GamePack {
  schema: 1;
  id: string;
  version: string;
  name: string;
  /** For places with little room. */
  shortName?: string;
  /** One or two letters for the game's badge. */
  badge: string;
  /** The game's own colour, used only as a soft light behind its panels. */
  glow?: string;
  /** True for the made-up games used in testing. */
  madeUp?: boolean;
  /** Window titles that mean this game is in front. */
  windowTitles: string[];
  servers: { id: string; name: string; utcOffset: number }[];
  features: Record<FeatureId, Support>;
  stamina: StaminaDef[];
  resets: ResetDef[];
  checklist: ChecklistDef[];
  currencies: { id: string; name: string }[];
  /** What the game calls a pull, for one and for many. */
  pullWords: [string, string];
  banners: BannerDef[];
  connections: ConnectionDef[];
}

/** Leaks live beside a game piece, never inside it. */
export interface Leak {
  id: string;
  packId: string;
  kind: string;
  name: string;
  note: string;
  source: string;
  url?: string;
  fetched: string;
  version: string;
}

export interface Account {
  id: string;
  packId: string;
  name: string;
  server: string;
}

export interface StaminaEntry {
  value: number;
  /** When the value was true, in milliseconds. */
  at: number;
  source: "typed" | "imported";
}

export interface AccountData {
  stamina: Record<string, StaminaEntry>;
  /** Checklist item to the moment it was ticked. */
  checks: Record<string, number>;
  /** How many times, for items done more than once. */
  counts: Record<string, number>;
  /** "banner/counter" to pulls since the last hit. */
  counters: Record<string, number>;
  /** "banner/counter" when the next hit must be the featured one. */
  guaranteed: Record<string, boolean>;
  /** What has been saved up for pulls. */
  wallet: Record<string, number>;
  /** Imports waiting for the person to choose, because they typed something else. */
  pending: Record<string, StaminaEntry>;
}

export interface ConnectionState {
  on: boolean;
  warningAcceptedAt?: number;
}

export type LinkScope = "stamina" | "resets" | "checklist" | "pulls" | "leaks";
export interface LinkGrant {
  id: string;
  appName: string;
  packIds: string[];
  scopes: LinkScope[];
}

export const STYLE_IDS = ["own", "midnight", "porcelain", "emerald"] as const;
export type StyleId = (typeof STYLE_IDS)[number];
export type CardId = "stamina" | "resets" | "checklist" | "pulls";
export const CARDS: CardId[] = ["stamina", "resets", "checklist", "pulls"];

export interface Settings {
  style: StyleId;
  showLeaks: boolean;
  bar: boolean;
  /** Position as a share of the game window, 0 to 1. */
  cards: Record<CardId, { on: boolean; x: number; y: number }>;
  /** Show the overlay on the desktop too, when no game is in front. */
  onDesktop: boolean;
  hotkeys: { deck: string; overlay: string; move: string };
}

export interface AppState {
  schema: 1;
  rev: number;
  packs: Record<string, { pack: GamePack; enabled: boolean }>;
  accounts: Account[];
  /** Which account is showing for each game. */
  active: Record<string, string>;
  data: Record<string, AccountData>;
  /** "account/connection" to its switch. Missing means off. */
  connections: Record<string, ConnectionState>;
  leaks: Leak[];
  grants: LinkGrant[];
  settings: Settings;
}
