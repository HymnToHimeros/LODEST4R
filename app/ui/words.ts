import { said } from "../core/said";
import type { Certainty } from "../core/types";

// How the pages say numbers, days and how sure something is.

const MINUTE = 60_000, HOUR = 60 * MINUTE;
export const DAY = 24 * HOUR;
export const SURE: Record<Certainty, string> = { exact: "Exact", estimated: "Estimated", "rule of thumb": "Rule of thumb" };
export const amount = (n: number) => n.toLocaleString("en-GB");
export const clock = (t: number) => said(t, { hour: "2-digit", minute: "2-digit" });
export const count = (n: number, one: string, many = `${one}s`) => `${amount(n)} ${n === 1 ? one : many}`;
/** "15 March". */
export const dayText = (t: number) => said(t, { day: "numeric", month: "long" });
/** "a, b and c". */
export const list = (all: string[]) => (all.length < 2 ? all.join("") : `${all.slice(0, -1).join(", ")} and ${all.at(-1)}`);

/** "tomorrow at 03:59". */
export function when(t: number, now: number): string {
  const day = (x: number) => new Date(x).toDateString();
  const name = day(t) === day(now) ? "today" : day(t) === day(now + DAY) ? "tomorrow" : said(t, t - now < 6 * DAY ? { weekday: "long" } : { day: "numeric", month: "long" });
  return `${name} at ${clock(t)}`;
}

/** The one unit that says how long something still is: 24 days, 31 hours, 12 minutes. */
export function span(ms: number): [n: number, unit: string] {
  const left = Math.max(0, ms), [n, unit] = left >= 2 * DAY ? [Math.floor(left / DAY), "day"] : left >= HOUR ? [Math.floor(left / HOUR), "hour"] : [Math.ceil(left / MINUTE), "minute"];
  return [n, n === 1 ? unit : `${unit}s`];
}
