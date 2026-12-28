import type { BannerDef, Piece, ChecklistDef, CounterDef, ResetDef, StaminaDef, StaminaEntry, PullRecord } from "./types";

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

/** The same, for one that only fills while another is full. */
export function staminaOf(defs: StaminaDef[], entries: Record<string, StaminaEntry>, id: string, now: number): ReturnType<typeof staminaNow> {
  const def = defs.find((d) => d.id === id);
  const e = entries[id];
  if (!def || !e) return null;
  if (!def.after) return staminaNow(def, e, now);
  const first = staminaOf(defs, entries, def.after, now);
  // Nobody knows when the other one is full, so it stands still.
  if (!first) return { value: e.value, fullAt: Infinity, full: e.value >= def.cap };
  return staminaNow(def, { ...e, at: Math.max(e.at, first.fullAt) }, now);
}

/** The weekday in the game, which only changes at the daily reset. 0 is Sunday. */
export function gameDay(daily: ResetDef | undefined, utcOffset: number, now: number): number {
  return new Date(now + (utcOffset - (daily?.hour ?? 0)) * HOUR).getUTCDay();
}

/** Whole days from now until the start of a day written like 2027-01-31, on this computer's clock. */
export function daysUntil(day: string, now: number): number {
  const [y, m, d] = day.split("-").map(Number);
  if (!y || !m || !d) return 0;
  const t = new Date(now);
  return Math.max(0, Math.round((Date.UTC(y, m - 1, d) - Date.UTC(t.getFullYear(), t.getMonth(), t.getDate())) / DAY));
}

/** The resets on either side of now, on the server's clock. */
function around(r: ResetDef, serverOffset: number, now: number): [number, number] {
  const shift = (r.utcOffset ?? serverOffset) * HOUR;
  const local = now + shift;
  const d = new Date(local);
  const at = (n: number) => {
    if (r.every === "month") return Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + n, r.day ?? 1) + r.hour * HOUR;
    if (r.every === "days") {
      const length = (r.days ?? 1) * DAY;
      const first = Date.parse(`${r.from}T00:00:00Z`) + r.hour * HOUR;
      return first + (Math.floor((local - first) / length) + n) * length;
    }
    const back = r.every === "week" ? (d.getUTCDay() - (r.weekday ?? 0) + 7) % 7 : 0;
    return Math.floor(local / DAY) * DAY + r.hour * HOUR + (n * (r.every === "week" ? 7 : 1) - back) * DAY;
  };
  const [from, to] = at(0) <= local ? [at(0), at(1)] : [at(-1), at(0)];
  return [from - shift, to - shift];
}

export const nextReset = (r: ResetDef, utcOffset: number, now: number) => around(r, utcOffset, now)[1];

/** How far through the current day, week or month it is, 0 to 1. */
export function resetShare(r: ResetDef, utcOffset: number, now: number): number {
  const [from, to] = around(r, utcOffset, now);
  return (now - from) / (to - from);
}

/** When something ticked at `checkedAt` comes back. */
export function comesBack(c: ChecklistDef, resets: ResetDef[], utcOffset: number, checkedAt: number): number {
  if (c.cooldownHours) return checkedAt + c.cooldownHours * HOUR;
  return nextReset(resets.find((r) => r.id === c.reset)!, utcOffset, checkedAt);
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

/** Chance of getting the featured one in the next `pulls` pulls, allowing for losing it once first. */
export function chanceFeatured(c: CounterDef, since: number, guaranteed: boolean, pulls: number): number {
  if (!c.featured || guaranteed) return chanceWithin(c, since, pulls);
  let first = 1;
  let won = 0;
  // Chance of being in the guaranteed stretch, by pulls made in it so far.
  let second: number[] = [];
  for (let i = 1; i <= pulls; i++) {
    const after = [0];
    second.forEach((p, n) => {
      const hit = p * chanceOnPull(c, n + 1);
      won += hit;
      after[n + 1] = p - hit;
    });
    const hit = first * chanceOnPull(c, since + i);
    won += hit * c.featured.share;
    after[0] = hit * (1 - c.featured.share);
    first -= hit;
    second = after;
  }
  return Math.min(1, won);
}

/** The most pulls it can take. */
export function mostPulls(c: CounterDef, since: number, guaranteed: boolean): number {
  return Math.max(1, c.hard - since) + (c.featured && !guaranteed ? c.hard : 0);
}

export function affordable(b: BannerDef, wallet: Record<string, number>): number {
  return b.pays.reduce((n, p) => n + Math.floor((wallet[p.currency] ?? 0) / p.perPull), 0);
}

export function duration(ms: number): string {
  const m = Math.max(0, Math.ceil(ms / 60_000));
  const d = Math.floor(m / 1440);
  const h = Math.floor((m % 1440) / 60);
  if (d) return `${d}d ${h}h`;
  if (h) return `${h}h ${m % 60}m`;
  return `${m}m`;
}

/** Pull numbers are too long for ordinary numbers, but a longer one is always later. */
const later = (a: PullRecord, b: PullRecord) => a[0].length - b[0].length || (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0);

/** Adds new pulls to the old ones without counting any twice, oldest first. */
export function mergePulls(old: PullRecord[], more: PullRecord[]): PullRecord[] {
  return [...new Map([...old, ...more].map((r) => [r[0], r])).values()].sort(later);
}

/** Every prize of the counted kind, with how many pulls it took and whether it was the one people were after. */
export function prizes(c: CounterDef, all: PullRecord[]): { name: string; at: number; pulls: number; won?: boolean }[] {
  const out: ReturnType<typeof prizes> = [];
  let since = 0;
  for (const [, at, name, rarity] of all) {
    since++;
    if (rarity !== (c.rarity ?? 5)) continue;
    // After a lost chance the next one is always the featured one, whatever its name.
    const won = out.at(-1)?.won === false || (c.featured?.either?.includes(name) ? undefined : !c.featured?.standard?.includes(name));
    out.push({ name, at, pulls: since, ...(c.featured?.standard && won !== undefined && { won }) });
    since = 0;
  }
  return out;
}

/** Where a counter stands according to the pull history. */
export function countOf(c: CounterDef, all: PullRecord[]): { since: number; sure?: boolean } {
  const got = prizes(c, all);
  const last = got.at(-1);
  const since = Math.min(c.hard - 1, all.length - got.reduce((n, p) => n + p.pulls, 0));
  return { since, ...(last?.won !== undefined && { sure: !last.won }) };
}

/** HP and HP% are different stats, and only the value tells them apart. */
export const statKey = (name: string, value: string) => name + (value.endsWith("%") ? "%" : "");

/**
 * How close the extra stats of a piece come to the best a piece like it could have, 0 to 1. Counts only the wanted ones.
 * A piece starts with four different ones and gets five more rolls.
 */
export function pieceScore(p: Piece, wants: string[], best: Record<string, number>): number | null {
  const open = Math.min(4, wants.filter((w) => w !== statKey(...p.main)).length);
  if (!open) return null;
  const rolls = p.subs.reduce((n, [name, value]) => {
    const k = statKey(name, value);
    return n + (wants.includes(k) && best[k] ? parseFloat(value.replace(/,/g, "")) / best[k] : 0);
  }, 0);
  return Math.min(1, rolls / (open + 5));
}
