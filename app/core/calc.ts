import type { CounterDef, ResetDef, StaminaDef, StaminaEntry } from "./types";

const HOUR = 3_600_000;
const DAY = 24 * HOUR;

/** Stamina now, counted forward from the last known value. */
export function staminaNow(def: StaminaDef, e: StaminaEntry | undefined, now: number) {
  if (!e) return null;
  const step = def.secondsPerPoint * 1000;
  // A value above the cap is allowed in many games. It simply stops growing.
  if (e.value >= def.cap) return { value: e.value, fullAt: e.at, full: true };
  const gained = Math.floor(Math.max(0, now - e.at) / step);
  const value = Math.min(def.cap, e.value + gained);
  return { value, fullAt: e.at + (def.cap - e.value) * step, full: value >= def.cap };
}

/** The next time a reset happens, on the server's clock. */
export function nextReset(r: ResetDef, utcOffset: number, now: number): number {
  const shift = utcOffset * HOUR;
  const local = now + shift;
  let t = Math.floor(local / DAY) * DAY + r.hour * HOUR;
  if (r.every === "week") {
    const today = new Date(local).getUTCDay();
    t += (((r.weekday ?? 0) - today + 7) % 7) * DAY;
  }
  const length = r.every === "week" ? 7 * DAY : DAY;
  if (t <= local) t += length;
  return t - shift;
}

/** How far through the current day or week it is, 0 to 1. */
export function resetShare(r: ResetDef, utcOffset: number, now: number): number {
  return 1 - (nextReset(r, utcOffset, now) - now) / (r.every === "week" ? 7 * DAY : DAY);
}

/** A tick counts until the reset after it was made. */
export function isChecked(r: ResetDef, utcOffset: number, checkedAt: number | undefined, now: number): boolean {
  return checkedAt !== undefined && nextReset(r, utcOffset, checkedAt) > now;
}

/** Chance on one particular pull, counting from 1. */
export function chanceOnPull(c: CounterDef, pull: number): number {
  if (pull >= c.hard) return 1;
  const extra = c.softFrom !== undefined && pull >= c.softFrom ? (pull - c.softFrom + 1) * (c.softStep ?? 0) : 0;
  return Math.min(1, c.base + extra);
}

/** Chance of at least one hit in the next `pulls` pulls. */
export function chanceWithin(c: CounterDef, since: number, pulls: number): number {
  let miss = 1;
  for (let i = 1; i <= pulls && miss > 0; i++) miss *= 1 - chanceOnPull(c, since + i);
  return 1 - miss;
}

export function duration(ms: number): string {
  const m = Math.max(0, Math.ceil(ms / 60_000));
  const d = Math.floor(m / 1440);
  const h = Math.floor((m % 1440) / 60);
  if (d) return `${d}d ${h}h`;
  if (h) return `${h}h ${m % 60}m`;
  return `${m}m`;
}
