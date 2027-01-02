import { nextReset } from "./calc";
import { helpEnds, offsetOf, resetOf } from "./flow";
import { standing, type Round, type Standing } from "./rounds";
import type { Account, AccountData, GamePack, ResetDef } from "./types";
import { gameDate, lostSince } from "./waste";

// How reliable somebody who looks after the account is. Only what a login or listening really saw counts as missed,
// a round nobody looked at stays unknown.

const DAY = 86_400_000;
/** So many days and longer rounds are shown. */
export const DAYS = 14, ROUNDS = 4;

/** `none` is a round that wasn't theirs. */
export interface Mark { ends: number; state: Standing | "none"; seen?: Round }
export interface Row { id: string; name: string; reset: ResetDef; marks: Mark[]; done: number; of: number }
export interface Report { days: Row[]; rounds: Row[]; dates: string[]; done: number; missed: number; unknown: number; waste: { id: string; name: string; days: number[]; all: number }[] }

/** The ends of the last `n` rounds, the one that is running included, oldest first. */
function lastEnds(reset: ResetDef, offset: number, now: number, n: number): number[] {
  const out: number[] = [];
  const back = { day: 1, week: 7, month: 31, days: reset.days ?? 1 }[reset.every] * (n + 1) * DAY;
  for (let t = nextReset(reset, offset, now - back); out.length < 100; t = nextReset(reset, offset, t)) { out.push(t); if (t > now) break; }
  return out.slice(-n);
}

/** Nothing if nobody looked after the account in that time. */
export function reportOf(pack: GamePack, account: Account, d: AccountData, now: number): Report | undefined {
  const offset = offsetOf(pack, account), daily = pack.resets.find((r) => r.every === "day");
  if (!daily) return undefined;
  const ends = lastEnds(daily, offset, now, DAYS), begin = ends[0]! - DAY;
  const helps = (d.help ?? []).map((h) => ({ ...h, till: helpEnds(pack, offset, h) })).filter((h) => h.till > begin && h.from <= now + 5 * 60_000 && h.till > h.from);
  if (!helps.length) return undefined;
  // It was theirs if they looked after it when the round closed, or still do.
  const theirs = (id: string, end: number) => helps.some((h) => h.does.includes(id) && h.from < end && (h.till >= end || (end > now && h.till > now)));
  const rows = pack.checklist.flatMap((c): Row[] => {
    const reset = resetOf(pack, c.id);
    if (!reset || !helps.some((h) => h.does.includes(c.id))) return [];
    const marks = lastEnds(reset, offset, now, reset.every === "day" ? DAYS : ROUNDS).map((end): Mark => {
      const seen = d.rounds?.[c.id]?.find((x) => Math.abs(x.ends - end) < 3_600_000);
      return { ends: end, state: theirs(c.id, end) ? standing(reset, offset, d.rounds?.[c.id], end, now) : "none", ...(seen && { seen }) };
    });
    const done = marks.filter((m) => m.state === "done").length;
    return [{ id: c.id, name: c.name, reset, marks, done, of: done + marks.filter((m) => m.state === "missed").length }];
  }).filter((r) => r.marks.some((m) => m.state !== "none"));
  const all = rows.flatMap((r) => r.marks), many = (s: Mark["state"]) => all.filter((m) => m.state === s).length;
  const dates = ends.map((e) => gameDate(pack, offset, e - 1));
  const theirDay = ends.map((e) => helps.some((h) => h.from < e && h.till > e - DAY));
  return {
    days: rows.filter((r) => r.reset.every === "day"), rounds: rows.filter((r) => r.reset.every !== "day"), dates,
    done: many("done"), missed: many("missed"), unknown: many("unknown"),
    waste: pack.stamina.flatMap((s) => {
      const since = lostSince(pack, account, d, s.id, now);
      const days = dates.map((x, i) => (theirDay[i] ? (d.wasted?.[s.id]?.[x] ?? 0) + (since[x] ?? 0) : 0)), sum = days.reduce((a, b) => a + b, 0);
      return sum ? [{ id: s.id, name: s.name, days, all: sum }] : [];
    }),
  };
}
