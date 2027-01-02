import { pieceScore, statKey } from "./calc";
import { wantsOf } from "./gear";
import type { Panel } from "./panel";
import type { AccountData, CollectionDef, Owned, PanelDef, Piece } from "./types";

// What a piece is worth to this account. It is compared with pieces drawn from the game's own odds, so all of it is a rule of thumb.

/** The same numbers every time, so a verdict never changes while somebody looks at it. */
function dice(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), s | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function draw<T>(from: readonly T[], often: (x: T) => number, roll: () => number): T {
  let at = roll() * from.reduce((n, x) => n + often(x), 0);
  for (const x of from) if ((at -= often(x)) < 0) return x;
  return from.at(-1)!;
}

interface Rules { col: CollectionDef; def: PanelDef; places: number; more: number; again: boolean; max: number; step: number }
const rulesOf = (col: CollectionDef): Rules | null => (col.panel ? { col, def: col.panel, places: col.rolls?.open ?? 4, more: col.rolls?.more ?? 5, again: col.rolls?.again ?? false, max: col.pieceLevels?.max ?? 20, step: col.pieceLevels?.step ?? 4 } : null);

type Taken = Pick<Piece, "main" | "subs" | "level"> & { asleep: number };
const taken = (p: Piece | Panel, max: number): Taken => ({ main: p.main, level: p.level ?? max, subs: p.subs.map(([n, v]) => [n, v, 0]), asleep: "asleep" in p ? p.asleep : 0 });

/** Raises a piece to the end with the game's odds, and gives the score it gets. `mainKey` can't be an extra stat too, except where the game allows it. */
function raise(r: Rules, start: string[], gone: number, ups: number, wants: string[], mainKey: string, most: number, roll: () => number): number {
  const { def, places, more } = r;
  const has = [...start], pool = Object.keys(def.odds).filter((k) => !has.includes(k) && (r.again || k !== mainKey));
  let sum = gone;
  const size = (k: string) => draw(def.sizesOf?.[k] ?? def.sizes, (s) => s[1], roll)[0];
  const add = (k: string) => { if (wants.includes(k)) sum += size(k); };
  for (let i = 0; i < ups; i++) {
    if (has.length < places) {
      const k = draw(pool, (x) => def.odds[x]!, roll);
      pool.splice(pool.indexOf(k), 1);
      has.push(k);
      add(k);
    } else if (more) add(has[Math.floor(roll() * places)]!);
  }
  return Math.min(1, sum / most);
}

/** What a full score takes: every place and every later roll on something wanted. */
const mostOf = (r: Rules, wants: string[], mainKey: string) => Math.min(r.places, wants.filter((w) => r.again || w !== mainKey).length) + r.more;
const TRIES = 1500;

/** Scores of finished pieces with this main stat, straight from the game's odds, lowest first. */
function others(r: Rules, wants: string[], mainKey: string): number[] {
  const roll = dice(7), most = mostOf(r, wants, mainKey);
  return Array.from({ length: TRIES }, () => raise(r, [], 0, r.more ? r.places + (roll() < (r.def.early ?? 0) ? r.more : r.more - 1) : r.places, wants, mainKey, most, roll)).sort((a, b) => a - b);
}

interface Reach { now: number; likely: number; /** How it can turn out, each as likely as the next. */ ends: number[] }

/** Now, and what it probably reaches at its highest level. */
export function reach(p: Piece | Panel, wants: string[], col: CollectionDef): Reach | null {
  const r = rulesOf(col);
  if (!r) return null;
  const t = taken(p, r.max), mainKey = statKey(...t.main);
  if (!wants.some((w) => r.again || w !== mainKey)) return null;
  const awake = t.subs.slice(0, t.subs.length - t.asleep);
  const now = pieceScore({ ...t, slot: "", name: "", set: "", rarity: 5, subs: awake }, wants, col.stats, col.rolls);
  const all = pieceScore({ ...t, slot: "", name: "", set: "", rarity: 5 }, wants, col.stats, col.rolls);
  if (now === null || all === null) return null;
  // A stat that is shown but asleep wakes up with the next upgrade and takes it.
  const ups = Math.max(0, Math.ceil((topOf(r, p) - t.level) / r.step) - t.asleep), roll = dice(11);
  if (!ups || (!r.more && t.subs.length >= r.places)) return { now, likely: all, ends: [all] };
  const most = mostOf(r, wants, mainKey), has = t.subs.map(([n, v]) => statKey(n, v));
  const ends = Array.from({ length: 400 }, () => raise(r, has, all * most, ups, wants, mainKey, most, roll));
  return { now, likely: ends.reduce((a, b) => a + b) / ends.length, ends };
}

/** The highest level this piece can have. One of a lower rarity shows by its main stat, which is too small for its level, and ends one upgrade earlier. */
function topOf(r: Rules, p: Piece | Panel): number {
  const main: [string, string] = p.main, full = mainOf(r, statKey(...main)), value = parseFloat(main[1].replace(/,/g, ""));
  if (r.def.second || p.level === null || !full || !value) return r.max;
  return value < full * (r.def.from + ((1 - r.def.from) * p.level) / r.max) * 0.92 ? Math.max(p.level, r.max - r.step) : r.max;
}
const mainOf = (r: Rules, key: string) => r.def.mains[key] ?? Object.entries(r.def.mains).find(([k]) => k.startsWith("* ") && key.endsWith(k.slice(2)))?.[1];

export interface For {
  /** Whose piece it could be. Missing where nobody's gear is known, or it suits none of them. */
  who?: Owned;
  wants: string[];
  now: number;
  likely: number;
  /** The share of finished pieces with this main stat that it will probably beat. */
  beats: number;
  /** What they wear there now, and what that probably reaches. */
  worn?: { piece: Piece; likely: number };
  /** The new one belongs to another set, and taking it would break one. */
  breaks?: boolean;
}
export interface Worth { /** Who wears exactly this one. */ mine?: string; best: For; /** Others it would help too. */ also: For[]; /** Upgrades it still has. */ ups: number; tone: "good" | "fair" | "poor" }

const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();
const kindOf = (p: Pick<Piece, "main">) => statKey(...p.main);
/** From here on somebody would feel the difference. */
const FELT = 0.04;

/** Nothing if none of the wanted stats fit on such a piece. */
export function worthOf(p: Panel, col: CollectionDef, d: Pick<AccountData, "wants" | "about">): Worth | null {
  const r = rulesOf(col);
  if (!r) return null;
  const main = statKey(...p.main), beaten = new Map<string, number[]>(), reached = new Map<string, Reach | null>();
  const rate = (wants: string[]): Omit<For, "who"> | null => {
    const key = wants.join();
    if (!reached.has(key)) reached.set(key, reach(p, wants, col));
    const at = reached.get(key);
    if (!at) return null;
    if (!beaten.has(key)) beaten.set(key, others(r, wants, main));
    // Counted over every way it can turn out, because a lucky few would lift an average above most pieces.
    const rest = beaten.get(key)!, below = (x: number) => { let lo = 0, hi = rest.length; while (lo < hi) { const m = (lo + hi) >> 1; if (rest[m]! < x) lo = m + 1; else hi = m; } return lo; };
    return { wants, now: at.now, likely: at.likely, beats: at.ends.reduce((n, x) => n + below(x), 0) / at.ends.length / TRIES };
  };
  const people = (d.about.owned ?? []).filter((o) => o.pieces?.length || d.wants[o.id]);
  const mine = people.find((o) => o.pieces?.some((w) => kindOf(w) === kindOf(p) && w.subs.length === p.subs.length && w.subs.every(([n, v]) => p.subs.some(([m, u]) => same(n, m) && Math.abs(parseFloat(v.replace(/,/g, "")) - parseFloat(u.replace(/,/g, ""))) < 0.06))));
  const rated = people.flatMap((who): For[] => {
    // Where the place couldn't be read, the main stat may still say it.
    const like = p.place ? [] : (who.pieces ?? []).filter((w) => kindOf(w) === kindOf(p));
    const place = p.place ?? (new Set(like.map((w) => w.slot)).size === 1 ? like[0]!.slot : undefined);
    const there = (who.pieces ?? []).filter((w) => place && same(w.slot, place));
    // Somebody who wears another main stat there wants that one.
    const alike = there.filter((w) => kindOf(w) === kindOf(p));
    if (!place || (there.length && !alike.length)) return [];
    const mark = rate(wantsOf(col, d, who.id).stats);
    if (!mark) return [];
    const worn = alike.map((piece) => ({ piece, likely: reach(piece, mark.wants, col)?.likely ?? 0 })).sort((a, b) => a.likely - b.likely)[0];
    const count = (set: string) => who.pieces!.filter((w) => same(w.set, set)).length;
    const breaks = Boolean(worn && p.set && !same(worn.piece.set, p.set) && (r.more ? count(worn.piece.set) % 2 === 0 : count(worn.piece.set) > 1));
    return [{ who, ...mark, ...(worn && { worn }), ...(breaks && { breaks }) }];
  });
  const gain = (f: For) => (f.worn ? f.likely - f.worn.likely : f.likely - 0.3) - (f.breaks ? 0.25 : 0);
  const helped = rated.filter((f) => f.who!.id !== mine?.id && gain(f) >= FELT).sort((a, b) => gain(b) * b.beats - gain(a) * a.beats);
  // For nobody in particular: the kind of character that wears this main stat, or any kind where the main stat is the same for all.
  const lead = col.leads?.find((l) => main.includes(l.has)), fixed = !main.endsWith("%") && `${main}%` in col.stats;
  const kinds = (fixed ? [col.firstStats, ...(col.leads ?? []).map((l) => l.wants)] : [lead?.wants ?? col.firstStats, col.firstStats]).flatMap((w) => rate(w) ?? []);
  const own = mine && rated.find((f) => f.who!.id === mine.id);
  const best = own ?? helped[0] ?? kinds.sort((a, b) => b.beats - a.beats)[0];
  if (!best) return null;
  const ups = p.level === null || (!r.more && p.subs.length >= r.places) ? 0 : Math.max(0, Math.ceil((topOf(r, p) - p.level) / r.step));
  return { ...(mine && { mine: mine.name }), best, also: helped.filter((f) => f !== best).slice(0, 2), ups, tone: best.beats >= 0.85 || (!own && helped.length && best.beats >= 0.5) ? "good" : best.beats >= 0.7 || helped.length ? "fair" : "poor" };
}
