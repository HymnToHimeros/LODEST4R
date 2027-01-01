// What the server gathers, and how it is written down. Everybody who adds a source or reads from the server goes by this.
// The server lives beside the app: the app builds, runs and passes its tests without this folder.

/** The same names as the folders in games/. */
export type GameId = "genshin" | "star-rail" | "zenless" | "wuthering-waves" | "endfield" | "silver-palace";
export const GAMES: GameId[] = ["genshin", "star-rail", "zenless", "wuthering-waves", "endfield", "silver-palace"];

/** Every number says how sure it is, here as everywhere else. */
export type Sure = "exact" | "estimated" | "rule of thumb";

/**
 * A moment. With a zone it is the same everywhere: "2027-01-11T02:59:00Z".
 * Without one it is each game server's own clock: "2027-01-11T03:59". Many events end at a different moment in Europe than in Asia.
 */
export type Moment = string;

export interface Gift {
  /** As the game writes it in English. */
  name: string;
  amount: number;
  /** If it is one of the currencies in the game's own file (games/<game>/game.json, "currencies"), its id there. Only these are added up into pulls. */
  currency?: string;
}

/** Something that goes on in a game for a while. */
export interface Happening {
  /** Stays the same from one reading to the next, and doesn't depend on the source: "the-winds-refrain-2026-12-31". */
  id: string;
  game: GameId;
  /** "web" is outside the game, "login" only takes signing in, "challenge" is a season of a mode that comes back. */
  kind: "event" | "web" | "login" | "challenge" | "banner" | "shop";
  name: string;
  from?: Moment;
  until?: Moment;
  /** What there is to do, in one or two plain sentences of our own. */
  note?: string;
  /** What it takes to join, such as a level or a quest. */
  needs?: string;
  /** Everything it gives in full. Left out if nobody knows, never guessed. */
  gives?: Gift[];
  /** Banners: who or what is featured. */
  up?: string[];
  /** The game's own version it belongs to. */
  version?: string;
  sure: Sure;
  source: { name: string; url: string };
}

export interface Code {
  code: string;
  gives: Gift[];
  until?: Moment;
  note?: string;
  source: { name: string; url: string };
}

/** Something new that stands in a game's test version, but not in the live one yet. */
export interface Newcomer {
  id: string;
  kind: "character" | "weapon" | "gear" | "helper";
  name: string;
  version: string;
  /** In the game's own words: "5-star", "S-rank", "Ice", "Attack". */
  about: string[];
  source: { name: string; url: string };
}

export interface Found {
  happenings?: Happening[];
  codes?: Code[];
  newcomers?: Newcomer[];
  /** The version that is live right now, such as "7.3". */
  live?: string;
}

/** Asks a website and gives back its text. Anything but a good answer throws. */
export type Ask = (url: string, more?: { method?: "GET" | "POST"; headers?: Record<string, string>; body?: string }) => Promise<string>;

/**
 * One place the server reads from. The server keeps what a source said last, so one that fails only leaves its own part as it was.
 * A run may take two minutes, but only about one second of real work, so nothing heavy: plain requests, no browser, no large tables.
 */
export interface Source {
  /** "ennead-genshin". */
  id: string;
  game: GameId;
  from: { name: string; url: string; licence?: string };
  everyHours: number;
  read(ask: Ask, now: number): Promise<Found>;
}
