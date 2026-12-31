import type { BannerDef, Piece, ChecklistDef, CounterDef, ResetDef, StaminaDef, StaminaEntry, PullRecord } from "./types";

const HOUR = 3_600_000;
const DAY = 24 * HOUR;

/** The same staminas with this account's own maximums. */
export const withCaps = (defs: StaminaDef[], caps: Record<string, number> = {}): StaminaDef[] => defs.map((d) => (d.grows && caps[d.id] ? { ...d, cap: caps[d.id]! } : d));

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

/** A round that has begun, but can't be played yet. */
export const notOpen = (r: ResetDef, utcOffset: number, now: number) => r.opens !== undefined && now < around(r, utcOffset, now)[0] + r.opens * DAY;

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
  const rises = c.softFrom === undefined ? [] : [{ from: c.softFrom, step: c.softStep ?? 0 }, ...(c.softThen ?? [])];
  const extra = rises.reduce((sum, r, i) => sum + Math.max(0, Math.min(pull + 1, rises[i + 1]?.from ?? Infinity) - r.from) * r.step, 0);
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

/** The same, where losing gives nothing but the featured one is certain by a number of pulls on this banner. `done` is how many were made. */
export function chanceByRun(c: CounterDef, since: number, done: number, pulls: number): number {
  const { share, within } = c.featured!;
  // Chance of still being without the featured one, by pulls since the last hit of any kind.
  let still = new Map([[since, 1]]);
  for (let i = 1; i <= pulls; i++) {
    if (done + i >= within!) return 1;
    const after = new Map<number, number>();
    const add = (n: number, p: number) => p > 0 && after.set(n, (after.get(n) ?? 0) + p);
    for (const [n, p] of still) {
      const hit = p * chanceOnPull(c, n + 1);
      add(0, hit * (1 - share));
      add(n + 1, p - hit);
    }
    still = after;
  }
  return 1 - [...still.values()].reduce((a, b) => a + b, 0);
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

/** One that was heard while it was made. The game's own history gives it its real number later. */
export const isHeard = (r: PullRecord) => r[0].startsWith("heard-");
/** By time first, because numbers from two sources can't be compared. Pulls of one moment go by number: too long for ordinary numbers, but a longer one is always later. What was only heard is newer than any of them. */
const later = (a: PullRecord, b: PullRecord) => (isHeard(a) || isHeard(b) ? Number(isHeard(a)) - Number(isHeard(b)) : 0) || a[1] - b[1] || a[0].length - b[0].length || (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0);

/** The same pulls under numbers from another source: whatever stands in both is left out of the old ones, each as often as it was read. */
function otherNumbers(old: PullRecord[], more: PullRecord[]): PullRecord[] {
  const known = new Set(old.map((r) => r[0])), newest = Math.max(0, ...old.filter((r) => !isHeard(r)).map((r) => r[1]));
  // One number in common, or nothing from the same days, and it is simply the next piece of the same list.
  if (more.some((r) => known.has(r[0])) || !more.some((r) => r[1] <= newest)) return old;
  const key = (r: PullRecord) => `${r[1]} ${r[2]}`, again = new Map<string, number>();
  for (const r of more) again.set(key(r), (again.get(key(r)) ?? 0) + 1);
  const left = old.filter((r) => {
    const n = isHeard(r) ? 0 : again.get(key(r)) ?? 0;
    if (n) again.set(key(r), n - 1);
    return !n;
  });
  // Where only the newest moment is shared, it may also be the rest of the same ten. Read again, all of it would be there.
  return more.some((r) => r[1] < newest) || !left.some((r) => !isHeard(r) && r[1] === newest) ? left : old;
}

/** Adds new pulls to the old ones without counting any twice, oldest first. */
export function mergePulls(before: PullRecord[], more: PullRecord[]): PullRecord[] {
  const old = otherNumbers(before, more);
  return [...new Map([...old, ...more].map((r) => [r[0], r])).values()].sort(later);
}

/** Takes out what was only heard and has arrived in the game's own history since. */
export function dropHeard(all: PullRecord[], now: number): PullRecord[] {
  const real = all.filter((r) => !isHeard(r));
  const newest = real.at(-1)?.[1] ?? 0;
  const free = [...real];
  return [...real, ...all.filter((r) => {
    if (!isHeard(r)) return false;
    const same = free.findIndex((x) => x[2] === r[2] && Math.abs(x[1] - r[1]) < 10 * 60_000);
    if (same >= 0) { free.splice(same, 1); return false; }
    // The history is up to an hour behind. What is older than its newest pull must be in it, under whatever name.
    return r[1] > newest - 10 * 60_000 && !(newest >= r[1] - 10 * 60_000 && now - r[1] > 2 * HOUR);
  })];
}

type Prize = { name: string; at: number; pulls: number; won?: boolean; /** It counts toward nothing: it came from a free pull, or it isn't the one this count is about. */ aside?: "free" | "other" };
function follow(c: CounterDef, all: PullRecord[]): { got: Prize[]; since: number } {
  const got: Prize[] = [];
  /** Where a count starts again with each banner, every banner has one of its own. */
  const counts = new Map<string, number>();
  const run = (r?: PullRecord) => (c.fresh ? (r?.[4] ?? "") : "");
  for (const r of all) {
    const [, at, name, rarity, , sign] = r;
    const counted = rarity === (c.rarity ?? 5) && !c.ignores?.includes(name);
    if (sign === "free") {
      if (counted) got.push({ name, at, pulls: 0, aside: "free" });
      continue;
    }
    const pulls = (counts.get(run(r)) ?? 0) + 1;
    const other = counted && c.onlyFeatured && sign === "lost";
    counts.set(run(r), counted && !other ? 0 : pulls);
    if (!counted) continue;
    if (other) {
      got.push({ name, at, pulls, aside: "other" });
      continue;
    }
    // After a lost chance the next one is always the featured one, whatever its name.
    const sure = got.findLast((p) => !p.aside)?.won === false && !c.featured?.within;
    const byName = c.featured?.standard && (sure || (c.featured.either?.includes(name) ? undefined : !c.featured.standard.includes(name)));
    const won = sign === "won" ? true : sign === "lost" ? false : byName;
    got.push({ name, at, pulls, ...(won !== undefined && { won }) });
  }
  return { got, since: counts.get(run(all.at(-1))) ?? 0 };
}

/** Every prize of the counted kind, with how many pulls it took and whether it was the one people were after. */
export const prizes = (c: CounterDef, all: PullRecord[]) => follow(c, all).got;

/** Where a counter stands according to the pull history. */
export function countOf(c: CounterDef, all: PullRecord[]): { since: number; sure?: boolean } {
  const { got, since } = follow(c, all);
  const last = got.findLast((p) => !p.aside);
  return { since: Math.min(c.hard - 1, since), ...(last?.won !== undefined && !c.featured?.within && { sure: !last.won }) };
}

/** How many pulls the history has on the newest banner of its kind, and whether the featured one came already. */
export function runOf(b: BannerDef, all: PullRecord[]): { since: number; sure: boolean } {
  const run = all.at(-1)?.[4];
  const here = all.filter((r) => r[4] === run);
  return { since: here.filter((r) => r[5] !== "free").length, sure: b.counters.some((c) => prizes(c, here).some((p) => p.won && !p.aside)) };
}

/** The key under which the pulls on one banner are kept. */
export const runKey = (b: { id: string }) => `${b.id}/run`;

/** HP and HP% are different stats, and only the value tells them apart. */
export const statKey = (name: string, value: string) => name + (value.endsWith("%") ? "%" : "");

/**
 * How close the extra stats of a piece come to the best a piece like it could have, 0 to 1. Counts only the wanted ones.
 * `rolls` says how many different ones a full piece has, how many more rolls land on them, and whether the main stat can be among them.
 */
export function pieceScore(p: Piece, wants: string[], best: Record<string, number>, rolls: { open: number; more: number; again?: boolean } = { open: 4, more: 5 }): number | null {
  const open = Math.min(rolls.open, wants.filter((w) => rolls.again || w !== statKey(...p.main)).length);
  if (!open) return null;
  const got = p.subs.reduce((n, [name, value]) => {
    const k = statKey(name, value);
    return n + (wants.includes(k) && best[k] ? parseFloat(value.replace(/,/g, "")) / best[k] : 0);
  }, 0);
  return Math.min(1, got / (open + rolls.more));
}
