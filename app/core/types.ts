import type { VoiceChoice } from "./dialogue";
import type { Live } from "./live";
// The shapes every game piece and every saved file must follow.
// Nothing in app/ may name a real game or assume how one works.

import type { MapMarks } from "./map";
import type { Round } from "./rounds";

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
  /** Fills only while this other one is full. */
  after?: string;
  /** The maximum grows with the account, so each account may have its own. `cap` is the highest there is. */
  grows?: true;
  /** Say so when points are about to be lost because it runs full. */
  warns?: true;
}

export interface ResetDef {
  id: string;
  name: string;
  /** "days" is a cycle of its own length, such as every two weeks. */
  every: "day" | "week" | "month" | "days";
  /** Hour on the game server's own clock. */
  hour: number;
  /** 0 is Sunday. Only for weekly resets. */
  weekday?: number;
  /** 1 to 28. Only for monthly resets. */
  day?: number;
  /** How many days a cycle lasts, and any day it began on, like 2026-12-25. Only for "days". */
  days?: number;
  from?: string;
  /** How many days after the round began it can be played, for one that isn't open from the first day. */
  opens?: number;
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
  /** What it is about, where the name is a whole sentence: "Realm Currency". */
  noun?: string;
  /** How often it can be done each time. One if missing. */
  times?: number;
}

export interface CounterDef {
  id: string;
  name: string;
  /** How rare the counted prize is, as the game numbers it. Five if missing. */
  rarity?: number;
  /** Chance per pull, 0 to 1. */
  base: number;
  /** First pull on which the chance starts to rise. */
  softFrom?: number;
  softStep?: number;
  /** Later pulls from which it rises by another step than before, in order. */
  softThen?: { from: number; step: number }[];
  /** Pull on which it is guaranteed. */
  hard: number;
  certainty: Certainty;
  /** The one people are after. `standard` lists the prizes that count as a lost chance. If another one drops instead, the next is guaranteed to be it. */
  featured?: { name: string; share: number; standard?: string[]; /** Prizes that can be either, so the name alone doesn't tell. */ either?: string[]; /** Losing the chance doesn't make the next one certain. Instead it is certain by this many pulls on one banner, once. Needs the banner's `run`. */ within?: number };
  /** The count starts again with each new banner of this kind. Needs the banner's `run`. */
  fresh?: true;
  /** Only the featured prize starts the count again. Another one just as rare, known as a lost chance, leaves it as it is. */
  onlyFeatured?: true;
  /** Prizes this rare that don't start the count again. */
  ignores?: string[];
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
  /** Paid with tickets of its own, so it says nothing about what is saved for the others. */
  apart?: true;
  /** All pulls made on one banner, for what comes after so many of them. Unlike a counter, a prize doesn't set it back. */
  run?: RunDef;
}

export interface MarkDef {
  id: string;
  name: string;
  at: number;
  /** After the first, it comes again every so many pulls. */
  every?: number;
  note: string;
  /** Shown beside the main count instead of among the presents. */
  count?: true;
}
export interface RunDef {
  marks: MarkDef[];
  /** The count goes on when the banner changes. */
  carries?: true;
}

/** A piece as the game shows it, and how its extra stats come about. */
export interface PanelDef {
  /** The main stats with their value on a finished piece of the highest rarity. "* DMG Bonus%" stands for one with any word before it. */
  mains: Record<string, number>;
  /** The share of that value a new piece starts with. */
  from: number;
  /** A second main stat that is always the same stands under the first. */
  second?: true;
  /** What says on the screen where a piece goes, and the name of that place. */
  places: Record<string, string>;
  /** How often each extra stat comes up, compared with the others. */
  odds: Record<string, number>;
  /** How large one roll can be, as a share of the best one, and how often. */
  sizes: [share: number, often: number][];
  sizesOf?: Record<string, [share: number, often: number][]>;
  /** The chance that a new piece already has all its extra stats, where more rolls land on them later. */
  early?: number;
}

export interface CollectionDef {
  one: string;
  many: string;
  /** A short sign put before the number of copies, such as the C in C6. */
  rank: string;
  maxRank: number;
  /** The game's word for what extra copies give, such as "Constellation". */
  rankName?: string;
  /** Whoever stands on the pages until somebody of one's own is known. */
  face?: string;
  maxLevel: number;
  gear: string;
  gearRank: string;
  pieces: string;
  skills: string;
  /** The name of the page with everything in the bag. Missing if nothing can fill one. */
  bag?: string;
  /** The extra stats a piece can have, with the most one roll can add on a piece of the highest rarity. A name ends in % if the stat does. */
  stats: Record<string, number>;
  /** The highest level a skill can be raised to. 10 if missing. */
  maxSkill?: number;
  /** What the game calls each rarity, if it doesn't count stars. */
  rarities?: Record<number, string>;
  /** The highest level of a piece, and how many levels lie between two upgrades. 20 and 4 if missing. */
  pieceLevels?: { max: number; step: number };
  /** How many different extra stats a full piece has, and how many more rolls land on them. 4 and 5 if missing. `again`: the main stat can stand among them too. */
  rolls?: { open: number; more: number; again?: boolean };
  /** Pieces are always the same, so there is nothing to score. The places a piece can go. */
  fixed?: string[];
  /** The slots a typed piece can have, so pieces can be typed in by hand. */
  slots?: string[];
  /** How a piece looks when the game shows it, so that it can be read from the screen. Missing where pieces are always the same. */
  panel?: PanelDef;
  /** The ones that count until the person picks others. */
  firstStats: string[];
  /** What somebody who wears a main stat probably wants as extra stats. The first one whose `has` is in the name counts. */
  leads?: { has: string; wants: string[] }[];
  /** What still lies around in an area, by how its kind begins on the map, in the first banner's main currency. The least that is known. */
  finds?: Record<string, number>;
  /** The same for areas where the kinds give something else, by the area's name. */
  findsIn?: Record<string, Record<string, number>>;
  /** The regions in the order the game has them, with the parts a region's percentage says nothing about. */
  regions?: { name: string; alone?: { name: string; also?: string[] }[] }[];
  /** The groups of weekdays some places are open on, 0 is Sunday. */
  openDays: number[][];
  /** A colour for each element. */
  tones: Record<string, string>;
}

export type Risk = "low" | "medium" | "high";

/** done: redeemed just now. had: it was redeemed before. over: run out. never: not for this account. later: it may still work another day. */
export interface Redeemed { at: number; how: "done" | "had" | "over" | "never" | "later"; text: string }

export interface ConnectionDef {
  id: string;
  name: string;
  risk: Risk;
  uses: string;
  sentTo: string;
  couldGoWrong: string;
  gives: string;
  instead: string;
  /** The same as `gives` in a line, for lists. */
  short?: string;
  /** The pages it can fill. The first connection for a page is offered there. */
  pages?: string[];
  /** The tasks it looks at by itself: ids from the checklist, or "events". */
  ticks?: string[];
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
  /** What comes in every day by itself, offered when working out savings. Counted in the first banner's main currency. */
  income?: { id: string; name: string; perDay: number }[];
  /**
   * What a thing on the checklist brings, or something of its own that comes back with a `reset`. For savings that keep count by themselves,
   * and for what somebody else can do on the account. The main kind of money comes first. The one called "events" has no fixed amount.
   * `income` names the entry of the income list that is the same thing.
   */
  rewards?: RewardDef[];
  /** When versions begin. Days written like 2026-12-16, on the server's clock. One without `from` follows the usual rhythm, or comes on the `expected` day: it follows from what the game said, but wasn't announced. */
  versions?: { days: number; /** Days until the second half, and days before a version it is shown off. */ half: number; stream: number; list: { name: string; from?: string; expected?: string; half?: string; stream?: string }[] };
  /** What the game calls a pull, for one and for many. */
  pullWords: [string, string];
  banners: BannerDef[];
  /** What the game calls the characters people collect, and what belongs to them. Missing if there is nothing to collect. */
  collection?: CollectionDef;
  connections: ConnectionDef[];
  /** Names the page with the banners, where the game's word for it isn't a word for one pull. */
  pullsTitle?: string;
  /** A line the game's owner wants to be shown. */
  notice?: string;
  /** Where gift codes go. `page` is the maker's own website for it, with {code} where the code belongs. */
  codes?: { how: string; page?: string; /** The connection that can redeem them by itself. */ auto?: string };
  /** Pages only some games have. */
  pages?: PagesDef;
  /** About how long things take. */
  time?: TimeDef;
  /** Where to look something up, each with {words} where the words belong. */
  lookup?: LookupDef;
  /** Where the characters' words stand on the screen. */
  dialogue?: DialogueDef;
}

export interface LookupDef { videos: string; wiki: string }
/** Shares of the screen. `inline`: the name stands before the words, in the same row. */
export interface DialogueDef { part: { left: number; top: number; right: number; bottom: number }; inline?: true }
/** A page that was opened over a game. `at` is how far its video got, in seconds. */
export interface Find { packId: string; title: string; url: string; when: number; at?: number }

/** Minutes, as a rule of thumb. The person's own pace takes their place once it is known. */
export interface TimeDef {
  /** From starting the game until one can play. */
  start: number;
  /** One run of the smallest amount a stamina is spent in, by stamina. */
  runs: Record<string, number>;
  /** Doing a checklist item once. 0 for what comes about by itself while playing. */
  items: Record<string, number>;
  /** Items that don't need the game to run. */
  outside?: string[];
}

export interface PagesDef {
  /** A collection to complete. `luck` names a checklist item that counts better odds. */
  album?: { name: string; one: string; many: string; kinds: string[]; luck?: { item: string; name: string; note: string } };
  /** Things that are made. `steps` says how a piece is raised: tries after which each step is certain, by kind. */
  workshop?: { name: string; steps: Record<string, number[]>; stepsSure: Certainty; matches?: { name: string; note: string; sure: string } };
  works?: { name: string; sure: string; prints?: PrintsDef };
  /** The game's rules in short, to look up here or over the game. */
  guide?: GuideDef;
  /** Challenges that stay until they are cleared, with the groups they can be typed into. */
  records?: { name: string; groups: { id: string; name: string; note: string }[] };
  /** What a second stamina is worth, what earns by itself, and a rank. */
  town?: {
    name: string; stamina: string; perPoint: number; unit: string; note: string; certainty: Certainty; from: string;
    ways: { name: string; note: string; cost: number }[];
    owned: { id: string; name: string; perMinute: number; note: string }[];
    standing: { name: string; /** What each level takes in all, the first one included. */ levels: number[] };
  };
}

/** What a code for sharing a layout looks like. */
export interface CodeRule { starts: string; others?: { starts: string; note: string }[] }
/** Layouts players share by code. */
export interface PrintsDef {
  code?: CodeRule;
  /** Where a code is typed in, in the game. */
  how: string;
  /** A code made on one server is refused on another. */
  perServer?: true;
}
export interface GuideNote { title: string; text: string; sure: Certainty; /** Where it was found. */ from: string }
export interface GuideDef {
  name: string;
  /** `also` are words in the titles of a connection's texts that belong here. The first topic that fits takes one, and the last takes the rest. */
  topics: { id: string; name: string; also?: string[]; notes: GuideNote[] }[];
  /** Good reading by others. */
  links: { name: string; by: string; url: string; note: string }[];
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
  /** "7.4", or "after 7.3" as long as nobody says which one it is. Empty if it belongs to none. */
  version: string;
  /** Somebody or something that stands in a test version, in a few words each. Anything else has none. */
  about?: string[];
  face?: string;
  art?: string;
  pictures?: string[];
  total?: number;
  videos?: number;
  spoiler?: true;
  plain?: true;
}

export interface Account {
  id: string;
  packId: string;
  name: string;
  server: string;
  /** The number the game gives the account, for places that ask by it. */
  uid?: string;
  /** The account's own level, as the game counts it. */
  level?: number;
  /** What the game's traffic calls this account, if the person said that it is this one although the UID is another. */
  heardAs?: string;
}

export interface StaminaEntry {
  value: number;
  /** When the value was true, in milliseconds. */
  at: number;
  source: "typed" | "imported";
}

export interface RewardDef { id: string; name: string; reset?: string; gives: Record<string, number>; sure: Certainty; income?: string; /** How far one has to get for all of it, where a challenge goes on after that. */ paid?: number }

/** Somebody else looks after the account from a moment until the end of a day, written like 2027-01-31. No day means until it is turned off. */
export interface Help {
  from: number;
  until: string;
  /** When it was changed or turned off before its last day. */
  to?: number;
  who?: string;
  /** Entries of the rewards or the checklist. */
  does: string[];
  /** Another amount than the usual one, for somebody who doesn't get everything. */
  gives?: Record<string, number>;
}

/** Something that came in. A `record` covers the time since `from`. One that gives nothing only says that the round was done. */
export interface CameIn { at: number; from?: number; id: string; name: string; by: "done" | "code" | "event" | "record"; gives: Record<string, number>; sure: Certainty }

/** One pull: its number, when it was, what came out and how rare that is. Kept short because there are thousands. */
export type PullRecord = [id: string, at: number, name: string, rarity: number, /** Which banner of its kind, where that matters. */ run?: string, /** What is known beyond the name. A free pull counts toward nothing. */ sign?: "free" | "won" | "lost" | ""];

export interface Piece { slot: string; name: string; set: string; rarity: number; level: number; main: [string, string]; subs: [name: string, value: string, rolls: number][] }

export interface Owned {
  id: string;
  name: string;
  rarity: number;
  level: number;
  /** How many copies on top of the first. */
  rank: number;
  element?: string;
  kind?: string;
  skills?: { name: string; level: number }[];
  gear?: { name: string; rarity: number; level: number; rank: number };
  pieces?: Piece[];
  /** Typed in by hand, so no import touches it. */
  typed?: true;
}

export interface Area { id: string; name: string; /** 0 to 1. */ share: number; /** The bigger area it belongs to. */ parent?: string; typed?: true }

/** A piece with who wears it, if anyone. */
export type BagPiece = Piece & { who?: string; locked?: boolean };
export interface Bag { pieces: BagPiece[]; gear: { name: string; level: number; rank: number; who?: string }[]; things: Record<string, number> }

export interface Need {
  id: string;
  name: string;
  amount: number;
  /** Still missing. The full amount if nobody knows what is in the bag. */
  left: number;
  /** Where it comes from. */
  from?: string;
  /** Weekdays it can be farmed on, 0 is Sunday. Any day if missing. */
  days?: number[];
  /** Who it is for. */
  who?: string[];
  /** About how much stamina one of them costs, on average. Missing if nobody knows. */
  each?: number;
  typed?: true;
}

/** How far a character should be raised. */
export interface Goal { id: string; name: string; level: number; gear: number; skills: number }

/** What a connection found out about an account. Each part stands alone and may be missing. */
export interface About {
  owned?: Owned[];
  areas?: Area[];
  /** Things to do that end. `pays` is what is left to earn, in one of the game's currencies. */
  events?: { name: string; ends: number; done: boolean; /** Nobody said when it ends, so that is worked out. */ guess?: true; pays?: { currency: string; amount: number }; /** What else it gives to pull with, by currency. */ also?: Record<string, number>; /** Under which it can be ticked off, and how it is taken part in. Only known once everything was put together, see events.ts. */ id?: string; kind?: "web" | "login" | "gift" }[];
  trials?: { name: string; ends: number; done: number; of: number; unit: string }[];
  /** Everything in the bag, worn or not. */
  bag?: Bag;
  /** What the goals still need. */
  needs?: Need[];
  /** Numbers that only grow when somebody plays, by what it means when they do. */
  marks?: Record<string, number>;
  /** What can be pulled for right now. */
  running?: { name: string; ends: number; prizes: string[] }[];
  /** Everything there is to find, for a collection to complete. */
  album?: { name: string; kind: string; where?: string }[];
  /** Gift codes that can still be used, and what they give. */
  codes?: { code: string; gives: string[]; note?: string }[];
  /** What of that collection the account is known to have. */
  got?: string[];
  /** What can be made, and what one of each takes. */
  makes?: { name: string; slot: string; set?: string; needs: [name: string, amount: number][] }[];
  /** What a factory can turn into what. Amounts are for one round of `seconds`. */
  recipes?: Recipe[];
  /** Every machine there is, with the ground it covers. */
  machines?: Machine[];
  /** The game's own explanations. */
  texts?: { title: string; text: string }[];
  /** What each weapon wants from the thing put into it, and the places that give all or most of it. */
  matches?: { name: string; wants: string[]; where: string[] }[];
  /** Traits already on a weapon, by its name. */
  traits?: Record<string, string[]>;
  records?: { group: string; note: string; ends?: number; items: { id: string; name: string; note?: string; done: boolean }[] }[];
}

export interface Machine { name: string; power: number; width: number; depth: number }
export interface Recipe { machine: string; power: number; seconds: number; out: [name: string, amount: number]; more?: [name: string, amount: number][]; in: [name: string, amount: number][] }

/** Something typed in on a page of its own: what it holds depends on the page. */
export type Kept = { id: string; name: string } & Record<string, string | number>;

/** A sign that somebody played: it happened after `from` and before `to`. Both are the same where the game itself says when. */
export interface Play { id: number; from: number; to: number; signs: string[]; /** The game wasn't open on this computer in all that time. */ away?: true; /** The game itself says when, so this one is no guess. */ known?: true }

/** What the game's own record says came in. `parts` say from where. `name` if it holds more than the one currency. */
export interface Earned { currency: string; amount: number; name?: string; parts?: [name: string, amount: number][] }
export interface LogMonth {
  read?: Earned[];
  /** Pulls typed in by hand. They count instead of anything read. */
  earned?: number;
  spent?: number;
}

export interface AccountData {
  /** Pulls by banner, oldest first. */
  pulls: Record<string, PullRecord[]>;
  about: About;
  goals: Goal[];
  /** The stats that matter, by character. An empty name is for the bag as a whole. */
  wants: Record<string, string[]>;
  /** Whose picture is on the cover, by their id. */
  cover?: string;
  /** How many of each prize the savings are for, by "banner/counter". */
  wish?: Record<string, number>;
  /** Saving up until a day, written like 2027-01-31. `from` names entries in the game's income. */
  plan: { until: string; from: string[]; extra: number; /** What the way to somebody shall not count on. */ without?: string[] };
  /** Who the savings are for. How many copies stands in `wish`, the day in `plan`. `odds` is how sure it shall be, 0 to 1. */
  aim?: { name: string; odds?: number };
  /** Stamina lost because it stood full, by stamina and day in the game. */
  wasted?: Record<string, Record<string, number>>;
  /** When somebody was probably playing, newest first, and what gave it away. */
  plays?: Play[];
  /** When each part of `about` was last read. */
  aboutAt: Partial<Record<keyof About, number>>;
  /** Counters that came from the pull history, not from the person. */
  counted: Record<string, true>;
  /** What the history says, where the person typed something else. */
  countPending: Record<string, { since: number; sure?: boolean }>;
  stamina: Record<string, StaminaEntry>;
  /** This account's own maximum, for a stamina that grows. */
  caps: Record<string, number>;
  /** Maximums a connection read, so the next reading may change them. */
  capsRead: Record<string, true>;
  /** Numbers typed in or ticked off on pages of their own, by "page/id". */
  own: Record<string, number>;
  /** Things typed in on pages of their own, by page. */
  lists: Record<string, Kept[]>;
  /** Pieces typed in by hand. */
  typedPieces: (BagPiece & { id: string })[];
  /** Checklist item to the moment it was ticked. */
  checks: Record<string, number>;
  /** Items whose moment came from a connection, not from a tick. */
  backRead?: Record<string, true>;
  /** How many times, for items done more than once. */
  counts: Record<string, number>;
  /** "banner/counter" to pulls since the last hit. */
  counters: Record<string, number>;
  /** "banner/counter" when the next hit must be the featured one. */
  guaranteed: Record<string, boolean>;
  /** What has been saved up for pulls. */
  wallet: Record<string, number>;
  /** Savings that came from a connection, so the next import may change them. */
  walletRead: Record<string, true>;
  /** Savings a connection found, waiting because the person typed something else. */
  walletPending: Record<string, number>;
  /** When each of the savings was typed in or read. They keep count from there. */
  walletAt?: Record<string, number>;
  /** The savings stay as they were typed. */
  still?: true;
  /** Who looked after the account and when, oldest first. */
  help?: Help[];
  gains?: CameIn[];
  /** What was seen of each round of a task on the checklist, oldest first. */
  rounds?: Record<string, Round[]>;
  /** When listening last read something, and the last pull it counted, by banner. */
  heard?: { at: number; pulls?: Record<string, number>; /** Pulls it saw but couldn't place. */ lost?: number };
  /** Pulls noted by hand. */
  noted?: { at: number; banner: string; count: number }[];
  /** What the game's own record said at the last reading, by kind of money and month. */
  seen?: Record<string, { at: number; months: Record<string, number> }>;
  /** What came in and went out, by month, written like 2026-12. */
  log?: Record<string, LogMonth>;
  /** What became of each gift code LODEST4R redeemed or tried to. */
  redeemed?: Record<string, Redeemed>;
  /** What was saved at the end of each day anything changed, by day. */
  purse?: Record<string, Record<string, number>>;
  /** Marks on the exploration map. Missing until it was used. */
  map?: MapMarks;
  /** Imports waiting for the person to choose, because they typed something else. */
  pending: Record<string, StaminaEntry>;
}

export interface ConnectionState {
  on: boolean;
  warningAcceptedAt?: number;
  /** The account whose sign-in it lives from, if that isn't its own. One sign-in on a website can serve several games. */
  via?: string;
  /** The person said that this sign-in is the right one here too. Version 1.0.0 took another game's without asking. */
  agreed?: true;
}

export type LinkScope = "stamina" | "resets" | "checklist" | "pulls" | "collection" | "plans" | "leaks";
export const SCOPES: LinkScope[] = ["stamina", "resets", "checklist", "pulls", "collection", "plans", "leaks"];
export interface LinkGrant {
  id: string;
  appName: string;
  packIds: string[];
  scopes: LinkScope[];
  /** May ask LODEST4R to start the games above. Off unless the person turned it on for this app. */
  mayStart?: boolean;
  /** A fingerprint of the key the app shows. The key itself is never kept. */
  keyHash: string;
}

export const STYLE_IDS = ["own", "midnight", "porcelain", "emerald"] as const;
export type StyleId = (typeof STYLE_IDS)[number];
export type CardId = "stamina" | "resets" | "checklist" | "pulls" | "print";
export const CARDS: CardId[] = ["stamina", "resets", "checklist", "pulls", "print"];

export interface Settings {
  style: StyleId;
  showLeaks: boolean;
  /** Fetches pictures of characters and items from the web. */
  pictures: boolean;
  /** Asks the makers of each game now and then which version is the newest. */
  versions: boolean;
  /** Asks the LODEST4R server what is new in each game. It only hears which game. */
  server: boolean;
  /** Lets approved apps on this computer read what they were granted. */
  link: boolean;
  /** Shows LODEST4R on the person's own phone, over their Wi-Fi. */
  phone: boolean;
  /** Keeps the logins for the games in the person's account as well, locked, for their other PCs. */
  keepLogins: boolean;
  bar: boolean;
  /** How solid things are, in percent: what lies behind the bar and the cards, and the artwork on the pages. */
  solid: { over: number; art: number };
  /** Messages from Windows. `hours` is how long before the stamina is full. */
  reminders: { on: boolean; stamina: boolean; hours: number; daily: boolean; ending: boolean; /** Somebody is probably playing, but not on this computer. */ away: boolean; /** What is still open after a game was closed. */ left: boolean; /** Nothing is said between these two hours of the day. */ quiet?: { from: number; to: number }; /** Games that say nothing. */ muted?: string[] };
  /** Position as a share of the game window, 0 to 1. */
  cards: Record<CardId, { on: boolean; x: number; y: number }>;
  /** How large the bar and the cards are, and everything in the app window, in percent. */
  size: { over: number; app: number };
  /** full: things glide to their place. calm: they only fade. still: they just change. Windows' own setting for less movement always counts. */
  motion: "full" | "calm" | "still";
  /** Whether the star draws its orbit with every start, and what the app opens on: "home" or the id of a game. */
  opening: boolean;
  start: string;
  /** Show the overlay on the desktop too, when no game is in front. */
  onDesktop: boolean;
  hotkeys: { deck: string; overlay: string; move: string; map: string; desk: string; /** The worth of the piece of gear on the screen. */ look: string; /** Looking something up, then pausing or going back in what was opened. */ find: string; play: string; back: string; /** Reading the story aloud. */ voice: string };
  /** The window with a video or a page over the game: where it stands as shares of the game, how solid it is while playing, and where it looks first. */
  guide: { x: number; y: number; width: number; height: number; solid: number; on: "videos" | "wiki" };
  /** Speed and loudness in percent, whether the lines are kept, and who was given which voice in which game. */
  voice: { speed: number; loud: number; keep: boolean; who: Record<string, Record<string, VoiceChoice>> };
}

export interface ArtAt { x: number; y: number; zoom: number }
export interface ArtChoice { who?: string; pic?: string; from?: string; at?: ArtAt; none?: boolean }

/** One thing to do in the time there is. */
export interface Chore {
  /** The same thing has the same id every day. */
  id: string;
  packId: string;
  accountId: string;
  what: "stamina" | "item" | "event" | "trial" | "codes";
  name: string;
  why: string;
  /** For all of `count` together. */
  minutes: number;
  /** The minutes are this person's own, from the times before. */
  own?: true;
  count: number;
  /** How many of the stamina it uses up. */
  spends?: number;
  worth: number;
  /** When the chance is gone. */
  ends: number;
  /** Doesn't need the game to run. */
  outside?: true;
  /** The events that are ticked off with it. */
  events?: string[];
}
/** A way through the games that was begun. `at` is the step one is on, since `since`. */
export interface Route { began: number; minutes: number; steps: (Chore & { done?: "yes" | "left"; took?: number })[]; at: number; since: number; ended?: number }

/** How much of a game somebody wants to do. A rest ends by itself. */
export interface Tempo { how: "all" | "essentials" | "rest"; until?: number }

/** What an account looked like when somebody began to play. */
export interface Before {
  stamina: Record<string, StaminaEntry>;
  wallet: Record<string, number>;
  owned: { id: string; name: string; level: number; rank: number; gear?: number; skills: number }[];
  areas: Record<string, number>;
  trials: { name: string; ends: number; done: number }[];
  /** Events that were still open. */
  open: string[];
  things?: Record<string, number>;
}
export interface Gain { kind: "pulls" | "prize" | "spent" | "new" | "level" | "copy" | "gear" | "skill" | "area" | "trial" | "event" | "done" | "money" | "thing"; name: string; n?: number; from?: number; to?: number; sure: Certainty }
/** One time somebody played. `minutes` is how long the game was in front. */
export interface Session {
  id: string; packId: string; accountId: string; from: number; to: number; minutes: number;
  /** Kept until everything had time to arrive, then `got` takes its place. */
  was?: Before;
  got?: Gain[];
  /** Written down by hand. */
  typed?: true;
  note?: string;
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
  /** What the LODEST4R server knows about each game. It is never in the saved file, a backup or anything that is sent on, because it is large and can be had again. */
  live?: Record<string, Live>;
  grants: LinkGrant[];
  settings: Settings;
  /** Pictures chosen in place of the game's own, by game and by the place they fill. No import ever touches them. */
  art: Record<string, Record<string, ArtChoice>>;
  /** The person's own pictures, newest first. The pictures themselves stay on this PC and are in no backup. */
  gallery: string[];
  /** Reminders already given for what is true right now. */
  told?: string[];
  /** The way through the games somebody is on. */
  route?: Route;
  /** How many minutes things took the last times, newest first, by "game/chore". */
  pace?: Record<string, number[]>;
  /** How much of each game somebody wants to do. Missing means all of it. */
  tempo?: Record<string, Tempo>;
  /** Every time somebody played, oldest first. */
  journal?: Session[];
  /** When the program was last looked at, and since when nobody had before that. `from` goes once the news was read. */
  visit?: { last: number; from?: number };
  /** What was looked up over the games, newest first. */
  finds?: Find[];
  /** Says which account in LODEST4R this was last in step with. Without it nothing missing here counts as thrown away (see sync/). */
  sync?: string;
  /** What two devices said differently. The newer one counts, and the other waits here. */
  clashes?: Clash[];
  /** Logins for the games that wait in the person's account for their other PCs, by the name they are saved under. In no backup. */
  safe?: Record<string, SafeLogin>;
  /** What this PC notes about its logins for the games. It stays on this PC. */
  logins?: LoginNotes;
}

/** Locked on a PC before it came here, with a key that only the person's own PCs have. */
export interface SafeLogin {
  at: number;
  /** Changes whenever the login does, and says nothing about it. */
  mark: string;
  text: string;
  /** The account whose sign-in it is. One sign-in can serve several games. */
  via: string;
  /** The person said that this game may live from it. */
  agreed?: true;
}
export interface LoginNotes {
  /** What this PC calls itself towards a website, always the same. */
  device?: string;
  /** Sign-ins that get themselves a new login, by browser ("account_website"), and when the last one came. `over` once the website no longer takes the key. */
  again: Record<string, { at: number; over?: true }>;
  /** What was agreed on last about a saved login: with the account, and with the copy the server checks in with. */
  marks: Record<string, { safe?: string; given?: string }>;
  /** The person said on this PC that its logins may go into their account. Another device can't say that for it. */
  keep?: true;
}

/** Something typed on one device while another one typed something else. */
export interface Clash {
  id: string;
  /** Where it belongs, in the words of sync/pieces.ts. */
  of: string;
  key: string;
  at: number;
  /** What doesn't count, and when it was typed. */
  other: unknown;
  when: number;
}
