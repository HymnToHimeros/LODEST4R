import type { GamePack } from "./types";

// What the LODEST4R server knows about the games, and how it is written down. Nothing in here is about a person.
// The server (server/) goes by these shapes too. The app works without it: then it only lacks what nobody else tells it.

/** Every number says how sure it is, here as everywhere else. */
export type Sure = "exact" | "estimated" | "rule of thumb";

/**
 * A moment. With a Z at the end it is the same everywhere: "2027-01-11T02:59:00Z".
 * Without one it is each game server's own clock: "2027-01-11T03:59". Many events end at a different moment in Europe than in Asia.
 */
export type Moment = string;
export interface Place { name: string; url: string }

export interface Gift {
  /** As the game writes it in English. */
  name: string;
  /** 0 means that there is some of it, but nobody says how much. */
  amount: number;
  /** Where it is random: `amount` is the least, this is the most. */
  most?: number;
  /** If it is one of the currencies in the game's own file, its id there. Only these are added up into pulls. */
  currency?: string;
}
/** A piece of something larger, such as one stage of an event. */
export interface Part { name: string; gives: Gift[]; needs?: string; how?: string }

interface Said {
  /** Stays the same from one reading to the next, and doesn't depend on where it was read: "the-winds-refrain-2026-12-31". */
  id: string;
  name: string;
  /** What there is to do, in one or two plain sentences of our own. */
  how?: string;
  /** What it takes to join, such as a level or a quest. */
  needs?: string;
  /** Everything it gives in full. Left out if nobody knows, never guessed. */
  gives?: Gift[];
  parts?: Part[];
  link?: string;
  sure: Sure;
  /** Left out where a whole list comes from one place. */
  sources?: Place[];
  /** The day somebody last checked it: "2027-01-01". */
  seen?: string;
  /** When the server first heard of it. */
  since?: string;
}

/** Something that goes on in a game for a while. */
export interface Happening extends Said {
  /**
   * "web" is outside the game, "login" only takes signing in, and "gift" waits in the game's mail.
   * "challenge" is a season of a mode that comes back and "pass" one of a battle pass. What those two give stands among what pays every time it comes round.
   */
  kind: "event" | "web" | "login" | "gift" | "challenge" | "pass" | "banner" | "shop";
  from?: Moment;
  until?: Moment;
  /** Where its maker names a version instead of a day: it ends together with "5.0", with all of "7.x", or with "this" one, the version that ran when it was written. */
  ends?: string;
  /** It stays in the game. Only its beginning is news. */
  stays?: true;
  /** Until when its rewards can still be picked up, if that is later. */
  claim?: Moment;
  /** Banners: who or what is featured. */
  up?: string[];
  /** Banners: what else comes more often, such as the 4-stars. */
  also?: string[];
  /** The address of its picture at the game's maker or another open place. The app fetches it when somebody looks at it. */
  picture?: string;
  /** The game's own version it belongs to. */
  version?: string;
  /** Its id in the long list "events", which knows every single task of it. */
  tasks?: string;
}

/** What something pays every time it comes round: dailies, weeklies, shops, passes, quests, achievements. */
export interface Pays extends Said {
  /** The heading it stands under, one of GROUPS, and a smaller one below it. */
  group: Group;
  part?: string;
  /** How often it can be had. A number is that many days. */
  every: Every;
  /** What has to be given for it, in a shop for example. */
  costs?: Gift[];
  /** How often it can be had each time. Once if missing, and 0 means as often as one likes. */
  times?: number;
  /** The id of something else that is done in its place, so the two aren't added up. */
  insteadOf?: string;
  /** How many steps it has. They are in the long list "steps", under the same id. */
  steps?: number;
  /** Where it stands among the others, because the server hands them out by their ids. */
  order?: number;
}
/** One of the long lists there are for a game, and how much is in it. The app fetches it once somebody opens it. */
export interface Longer { id: "achievements" | "quests" | "shops" | "events"; name: string; count: number; parts: number }
export const GROUPS = ["day", "week", "rounds", "version", "story", "exploring", "achievements", "firsts", "shops", "passes", "stamina"] as const;
export type Group = (typeof GROUPS)[number];
export type Every = "day" | "week" | "month" | "version" | "once" | number;

export interface Code { id: string; name: string; gives: string[]; note?: string; until?: Moment; since?: string; sources?: Place[] }

/** Something that stands in a game's test version, but not in the live one yet. `version` is "7.4", or "after 7.3" as long as nobody says which one it is. */
export interface Newcomer { id: string; name: string; kind: "character" | "weapon"; version: string; about: string[]; face?: string; art?: string; since?: string; sources?: Place[] }

/** Something leaked. Always shown as leaked and unconfirmed. */
export interface Leaked {
  id: string;
  name: string;
  /** "Character", "Weapon", "Event", "Story" ... */
  kind: string;
  note: string;
  version?: string;
  at: string;
  /** Who found it, as the channel names them. */
  by?: string;
  url: string;
  /** Addresses on Telegram's own servers, eight at most. They change from time to time. */
  pictures?: string[];
  /** How many there are in the channel, if that is more. */
  total?: number;
  videos?: number;
  /** It gives away the story. */
  spoiler?: true;
  /** Only sorted by simple rules so far. Nobody has looked at the pictures yet. */
  plain?: true;
  since?: string;
}

/** What the app holds of it, one for each game. It stays on this PC, so it is still there when the server isn't. */
export interface Live {
  /** When the server answered last, by this PC's clock. */
  at: number;
  /** How far this PC's clock is behind the real time, in milliseconds. */
  late?: number;
  /** How new each list is, in the server's own words. */
  stamps: Record<string, string>;
  happenings?: Happening[];
  gives?: Pays[];
  longer?: Longer[];
  codes?: Code[];
  newcomers?: Newcomer[];
  leaks?: Leaked[];
  /** One entry only: the version that can be played now. */
  version?: { id: string; name: string }[];
  /** Newer pieces of the game, one for each line of them: { id: "1.15", name: "1.15.3" }. */
  pieces?: { id: string; name: string }[];
}

/** Where the newest piece of a line lies. A piece only moves within its line: what raises the middle number may need a newer program. */
export const lineOf = (version: string) => version.split(".").slice(0, 2).join(".");
export const pieceFile = (game: string, line: string) => `games/${game}-${line.replaceAll(".", "-")}.json`;

/** What a piece from the server may change: the facts that get old. Whom the app asks, which windows it looks for, its warnings and every address stay as they came with the program. */
const FACTS = ["versions", "resets", "checklist", "currencies", "income", "rewards", "banners", "collection", "stamina", "time", "notice"] as const satisfies (keyof GamePack)[];
export const withFacts = (has: GamePack, from: GamePack): GamePack =>
  ({ ...has, version: from.version, ...Object.fromEntries(FACTS.flatMap((k) => (from[k] === undefined ? [] : [[k, from[k]]]))) });

export const SERVER = "hydvptmlrpbrufzwyxss.supabase.co";
/** This only opens the door that everybody may use. It is no secret, and it belongs to no one. */
export const DOOR = "sb_publishable_vTFHqy5ZqabHfyTZaTDK7w_3w_2p3D7";

/** A list that the app holds already only brings what is new or different, and the ids of what is gone. Without `gone`, `items` is everything. */
export interface Answer { now: string; game: string; lists: Record<string, { stamp: string; items?: { id: string }[]; gone?: string[] }> }
/** The question for what is new about a game. `only` asks for one of the long lists by its name. */
export const askFor = (game: string, have: Record<string, string> = {}, only?: string) => ({
  method: "GET" as const,
  url: `https://${SERVER}/rest/v1/rpc/live?${new URLSearchParams({ game, have: JSON.stringify(have), ...(only && { only_list: only }) })}`,
  headers: { apikey: DOOR },
});

const listOf = (l: Live | undefined, name: string) => (l as unknown as Record<string, { id: string }[] | undefined> | undefined)?.[name];

/** What the app holds already, for the question. A list that got lost is asked for anew. */
export const haveOf = (l?: Live): Record<string, string> => Object.fromEntries(Object.entries(l?.stamps ?? {}).filter(([name]) => Array.isArray(listOf(l, name))));

/** Puts an answer together with what was there. Throws if it isn't an answer of the server. */
export function mergeLive(old: Live | undefined, text: string, at: number): Live {
  const a = JSON.parse(text) as Answer, now = Date.parse(a?.now);
  if (Number.isNaN(now) || typeof a.lists !== "object" || !a.lists) throw new Error("The LODEST4R server said something that can't be read.");
  // A list the server no longer has isn't carried along.
  const next = { at, late: now - at, stamps: {} } as Live, lists = next as unknown as Record<string, { id: string }[]>;
  for (const [name, { stamp, items, gone }] of Object.entries(a.lists)) {
    if (["at", "late", "stamps"].includes(name)) continue;
    const before = listOf(old, name);
    if (!items && !before) continue;
    const out = new Set([...(gone ?? []), ...(items ?? []).map((i) => i.id)]);
    lists[name] = !items ? before! : gone ? [...items, ...(before ?? []).filter((i) => !out.has(i.id))] : items;
    next.stamps[name] = stamp;
  }
  return next;
}

/** Large files that everybody may read, such as the team builder's and the long lists. Best read with host.kept(), which keeps a copy on this PC. */
export const openFile = (path: string) => `https://${SERVER}/storage/v1/object/public/open/${path}`;

/** A moment as a number, on the clock of a game server `offset` hours from UTC. */
export const momentAt = (m: Moment, offset: number): number =>
  /(Z|[+-]\d\d:?\d\d)$/.test(m) ? Date.parse(m) : Date.parse(`${m.length === 10 ? `${m}T00:00` : m}Z`) - offset * 3_600_000;
