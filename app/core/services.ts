import { nextReset } from "./calc";
import { helpEnds, helpOver, resetOf } from "./flow";
import { standing } from "./rounds";
import type { AccountData, GamePack, Help } from "./types";
import { gameDate } from "./waste";

// Everybody who ever looked after an account, from which day to which, and how much of it was really seen.
// Changing what somebody does ends one entry and begins the next at the same moment. Together they are one service.

const HOUR = 3_600_000, DAY = 24 * HOUR;

export interface Service {
  /** When its first entry begins. It is also how a service is found again. */
  from: number;
  /** Days as the game counts them, written like 2027-01-31. `until` is empty without a last day. */
  begin: string;
  until: string;
  who?: string;
  does: string[];
  state: "ahead" | "now" | "over";
  /** Whole days that are over, and days still to come, today among them. */
  done: number;
  left?: number;
  total?: number;
  /** Rounds that are over: seen done, seen open at the end, and those nobody looked at. */
  seen: { done: number; missed: number; unknown: number };
}

/** The moment a day of the game begins. */
export const dayStart = (pack: GamePack, offset: number, day: string) => Date.parse(day) + ((pack.resets.find((r) => r.every === "day")?.hour ?? 0) - offset) * HOUR;
/** The last day of so many, the first one included. */
export const lastDay = (begin: string, days: number) => new Date(Date.parse(begin) + (Math.max(1, days) - 1) * DAY).toISOString().slice(0, 10);
/** How many days from one to the other, both included. */
export const daysOf = (begin: string, until: string) => Math.round((Date.parse(until) - Date.parse(begin)) / DAY) + 1;
export const isDay = (x: string) => /^\d{4}-\d\d-\d\d$/.test(x) && !Number.isNaN(Date.parse(x));

/** Puts entries that follow each other without a gap together. */
export function chains(list: Help[] = []): Help[][] {
  const out: Help[][] = [];
  for (const h of list) {
    const last = out.at(-1);
    if (last && last.at(-1)!.to === h.from) last.push(h); else out.push([h]);
  }
  return out;
}

/** The service that already covers some of this time. `apart` is left out: the one that is being changed. */
export function clash(pack: GamePack, offset: number, d: AccountData, from: number, to: number, now: number, apart?: number): Service | undefined {
  return servicesOf(pack, offset, d, now).find((s, i) => s.from !== apart && s.from < to && from < helpEnds(pack, offset, chains(d.help)[i]!.at(-1)!));
}

export function servicesOf(pack: GamePack, offset: number, d: AccountData, now: number): Service[] {
  return chains(d.help).map((parts): Service => {
    const first = parts[0]!, last = parts.at(-1)!, ends = helpEnds(pack, offset, last);
    const begin = gameDate(pack, offset, first.from), today = gameDate(pack, offset, now);
    const until = last.to !== undefined && last.to <= ends ? gameDate(pack, offset, Math.max(first.from, last.to - 1)) : last.until;
    // By the day, not the moment: a page drawn a blink before the press would call what began just now a plan.
    const state = helpOver(pack, offset, last, now) ? "over" : begin > today ? "ahead" : "now";
    const total = until ? Math.max(1, daysOf(begin, until)) : undefined;
    const done = state === "ahead" ? 0 : state === "over" ? total! : daysOf(begin, today) - 1;
    const seen = { done: 0, missed: 0, unknown: 0 };
    for (const h of parts) for (const id of h.does) {
      const reset = pack.checklist.some((c) => c.id === id) && resetOf(pack, id);
      if (!reset) continue;
      const stop = Math.min(now, helpEnds(pack, offset, h));
      for (let t = nextReset(reset, offset, h.from), i = 0; t <= stop && i < 1500; t = nextReset(reset, offset, t), i++) {
        const was = standing(reset, offset, d.rounds?.[id], t, now);
        if (was !== "open") seen[was]++;
      }
    }
    return { from: first.from, begin, until, ...(last.who && { who: last.who }), does: last.does, state, done, ...(total !== undefined && { total, left: state === "over" ? 0 : total - done }), seen };
  });
}
