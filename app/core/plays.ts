import type { About, AccountData, Play } from "./types";

// Nobody publishes whether an account is online. But between two readings some numbers only move when somebody plays.
// So this is a guess, except where a game says itself when it was last played: playing without touching any of them leaves no trace, and it shows only after the next reading.

const HOUR = 3_600_000;
/** Longer apart than this, a change says too little about when. */
const WIDEST = 12 * HOUR;
/** Signs closer together than this belong to the same sitting. */
const SITTING = 30 * 60_000;
const KEEP = 40;

/** What is known about this computer: `from` is the last look at the same place, `since` when watching which window is in front began, `last` when the game last was. */
export interface Watch { from?: number; since?: number; last?: number }

/** Adds a sign, joined with the last one if it belongs to the same sitting. */
export function addPlay(list: Play[] = [], from: number, to: number, sign: string, watch?: Watch): Play[] {
  if (!(to >= from) || to - from > WIDEST) return list;
  const away = watch?.since !== undefined && watch.since <= from && (watch.last ?? 0) < from;
  const [last, ...rest] = list;
  // Two places that notice the same thing, or one thing after another.
  if (last && from <= last.to + SITTING && to >= last.from - SITTING) {
    // Looked at by several, the time gets narrower. One sitting that goes on gets longer.
    const both = from < last.to && to > last.from;
    const { away: _, known, ...was } = last;
    const signs = last.signs.includes(sign) ? last.signs : [...last.signs, sign].slice(-4);
    // Its times are known already, and this only says what else happened then.
    if (known && both) return [{ ...last, signs }, ...rest];
    return [{
      ...was, from: both ? Math.max(from, last.from) : Math.min(from, last.from), to: both ? Math.min(to, last.to) : Math.max(to, last.to),
      signs, ...(last.away && away && { away: true as const }),
    }, ...rest];
  }
  const next: Play = { id: to, from, to, signs: [sign], ...(away && { away: true as const }) };
  return [...list, next].sort((a, b) => b.to - a.to).slice(0, KEEP);
}

/** Adds a sitting the game itself gave the times of. Guesses about the same one give way to it. */
export function addKnown(list: Play[] = [], from: number, to: number, sign: string, watch?: Watch): Play[] {
  const same = (p: Play) => from <= p.to + SITTING && to >= p.from - SITTING;
  const had = list.filter(same);
  const away = watch?.since !== undefined && watch.since <= from && (watch.last ?? 0) < from;
  const next: Play = {
    id: had[0]?.id ?? to, from, to: Math.max(to, ...had.flatMap((p) => (p.known ? [p.to] : []))),
    signs: [...new Set([sign, ...had.flatMap((p) => p.signs)])].slice(0, 4), known: true, ...((away || had.some((p) => p.known && p.away)) && { away: true as const }),
  };
  return [...list.filter((p) => !same(p)), next].sort((a, b) => b.to - a.to).slice(0, KEEP);
}

const total = <T,>(list: T[] | undefined, n: (x: T) => number) => (list ?? []).reduce((sum, x) => sum + n(x), 0);

/** What moved in an account since the last look, in ways that take somebody playing. Things typed in by hand don't count. */
export function movesIn(old: About, fresh: About, some = false): string[] {
  const out: string[] = [];
  const read = <T extends { typed?: true }>(list: T[] | undefined) => (list ?? []).filter((x) => !x.typed);
  const people = read(old.owned);
  if (people.length && fresh.owned) {
    const before = new Map(people.map((o) => [o.id, o]));
    const known = fresh.owned.filter((o) => before.has(o.id));
    if (!some && fresh.owned.length > known.length) out.push("someone new joined");
    if (known.some((o) => o.level > before.get(o.id)!.level)) out.push("a character gained levels");
    else if (known.some((o) => { const was = before.get(o.id)!; return was.skills?.length === o.skills?.length && total(o.skills, (s) => s.level) > total(was.skills, (s) => s.level); })) out.push("a skill was raised");
  }
  const areas = new Map(read(old.areas).map((a) => [a.id, a.share]));
  if ((fresh.areas ?? []).some((a) => a.share > (areas.get(a.id) ?? Infinity))) out.push("something was explored");
  // The same round of the same challenge.
  if ((fresh.trials ?? []).some((t) => old.trials?.some((o) => o.name === t.name && Math.abs(o.ends - t.ends) < HOUR && t.done > o.done))) out.push("a challenge got further");
  if ((fresh.events ?? []).some((e) => old.events?.some((o) => o.name === e.name && Math.abs(o.ends - e.ends) < HOUR && ((e.done && !o.done) || (e.pays && o.pays && e.pays.amount < o.pays.amount))))) out.push("an event got further");
  for (const [sign, n] of Object.entries(fresh.marks ?? {})) if (n > (old.marks?.[sign] ?? Infinity)) out.push(sign);
  return out;
}

/** The newest sign, in words. */
export function lastPlay(d: AccountData | undefined, now: number): { play: Play; ago: number; now: boolean } | undefined {
  const play = d?.plays?.[0];
  if (!play) return undefined;
  const ago = Math.max(0, now - play.to);
  return { play, ago, now: ago < 20 * 60_000 && play.to - play.from < HOUR };
}
