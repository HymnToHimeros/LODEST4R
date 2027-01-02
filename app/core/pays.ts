import { addMoney, begun, isToDo, moneyOf, type Going } from "./events";
import { pullsIn } from "./goal";
import type { Live, Pays } from "./live";
import { plainName } from "./names";
import type { Certainty, GamePack } from "./types";

// What one version of a game pays to everybody who does what comes round again and again, source by source.
// Nothing that has to be bought is in it, and nothing that is there only once.

const DAY = 86_400_000;
/** How long a month is on average. */
const MONTH = 30.4;

export interface PaySource {
  id: string;
  name: string;
  /** "events" are all events together. */
  group: Pays["group"] | "events";
  /** How often it comes round in one version. */
  times: number;
  /** In one version, all rounds together. */
  gives: Record<string, number>;
  sure: Certainty;
}
export interface VersionPays { name: string; days: number; from?: number; until?: number; sources: PaySource[] }

/** How often something comes round in so many days. */
export const timesIn = (every: Pays["every"], days: number) => (every === "day" ? days : every === "week" ? days / 7 : every === "month" ? days / MONTH : every === "version" ? 1 : every === "once" ? 0 : days / every);

/** The version that runs now: its name, when it began and when the next one begins. */
export function versionNow(pack: GamePack, now: number): { name: string; days: number; from?: number; until?: number } {
  const v = pack.versions, usual = v?.days ?? 42;
  if (!v) return { name: "", days: usual };
  let from = 0, here: { name: string; from: number } | undefined;
  for (const x of v.list) {
    const told = x.from ?? x.expected;
    from = told ? Date.parse(`${told}T00:00:00Z`) : from + usual * DAY;
    if (from > now) return here ? { name: here.name, from: here.from, until: from, days: Math.round((from - here.from) / DAY) } : { name: "", days: usual };
    here = { name: x.name, from };
  }
  // Past the last one that has a name, the usual rhythm goes on.
  return here ? { name: now - here.from < usual * DAY ? here.name : "", from: here.from, until: here.from + usual * DAY, days: usual } : { name: "", days: usual };
}

const GROUPS = new Set<Pays["group"]>(["day", "week", "rounds", "version"]);
/** What comes round by itself and costs nothing but time. */
export const comesRound = (p: Pays) => GROUPS.has(p.group) && p.every !== "once" && !p.insteadOf && p.times !== 0;

/** One version, with what every source pays in it. The largest comes first. */
export function versionPays(pack: GamePack, live: Live | undefined, all: Going[], now: number): VersionPays {
  const v = versionNow(pack, now), pays = new Set(pack.banners[0]?.pays.map((p) => p.currency) ?? []);
  const counts = (g: Record<string, number>) => Object.keys(g).some((c) => pays.has(c));
  const sources: PaySource[] = [];
  for (const p of live?.gives ?? []) {
    const times = comesRound(p) ? timesIn(p.every, v.days) * (p.times ?? 1) : 0, gives = moneyOf(p.gives, times);
    if (times && counts(gives)) sources.push({ id: p.id, name: p.name, group: p.group, times, gives, sure: p.sure === "exact" && times % 1 ? "estimated" : p.sure });
  }
  // What began with this version or in it. Nobody knows yet what the rest of it brings.
  const events = all.filter((g) => isToDo(g) && !g.stays && begun(g, now) && (g.from === undefined || v.from === undefined || g.from >= v.from - DAY));
  const gives = events.reduce((sum, g) => addMoney(sum, g.gives?.length ? moneyOf(g.gives) : g.money), {} as Record<string, number>);
  if (counts(gives)) sources.push({ id: "events", name: "Events so far", group: "events", times: events.length, gives, sure: "estimated" });
  return { ...v, sources: sources.sort((a, b) => pullsIn(pack, b.gives) - pullsIn(pack, a.gives)) };
}

// What is there only once can be ticked off. Kept is how many pulls it was worth, so that it can be added up without the long lists.

/** A part of a long list, and something in it. */
export interface From { list: string; part?: string }
const partOf = (from: From) => `reward/${from.list}${from.part === undefined ? "" : `/${plainName(from.part)}`}`;
/** Under this it is kept: by its id, in a long list by the list and the part as well, and a whole part without an id. */
export const gotKey = (id: string | undefined, from?: From) => (from ? `${partOf(from)}${id === undefined ? "" : `/${id}`}` : `reward/${id}`);
/** Something that gives nothing to pull with still counts as ticked. */
export const gotWorth = (pulls: number) => Math.max(0.0001, Math.round(pulls * 10_000) / 10_000);

/** How many pulls were ticked off of something, or of all that is kept below it. */
export const gotOf = (own: Record<string, number>, key: string) => Object.entries(own).reduce((n, [k, v]) => (k === key || k.startsWith(`${key}/`) ? n + v : n), 0);
/** Whether it was ticked off, by itself or with all of its part. Less than nothing stands for the one thing that is still missing of a part. */
export function hasGot(own: Record<string, number>, id: string | undefined, from?: From): boolean {
  const mine = own[gotKey(id, from)] ?? 0;
  return mine > 0 || (mine === 0 && id !== undefined && from?.part !== undefined && (own[gotKey(undefined, from)] ?? 0) > 0);
}
/** What has to be kept so that it counts as ticked or not. */
export function tickGot(own: Record<string, number>, id: string | undefined, from: From | undefined, pulls: number, on: boolean): { key: string; value: number; under?: true } {
  const key = gotKey(id, from), worth = gotWorth(pulls);
  if (id === undefined) return { key, value: on ? worth : 0, under: true };
  const whole = from?.part !== undefined && (own[gotKey(undefined, from)] ?? 0) > 0;
  return { key, value: whole === on ? 0 : on ? worth : -worth };
}
