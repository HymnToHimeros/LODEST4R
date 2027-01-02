import { emptyData } from "../state";
import type { AppState, Clash } from "../types";
import type { Pieces } from "./locks";
import { join, readOf, same, split, type Shelf, type Values } from "./pieces";

// Two devices changed something, and both changes shall stay. What both agreed on last is known, so it is clear for every piece who changed it.
// Only where both changed the same piece has one of them to give way. What somebody typed is never lost then: it waits as the other answer.

/** What a device and the account agreed on last, for one paper. */
export interface Note {
  version: number;
  pieces: Pieces;
  /** Where this device holds something else than the paper without anybody having changed it, such as a part that only a newer LODEST4R knows. */
  odd?: Values;
}

const num = (v: any): number => (typeof v === "number" ? v : 0);
interface How {
  /** Somebody typed this themselves. Missing means that nobody types it. */
  typed?: (v: any, key: string) => boolean;
  /** When it was true, where the piece itself says so. */
  at?: (v: any) => number | undefined;
  /** What was read goes beside what was typed, as on one device alone. */
  beside?: (typed: any, read: any) => unknown;
  /** Both together, where that makes sense. */
  both?: (a: any, b: any) => unknown;
}
const always = () => true, own: How = { typed: always };
const further = (a: any, b: any) => (num(a.done) === num(b.done) ? (num(a.at) >= num(b.at) ? a : b) : num(a.done) > num(b.done) ? a : b);
const NO_PLAN = emptyData().plan;
const HOW: Record<string, How> = {
  // Every first account is called Main until somebody gives it a name.
  "self/account": { typed: (v, k) => (k.endsWith("/name") ? v !== "Main" : k.endsWith("/uid")) },
  "now/stamina": { typed: (v) => v.now?.source === "typed", at: (v) => v.now?.at, beside: (t, r) => (r.now ? { ...t, found: r.now } : t) },
  "now/wallet": { typed: (v) => !v.read, at: (v) => v.at, beside: (t, r) => (r.n === t.n ? t : { ...t, found: r.n }) },
  "now/count": { typed: (v) => !v.read, beside: (t, r) => (r.n === undefined || r.n === t.n ? t : { ...t, found: { since: r.n, ...(r.sure !== undefined && { sure: r.sure }) } }) },
  "now/cap": { typed: (v) => !v.read },
  // Done twice in one round is further than done once.
  "now/check": { at: (v) => v.at, both: (a, b) => (Math.abs(num(a.at) - num(b.at)) < 20 * 3_600_000 && a.n && b.n ? { ...(num(a.at) > num(b.at) ? a : b), n: Math.max(a.n, b.n) } : undefined) },
  "now/rounds": { both: further },
  "now/wasted": { both: (a, b) => Math.max(num(a), num(b)) },
  "now/heard": { at: (v) => v.at }, "now/seen": { at: (v) => v.at }, "now/redeemed": { at: (v) => v.at },
  "now/own": own, "now/lists": own, "now/typedPieces": own, "now/goals": own, "now/wants": own, "now/wish": own, "now/aim": own, "now/help": own,
  // Everybody has a plan, and most never touched it.
  "now/plan": { typed: (v) => !same(v, NO_PLAN) },
  "now/log": { typed: (_, k) => !k.endsWith("/read") },
  "about/owned": { typed: (v) => v.typed === true }, "about/areas": { typed: (v) => v.typed === true }, "about/needs": { typed: (v) => v.typed === true },
  "about/read": { both: (a, b) => Math.max(num(a), num(b)) }, "about/rest": { at: (v) => v.at },
  "map/own": own, "self/route": { at: (v) => v.since }, "self/safe": { at: (v) => v.at }, "journal/journal": own,
};

const howOf = (of: string, key: string): How => HOW[`${readOf(of)[0]}/${key.split("/")[0]!}`] ?? {};
/** Whether somebody typed this piece themselves. */
export const isTyped = (of: string, key: string, v: unknown) => v != null && !key.endsWith("*") && howOf(of, key).typed?.(v, key) === true;

/** Puts one piece in the place of two. `lost` is what somebody typed and doesn't count. */
function choose(how: How, key: string, mine: any, mineAt: number, theirs: any, theirsAt: number): { is: unknown; at: number; lost?: { is: unknown; at: number } } {
  const [a, b] = [{ is: mine, at: how.at?.(mine) ?? mineAt, typed: how.typed?.(mine, key) ?? false }, { is: theirs, at: how.at?.(theirs) ?? theirsAt, typed: how.typed?.(theirs, key) ?? false }];
  const [first, second] = a.at > b.at ? [a, b] : [b, a];
  if (a.typed !== b.typed) {
    const [t, r] = a.typed ? [a, b] : [b, a];
    return { is: how.beside?.(t.is, r.is) ?? t.is, at: first.at };
  }
  const together = how.both?.(mine, theirs);
  return { is: together ?? first.is, at: first.at, ...(together === undefined && second.typed && { lost: { is: second.is, at: second.at } }) };
}

export interface Merged {
  /** What the paper says from now on. */
  pieces: Pieces;
  /** Something in it is news for the account. */
  news: boolean;
  clashes: Clash[];
}

/**
 * Brings one paper together. `note` is what both agreed on last. Without it nobody knows what was thrown away, so everything from both sides stays.
 * `when` says when a piece was changed on this device.
 */
export function merge(of: string, note: Note | undefined, theirs: Pieces, mine: Values, when: (key: string) => number, now: number): Merged {
  const pieces: Pieces = {}, clashes: Clash[] = [];
  let news = false;
  const keep = (key: string, p?: [number, unknown]) => { if (p) pieces[key] = p; };
  for (const key of new Set([...Object.keys(theirs), ...Object.keys(mine), ...Object.keys(note?.pieces ?? {})])) {
    const t = theirs[key], m = mine[key], was = note?.pieces[key]?.[1];
    const untouched = same(m, note?.odd && Object.hasOwn(note.odd, key) ? note.odd[key] : was);
    if (untouched || same(m, t?.[1])) { keep(key, t); continue; }
    // A game taken off one device while its accounts stay is only put away there.
    if (m == null && key.startsWith("packs/") && Object.entries(mine).some(([k, v]) => k.endsWith("/packId") && v === key.slice(6))) { keep(key, t); continue; }
    if (same(t?.[1], was)) { keep(key, m == null ? undefined : [when(key), m]); news = true; continue; }
    // Both changed it. Something new counts for more than throwing it away, and the account knows it already.
    if (m == null) { keep(key, t); continue; }
    news = true;
    if (t == null || t[1] == null) { keep(key, [when(key), m]); continue; }
    if (key.endsWith("*")) { keep(key, [now, [...new Set([...(t[1] as string[]), ...(m as string[])])]]); continue; }
    const { is, at, lost } = choose(howOf(of, key), key, m, when(key), t[1], t[0]);
    keep(key, [at, is]);
    // With its time in the name, so that a second disagreement about the same thing doesn't take the place of the first.
    if (lost) clashes.push({ id: `${of}/${key}/${lost.at}`, of, key, at: now, other: lost.is, when: lost.at });
  }
  return { pieces, news, clashes };
}

export const valuesOf = (p: Pieces): Values => Object.fromEntries(Object.entries(p).map(([k, [, v]]) => [k, v]));
/** Where the device holds something else than it was just given. */
export const oddOf = (p: Pieces, mine: Values): Values | undefined => {
  const odd = [...new Set([...Object.keys(p), ...Object.keys(mine)])].filter((k) => !same(p[k]?.[1], mine[k])).map((k) => [k, mine[k] ?? null]);
  return odd.length ? Object.fromEntries(odd) : undefined;
};

/** The person decides. What counts now stays, or the other answer takes its place. */
export function settle(s: AppState, clash: string, take: "this" | "other", shelf: Shelf): AppState {
  const c = s.clashes?.find((x) => x.id === clash);
  if (!c) return s;
  const rest = { ...s, clashes: s.clashes!.filter((x) => x !== c) };
  const all = take === "other" ? split(rest, shelf)[c.of] : undefined;
  return all ? join(rest, { [c.of]: { ...all, [c.key]: c.other } }, shelf) : rest;
}
