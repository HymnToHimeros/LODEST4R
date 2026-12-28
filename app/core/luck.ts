import { chanceOnPull, prizes } from "./calc";
import type { CounterDef, PullRecord } from "./types";

// What a pull history says about luck, and how many pulls a wish list takes.
// Everything here is worked out from the chances in the game piece.

/** Chance that the next prize comes on exactly this pull, by pulls from now. Place 0 is always 0. */
function nextPrize(c: CounterDef, since: number): number[] {
  const out = [0];
  let miss = 1;
  for (let n = since + 1; miss > 0 && n <= Math.max(c.hard, since + 1); n++) {
    const hit = miss * chanceOnPull(c, n);
    out.push(hit);
    miss -= hit;
  }
  return out;
}

/** Both one after the other. */
function then(a: number[], b: number[]): number[] {
  const out = new Array<number>(a.length + b.length - 1).fill(0);
  a.forEach((x, i) => { if (x) b.forEach((y, j) => { out[i + j]! += x * y; }); });
  return out;
}

/** The same where a lost chance makes nothing certain, but so many pulls on one banner do. */
function nextWithin(c: CounterDef, since: number, run: number): number[] {
  const { share, within = 0 } = c.featured!;
  const out = [0];
  /** How likely every count is, as long as the featured one hasn't come. */
  let at = new Map([[since, 1]]);
  for (let n = run + 1; at.size; n++) {
    const next = new Map<number, number>();
    let got = 0;
    for (const [s, x] of at) {
      const hit = x * chanceOnPull(c, s + 1);
      got += n >= within ? x : hit * share;
      if (n >= within) continue;
      next.set(0, (next.get(0) ?? 0) + hit * (1 - share));
      if (x > hit) next.set(s + 1, (next.get(s + 1) ?? 0) + x - hit);
    }
    out.push(got);
    at = next;
  }
  return out;
}

/** Chance that the featured one comes on exactly this pull. */
function nextFeatured(c: CounterDef, since: number, sure: boolean, run = 0): number[] {
  if (c.featured?.within) return nextWithin(c, since, run);
  const first = nextPrize(c, since);
  if (!c.featured || sure) return first;
  const { share } = c.featured;
  return then(first, nextPrize(c, 0)).map((lost, n) => (first[n] ?? 0) * share + lost * (1 - share));
}

export interface Wish { counter: CounterDef; since: number; sure: boolean; copies: number; /** Pulls made on this banner already, where that makes the prize certain. */ run?: number }

/** Chance of having the whole wish list, by pulls made. One place for each pull, starting with none. */
export function chanceCurve(list: Wish[]): number[] {
  let when = [1];
  for (const { counter, since, sure, copies, run } of list) {
    if (copies < 1) continue;
    when = then(when, nextFeatured(counter, since, sure, run));
    const again = copies > 1 ? nextFeatured(counter, 0, false) : [];
    for (let i = 1; i < copies; i++) when = then(when, again);
  }
  let sum = 0;
  // Adding up many small shares ends a hair below 1, and certain has to say certain.
  return when.map((x) => ((sum += x) > 1 - 1e-9 ? 1 : sum));
}

/** The fewest pulls that reach a chance. */
export const pullsFor = (curve: number[], chance: number) => {
  const at = curve.findIndex((x) => x >= chance - 1e-9);
  return at < 0 ? curve.length - 1 : at;
};

export interface Luck {
  /** Prizes with a known number of pulls. */
  prizes: number;
  average: number;
  /** What the average would be for everyone together. */
  usual: number;
  /** Share of players who needed more pulls for as many prizes, 0 to 1. */
  better: number;
  best: number;
  worst: number;
  /** Prizes that could have been lost, and how many weren't. */
  tossed: number;
  won: number;
}

export function luckOf(c: CounterDef, all: PullRecord[]): Luck | null {
  // What came from free pulls says nothing about how many it takes.
  const got = prizes(c, all).filter((p) => !p.aside);
  // The count of the very first one may have begun before the history does.
  const known = got.filter((p, i) => (i > 0 || p.pulls >= c.hard) && p.pulls <= c.hard);
  if (!known.length) return null;
  const one = nextPrize(c, 0);
  const usual = one.reduce((n, x, i) => n + x * i, 0);
  const pulls = known.reduce((n, p) => n + p.pulls, 0);
  // Sixty prizes say as much as six hundred, and the sums stay quick.
  let sum = [1];
  const many = Math.min(60, known.length);
  for (let i = 0; i < many; i++) sum = then(sum, one);
  const mine = Math.round((pulls / known.length) * many);
  const better = sum.reduce((n, x, i) => n + (i > mine ? x : i === mine ? x / 2 : 0), 0);
  // A guaranteed one was never a toss, and neither was one nobody can tell.
  const tosses = got.filter((p, i) => p.won !== undefined && (c.featured?.within !== undefined || got[i - 1]?.won !== false));
  return {
    prizes: known.length, average: pulls / known.length, usual, better,
    best: Math.min(...known.map((p) => p.pulls)), worst: Math.max(...known.map((p) => p.pulls)),
    tossed: tosses.length, won: tosses.filter((p) => p.won).length,
  };
}

/** Pulls in each of the last months, oldest first, on this computer's calendar. */
export function byMonth(all: PullRecord[], now: number, months = 12): { at: number; pulls: number }[] {
  const t = new Date(now);
  const out = Array.from({ length: months }, (_, i) => ({ at: new Date(t.getFullYear(), t.getMonth() - months + 1 + i, 1).getTime(), pulls: 0 }));
  for (const [, at] of all) {
    const month = out.findLast((m) => m.at <= at);
    if (month) month.pulls++;
  }
  return out;
}
