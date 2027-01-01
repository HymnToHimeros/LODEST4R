import type { Code, Happening, Newcomer, Pays } from "../app/core/live";

// One place the server reads from, and what it finds there. Every file in server/sources/ gives back one or more of these.

/** The same names as the folders in games/. */
export type GameId = "genshin" | "star-rail" | "zenless" | "wuthering-waves" | "endfield" | "silver-palace";

/** Asks a website and gives back its text. Anything but a good answer throws. */
export type Ask = (url: string, more?: { method?: "GET" | "POST"; headers?: Record<string, string>; body?: string }) => Promise<string>;

/** What a source found, by the name of the list it belongs to. Each list is all that this place has to say, not only what is new. */
export interface Found {
  happenings?: Omit<Happening, "since">[];
  gives?: Omit<Pays, "since">[];
  codes?: Omit<Code, "since">[];
  newcomers?: Omit<Newcomer, "since">[];
  [list: string]: { id: string; name: string }[] | undefined;
}

/**
 * The server keeps what a source said last, so one that fails only leaves its own part as it was.
 * A reading may take a minute, but only about one second of real work: plain requests, no browser, no large tables.
 */
export interface Source {
  /** "ennead-genshin". */
  id: string;
  game: GameId;
  from: { name: string; url: string; licence?: string };
  everyHours: number;
  /** Lists in which having nothing is an answer too. Otherwise an empty list is taken for a place that has changed, and leaves everything as it was. */
  mayBeEmpty?: string[];
  /** When two places speak about the same thing, the higher one wins, field by field. 10 if missing, and always below 50, which is Claude's. */
  rank?: number;
  read(ask: Ask, now: number): Promise<Found>;
}
