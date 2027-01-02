import { affordable, duration } from "./calc";
import { flowOf, offsetOf } from "./flow";
import { wayTo } from "./goal";
import { choresOf } from "./route";
import type { Account, AccountData, Chore, GamePack } from "./types";

// What matters most right now. Everything there is to do in one order, so nobody has to look through six lists.
// The order is a rule of thumb: what is lost for good and is worth much comes first.

const HOUR = 3_600_000;
const DAY = 24 * HOUR;
/** Below this nothing is lost by waiting. */
const IDLE = 2;
/** Fifteen small steps don't matter three times as much as five. The route shares the worth of a task out over at most this many. */
const STEPS = 5;

export interface First extends Omit<Chore, "what"> {
  what: Chore["what"] | "banner";
  /** How soon it has to be done. */
  when: "day" | "week" | "later";
  /** Put aside by the person until this round is over. */
  aside?: true;
}

/** Until when something is put aside, kept with the other numbers of the account. */
export const asideKey = (id: string) => `aside/${id}`;

const whenOf = (left: number): First["when"] => (left <= DAY ? "day" : left <= 7 * DAY ? "week" : "later");

/** The one somebody saves for is about to leave. */
function leaving(pack: GamePack, account: Account, d: AccountData, now: number): First[] {
  // Most of the time nobody is about to leave, and then nothing has to be worked out.
  if (!d.aim || !d.about.running?.some((r) => r.ends > now && r.ends - now <= 7 * DAY)) return [];
  const way = wayTo(pack, account, d, now, flowOf(pack, offsetOf(pack, account), d, now).wallet);
  if (!way?.runs || way.until! - now > 7 * DAY || !pack.banners[0]) return [];
  const many = (n: number) => `${n} ${pack.pullWords[n === 1 ? 0 : 1]}`;
  const saved = affordable(pack.banners[0], way.wallet);
  return [{
    id: "banner", packId: pack.id, accountId: account.id, what: "banner", name: `${way.name} leaves`, minutes: 1, count: 1, worth: way.until! - now < 2 * DAY ? 60 : 24, ends: way.until!, when: whenOf(way.until! - now),
    why: `${duration(way.until! - now)} left. You have ${many(saved)}, a ${Math.round(way.chance(saved) * 100)}% chance.`,
  }];
}

/** Everything one account has open, best first. Nothing that can wait without a loss is in it. */
export function firstOf(pack: GamePack, account: Account, d: AccountData, now: number): First[] {
  const out = new Map<string, First>();
  for (const c of choresOf(pack, account, d, {}, now, true)) {
    if (c.what === "stamina" && c.worth <= IDLE) continue;
    const had = out.get(c.id);
    out.set(c.id, had ? { ...had, count: had.count + 1, minutes: had.minutes + c.minutes, worth: had.worth + (c.what === "item" && had.count >= STEPS ? 0 : c.worth) } : { ...c, when: whenOf(c.ends - now) });
  }
  return order([...out.values(), ...leaving(pack, account, d, now)].map((x) => ((d.own[asideKey(x.id)] ?? 0) > now ? { ...x, aside: true as const } : x)));
}

export const order = (all: First[]) => [...all].sort((a, b) => b.worth - a.worth || a.ends - b.ends || a.name.localeCompare(b.name));

