import type { Certainty } from "./types";

// What everything in a game gives: one record for each thing somebody can do, reach, buy or find.
// The lists come from the server, which gets them from the makers' own number tables and from open sources.

export interface Gift {
  /** In the game's own words, so that its picture can be found. */
  name: string;
  amount: number;
  /** The most it can be, where the game gives a random amount. `amount` is then the least. */
  most?: number;
  /** The id from the game file's "currencies". Only these are added up into pulls. */
  currency?: string;
}

/** The folders, in the order they are shown. They are the same for every game. */
export const GROUPS = ["day", "week", "rounds", "version", "story", "exploring", "achievements", "firsts", "shops", "passes", "stamina"] as const;
export type Group = (typeof GROUPS)[number];
/** How often it can be had. A number means every so many days. */
export type Every = "day" | "week" | "month" | "version" | "once" | number;

export interface Give {
  id: string;
  group: Group;
  /** A folder inside the folder, in the game's own words, such as a region or a chapter. */
  part?: string;
  name: string;
  /** What has to be done for it. */
  how?: string;
  every: Every;
  /** Everything for doing it once, or for buying it once. */
  gives: Gift[];
  /** The single steps, where the whole is made of several. Together they are what `gives` says. */
  steps?: { name: string; gives: Gift[] }[];
  costs?: Gift[];
  /** How often it can be had in that time, if more than once. */
  times?: number;
  needs?: string;
  /** Only one of the two can be had, so this one isn't added up. */
  insteadOf?: string;
  sure: Certainty;
  /** Left out where the whole list comes from one place. */
  source?: { name: string; url: string };
  /** The day somebody last looked, such as "2027-01-01". */
  seen?: string;
}
