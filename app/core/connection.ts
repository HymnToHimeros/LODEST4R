import type { Live } from "./live";
import type { About, Bag, Earned, GamePack, Goal, Owned, PullRecord, Redeemed } from "./types";

/**
 * A question for a website. The shell adds the login itself, so nothing here ever sees it.
 * Where a website wants part of the login somewhere else than in a cookie, write {{cookie:NAME}} in a header or the body. The shell fills it in.
 */
export interface Ask {
  method: "GET" | "POST";
  url: string;
  headers: Record<string, string>;
  body?: string;
  /** Sent as a filled-in form instead of a body. */
  form?: Record<string, string>;
  /** A sum over the whole form, where a website wants one. The shell works it out after filling the login in. */
  seal?: { field: string; end: string; swap: [number, number][] };
  /** Parts of the answer that belong to the login, by the name to save them under, with the places they may have in the answer: names with "/" between them, and "[name=value]" for one thing in a list. The shell locks them away and takes them out of the answer. */
  keep?: Record<string, string[]>;
  /** Parts of a login that isn't made of cookies, sent as cookies all the same. */
  cookies?: string[];
  /** What stands at the head of the answer under these names comes along in it, as `head`. */
  show?: string[];
}

/** A check whether somebody is human, in the words of whoever makes it: GeeTest's third or fourth kind, and what their own script wants to know for it. */
export interface Puzzle { kind: 3 | 4; options: Record<string, unknown> }
/** What nobody but the person can do while they sign in. Both throw if they'd rather not. */
export interface Person {
  /** Shows them the check and gives back what its makers say. LODEST4R never solves one. */
  prove(p: Puzzle): Promise<Record<string, string>>;
  /** Asks for a code that was just sent to them. `wrong` says why the last one didn't count. */
  code(said: string, wrong?: string): Promise<string>;
}

/** How a website hands out a new login by itself once the old one has run out. The person types theirs in once for it, and a key is kept instead. */
export interface Again {
  fields: { name: string; label: string; secret?: true }[];
  /** Said before anything is typed: why it is worth it, what is kept, what could go wrong, and a hint for whoever has nothing to type. */
  why: string; keeps: string; wrong: string; hint: string;
  /** The only websites that what was typed and the key are ever sent to. */
  hosts: string[];
  /** Signs in with what was typed, and ends when the key is locked away. `key` asks and locks it away, `open` only asks. Throws in words for the person. */
  begin(typed: Record<string, string>, by: Person & { /** Names this PC, always the same. */ device: string; key(a: Ask): Promise<string>; open(a: Ask): Promise<string> }): Promise<void>;
  /** Asks for a new login. */
  ask(): Ask;
  /** What each cookie of the new login is: a part of the key or of the answer. */
  parts: Record<string, string>;
  /** A saved login belongs to the same person if one of these cookies says the same as that part of the key. */
  whose: { cookies: string[]; part: string };
  /** False if the key no longer counts. Throws if it may pass by itself. */
  read(answer: string): boolean;
}

/** How a person signs in, and where that login may be sent. Fixed when the login is stored. */
export interface LoginPlan {
  /** Connections with the same id share one browser window, so signing in once is enough. */
  id: string;
  /** Names what is saved from it. Connections that need more of the login than others save it apart, under a name of their own. */
  part: string;
  /** The website's name, for buttons and messages. */
  name: string;
  /** The company's own page. It asks people to sign in, and shows the settings that matter once they are. */
  page: string;
  /** Where the browser hands out the login, if that isn't the page itself. Some websites tie it to one address only. */
  at?: string;
  /** The only websites this login is ever sent to. */
  hosts: string[];
  /** Websites that may be asked without the login. */
  open?: string[];
  /** Sets of cookies. Any one complete set proves someone is signed in. */
  cookies: string[][];
  /** For a login with no website to sign in on: the person types it into a form of the app. It goes into one question and is then forgotten. */
  typed?: {
    fields: { name: string; label: string; secret?: true }[];
    /** What to ask, writing {{typed:NAME}} where a value goes. `start` is saved with the login. */
    ask(typed: Record<string, string>): { ask: Ask; typed: Record<string, string>; start: Record<string, string> };
    /** Explains an answer that is a refusal, by throwing. */
    read(answer: string): void;
  };
  /** Said when the website ends this login by itself after a while, though nobody did anything wrong. Its sign-in then starts anew, because the website's page may still look signed in. */
  runsOut?: string;
  /** How to get a new one without the person, where the website has a way for that. */
  again?: Again;
  /** It changes with every use, so there can only ever be one of it. A second PC with the same one would end it for both. */
  alone?: string;
  /** Asks the website whether the login really works. */
  works(ask: (a: Ask) => Promise<string>): Promise<boolean>;
  /** Who the login is in this connection's game. Only where one sign-in can serve several games, so that none of them gets somebody else's without the person having said so. */
  whose?(ask: (a: Ask) => Promise<string>): Promise<Theirs[]>;
  /** For one press on everything: what LODEST4R then does with this account, also in the person's name, and what could go wrong. */
  once: { does: string; wrong: string };
}

/** An account in a game, as a website knows it. */
export interface Theirs { uid: string; name?: string; level?: number }

/** What a connection found out. Everything is optional. */
export interface Reading {
  stamina?: { staminaId: string; value: number; at: number }[];
  /** This account's own maximum, for staminas that grow. */
  caps?: Record<string, number>;
  /** How far things on the checklist are, to be ticked. Never unticks anything. A count of 0 says that somebody looked and it is still open. */
  done?: { itemId: string; count: number }[];
  /** When things that take a while are ready again. */
  back?: { itemId: string; at: number }[];
  /** New pulls by banner. */
  pulls?: Record<string, PullRecord[]>;
  /** Pulls since the last hit, by "banner/counter". `sure` is left out if nobody knows. */
  counts?: Record<string, { since: number; sure?: boolean }>;
  /** Pins on the map that the website knows were collected. Never touches one the person said something about. */
  found?: string[];
  /** Pulls seen while they were made, by banner. They come again and again, and each counts once. */
  heard?: Record<string, { at: number; name: string; rarity: number }[]>;
  /** Pulls seen whose banner nobody can tell. */
  lost?: { at: number }[];
  /** When there was a sign of a pull last, understood or not. */
  pulled?: number;
  /** Whose account it is. */
  who?: { uid?: string; name?: string; level?: number };
  /** What is saved up, by currency. */
  wallet?: Record<string, number>;
  /** What came in each month, written like 2026-12, as the game's own record has it. */
  earned?: Record<string, Earned[]>;
  about?: About;
  /** When somebody last played, where the game itself says so. */
  played?: { from: number; to: number; sign: string };
  /** `about` holds only some of what the account owns. */
  some?: true;
  /** The server the account turned out to be on, if it isn't the one that was picked. */
  server?: string;
}

export interface Job {
  pack: GamePack;
  server: string;
  ask: (a: Ask) => Promise<string>;
  /** A public list from one of the connection's open websites, or the copy on this PC if it is younger than `days`. */
  list: (name: string, url: string, days: number) => Promise<string>;
  /** Notes for the next run, such as a website's pass that lasts a while. Kept only while the app runs, one for each saved login. */
  memo: Map<string, string>;
  /** Waits a moment, so a website isn't asked too fast. */
  pause: (ms: number) => Promise<unknown>;
  goals: Goal[];
  /** The characters already known. */
  owned: Owned[];
  /** What is in the bag, if anything ever read it. */
  bag?: Bag;
  uid?: string;
  /** The numbers of this game's other accounts here. What belongs to them is never meant. */
  others?: string[];
  /** What the LODEST4R server knows about the game, if it is switched on and has ever answered. */
  live?: Live;
  /** Gift codes nobody has used on this account yet. */
  codes: () => string[];
  /** Writes down at once what became of a code, so nothing is lost if the next one fails. False if the connection was switched off meanwhile. */
  redeemed: (code: string, what: Omit<Redeemed, "at">) => Promise<boolean>;
  /** The newest pull already saved for a banner, from the game's own history. */
  newest: (banner: string) => string | undefined;
}

/**
 * Which of somebody's game accounts on a website is meant: the one whose number stands here, else the one on the server picked here,
 * else the one that has come furthest, because a server nobody plays on was picked by mistake.
 */
export function whichOf<T>(all: T[], { uid, others = [] }: Pick<Job, "uid" | "others">, number: (x: T) => string, here: (x: T) => boolean, level: (x: T) => unknown): T | undefined {
  const free = all.filter((x) => !others.includes(number(x)));
  return all.find((x) => number(x) === uid?.trim()) ?? free.find(here) ?? [...free].sort((a, b) => (Number(level(b)) || 0) - (Number(level(a)) || 0))[0];
}

export interface Connection {
  /** Websites it asks without any login. */
  open?: string[];
  /** Needs the account's number typed in first. */
  needsUid?: true;
  /** The listening part of LODEST4R that fetches it. What it finds goes through `readFile`. */
  helper?: string;
  /** It reads a file the person picks. It may ask its websites about what it found there. */
  readFile?(text: string, job: Job): Reading | Promise<Reading>;
  /** The game whose link to its own pull history the shell can find on this PC, once the person has opened that history. What it finds goes through `readFile`. */
  trail?: string;
  /** An older connection this one took the place of, and the saved login that was only for it. Whoever had it on gets that login erased. */
  replaces?: { id: string; part?: string; browser: string };
  /** It reads how much stamina is left off the game's own screen, whenever the game shows it. */
  screen?: true;
  /** Understands the small numbers a helper tells while the game runs. */
  readLive?(live: unknown, job: Job): Reading;
  /** The file isn't plain text: each letter of `text` is one byte of it. */
  bytes?: true;
  /** The kind of file to offer when choosing, such as ".log". ".json" if missing. */
  files?: string;
  /** The person may paste a text instead of picking a file. This is what the box asks for. */
  paste?: string;
  /** Matches the connection id a game piece lists. */
  id: string;
  /** Missing for a connection that needs no login. */
  login?: LoginPlan;
  /** The LODEST4R server can do this too, while the PC is off, if the person leaves it a copy of the login. This is the name the server has for the website. */
  away?: string;
  /** How often it may run by itself. */
  everyMinutes: number;
  /** No need to run while this item is ticked. */
  untilDone?: string;
  /** Also runs as soon as a goal changes. */
  forGoals?: true;
  /** Also runs as soon as there is a new gift code. */
  forCodes?: true;
  /** Another connection it lives from. It needs no login and is switched on along with this one. */
  needs?: string;
  /** Missing if it never asks a website. */
  run?(job: Job): Promise<Reading>;
}

/** Whether a number told while the game runs is another one than the last time. The game tells it again only when it changes, so an old one says nothing about now. */
export function changed(job: Pick<Job, "memo">, key: string, value: unknown): boolean {
  const text = JSON.stringify(value ?? null);
  if (value === undefined || value === null || job.memo.get(`live ${key}`) === text) return false;
  job.memo.set(`live ${key}`, text);
  return true;
}

export interface LivePull { at: number; banner: number; got: [name: string, stars: number][] }
/** Sorts pulls by banner. `banners` gives the game's own numbers a name; 0 means that nobody could tell which one it was. */
export function readPulls(list: LivePull[] | undefined, banners: Record<number, string>, job: Pick<Job, "owned">): Pick<Reading, "heard" | "lost"> {
  const heard: NonNullable<Reading["heard"]> = {}, lost: NonNullable<Reading["lost"]> = [];
  for (const p of list ?? []) {
    if (!p.banner) lost.push(...p.got.map(() => ({ at: p.at })));
    const name = banners[p.banner];
    // The list of stars may be older than the newest character.
    if (name) (heard[name] ??= []).push(...p.got.map(([n, stars]) => ({ at: p.at, name: n, rarity: stars || job.owned.find((o) => o.name === n)?.rarity || 0 })));
  }
  return { ...(Object.keys(heard).length && { heard }), ...(lost.length && { lost }) };
}
export interface LiveWho { uid?: string | number | null; name?: string | null; level?: number | null }
/** Whose account a listener hears. Nothing if this game never says it. */
export const whoIn = (live: unknown): LiveWho | undefined => (live as { who?: LiveWho | null } | null | undefined)?.who ?? undefined;
export const readWho = (w?: LiveWho): Pick<Reading, "who"> => (w?.uid || w?.name || w?.level ? { who: { ...(w.uid && { uid: String(w.uid) }), ...(w.name && { name: w.name }), ...(w.level && { level: w.level }) } } : {});

/** The link to a pull history no longer works. Only opening the history in the game makes a new one. */
export class LinkOver extends Error {}
/** The link works, but it is somebody else's history. */
export class OtherAccount extends Error {
  readonly uid: string;
  constructor(message: string, uid: string) { super(message); this.uid = uid; }
}

/** Only the person can fix this. Trying again by itself would not help. */
export class NeedsPerson extends Error {
  /** "sign in" when the login stopped working, "website" when something has to be done on the website. */
  readonly where: "sign in" | "website";
  constructor(message: string, where: "sign in" | "website") {
    super(message);
    this.where = where;
  }
}
/** The login works, but it belongs to somebody else than the account here. Nothing that it says counts. */
export class WrongSignIn extends NeedsPerson {
  constructor(message: string) { super(message, "sign in"); }
}
