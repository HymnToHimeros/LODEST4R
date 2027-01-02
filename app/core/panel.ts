import type { CollectionDef, PanelDef } from "./types";

// Finds a piece of gear among the words on the screen. It only ever gets words with their places, never a picture.

export interface Word { t: string; x: number; y: number; w: number; h: number; /** Which line of text it stands in. */ n: number }
interface Box { x: number; y: number; w: number; h: number }
interface Bit extends Box { text: string }

/** A piece as it stands on the screen. */
export interface Panel {
  name: string;
  /** Where the piece goes, if the screen said so. */
  place?: string;
  set?: string;
  /** Null if it couldn't be read. */
  level: number | null;
  main: [name: string, value: string];
  subs: [name: string, value: string][];
  /** Shown already, but it only counts from the next upgrade on. */
  asleep: number;
  /** An extra stat whose name was read, but not its value. */
  unread?: string;
  box: Box;
}

/** A number in brackets at the end of a name. The brackets are often taken for ones or a t: "Ballad [11", "Ballad 121". */
const inBrackets = (n: string) => { const is = n === "1" ? "[1Iil]" : n; return new RegExp(`[[({|]\\s*${is}\\s*[\\])}|]\\s*$|[a-z]\\s+[[({|1Ilt]\\s*${is}\\s*[\\])}|1Il]\\s*$`); };
const LAST = /\s*[[({|]\s*\w\s*[\])}|1Il]\s*$|(?<=[a-z])\s+[1Ilt]\s*[\diIl]\s*[\])}|1Il]\s*$/;

const mid = (b: Box) => b.y + b.h / 2;
const right = (b: Box) => b.x + b.w;

/** Words of one line that stand close together. A name and its value far to the right are two things. */
export function bitsOf(words: Word[]): Bit[] {
  const out: (Bit & { n: number })[] = [];
  for (const w of words) {
    const last = out.at(-1), tall = Math.max(last?.h ?? 0, w.h);
    if (last && last.n === w.n && w.x - right(last) < tall * 0.95 && w.x >= last.x) {
      const y = Math.min(last.y, w.y);
      Object.assign(last, { text: `${last.text} ${w.t}`, w: right(w) - last.x, h: Math.max(last.y + last.h, w.y + w.h) - y, y });
    } else out.push({ text: w.t, x: w.x, y: w.y, w: w.w, h: w.h, n: w.n });
  }
  return out;
}

/** Only letters, and those a text reader mixes up made the same. */
const plain = (s: string) => s.toLowerCase().replace(/[1i|!]/g, "l").replace(/0/g, "o").replace(/[^a-z]/g, "");

/** How many letters are wrong. */
function off(a: string, b: string): number {
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) next[j] = Math.min(next[j - 1]! + 1, row[j]! + 1, row[j - 1]! + (a[i - 1] === b[j - 1] ? 0 : 1));
    row = next;
  }
  return row[b.length]!;
}
/** Short names must be right to the letter, longer ones may have a slip in them. */
const alike = (a: string, b: string) => a === b || (Math.min(a.length, b.length) > 5 && off(a, b) <= Math.floor(Math.min(a.length, b.length) / 6));

/** The number in a piece of text, with the usual slips put right. */
function numberOf(text: string): { value: number; percent: boolean; point: boolean } | null {
  let s = text.replace(/\s+/g, "").replace(/[oOQ](?=[\d.,%]|$)/g, "0").replace(/[Il|!]/g, "1").replace(/…/g, ".").replace(/[.,]{2,}/g, ".").replace(/^[^\d]+/, "");
  const percent = /%/.test(s);
  s = s.replace(/%.*$/, "").replace(/[.,](?=\d{3}(\D|$))/g, "").replace(",", ".");
  const m = /^\d+(\.\d+)?/.exec(s);
  return m ? { value: Number(m[0]), percent, point: Boolean(m[1]) } : null;
}

/** A percent sign is often taken for a zero, a stroke and another zero: "9.40/0". */
const signs = (text: string) => text.replace(/(\d)\s*[0oO]\/[0oO6]$/, "$1%");
const isValue = (b: Bit) => /^[+\s]*[\dOoIl|][\d\sOoIl|.,…]*%?$/.test(b.text) && /\d/.test(b.text);

interface Row extends Box { base: string; value: string; asleep: boolean; used: Bit[]; blur: string }

/** Everything on the screen that is the name of a stat with its value. */
function rowsOf(bits: Bit[], names: { name: string; plain: string; any?: boolean }[]): Row[] {
  const known = (text: string): string | undefined => {
    // The sign before a name is often taken for a letter or two.
    const bare = text.replace(/^\W*\S{1,2}\s+(?=\S{2})/, "");
    return named(text) ?? (bare !== text ? named(bare) : undefined);
  };
  const named = (text: string) => {
    const p = plain(text);
    if (p.length < 2) return undefined;
    return (names.find((n) => !n.any && n.plain === p) ?? names.find((n) => !n.any && alike(n.plain, p)) ?? names.find((n) => n.any && p.length > n.plain.length + 1 && p.endsWith(n.plain)))?.name;
  };
  /** Where the letters end and the number begins. */
  const cut = (text: string) => { const at = text.search(/\+\s*\S|\d/); return at < 0 ? [text, ""] as const : [text.slice(0, at), text.slice(at)] as const; };
  const values = bits.filter(isValue);
  const under = (b: Bit) => bits.filter((o) => o !== b && o.y > b.y + b.h * 0.5 && o.y - (b.y + b.h) < b.h * 1.3 && Math.abs(o.x - b.x) < b.h * 1.5).sort((a, c) => a.y - c.y)[0];
  const out: Row[] = [];
  const parts = new Set<Bit>();
  for (const b of bits) {
    if (parts.has(b)) continue;
    const [word, rest] = cut(b.text);
    let base = known(word);
    const used = [b];
    const below = under(b);
    // A long name may go on in the next line. Read on its own, its beginning is nothing or something else.
    if (below && plain(word).length > 2 && !/\d/.test(below.text) && Math.abs(below.h - b.h) < b.h * 0.6) {
      const whole = known(`${word} ${below.text}`);
      if (whole && (!base || plain(whole).length > plain(base).length + 2)) { base = whole; used.push(below); parts.add(below); }
    }
    if (!base) continue;
    const asleep = /activ/i.test(b.text) || bits.some((o) => o !== b && /activ/i.test(o.text) && Math.abs(mid(o) - mid(b)) < b.h * 0.6);
    // The value stands at the end of the row, before the next name begins.
    const row = bits.filter((o) => o !== b && o.x > b.x + b.w * 0.6 && Math.abs(mid(o) - mid(b)) < Math.max(o.h, b.h) * 0.7).sort((a, c) => a.x - c.x);
    const stop = row.find((o) => known(cut(o.text)[0]))?.x ?? Infinity;
    const far = row.filter((o) => values.includes(o) && o.x < stop && o.x - right(b) < b.h * 42).at(-1);
    const own = rest.replace(/\(.*$/, "").trim();
    // "+2" behind a name says how often it was raised. It is not its value.
    const count = /^\+?\s*[1-9]$/.test(own), last = own.replace(/^\+\s*\d\s+(?=\d)/, "");
    let value = far && (!own || count) ? far.text : count && own.startsWith("+") ? "" : last;
    if (value === far?.text) used.push(far!);
    if (!value) {
      const low = values.filter((o) => o.y > b.y + b.h * 0.5 && o.y - (b.y + b.h) < b.h * 1.6 && Math.abs(o.x - b.x) < b.h * 2).sort((a, c) => a.y - c.y)[0];
      if (low && !far) { value = low.text; used.push(low); }
    }
    const blur = value ? "" : bits.find((o) => o !== b && !used.includes(o) && o.y > b.y + b.h && o.y - (b.y + b.h) < b.h * 1.6 && Math.abs(o.x - b.x) < b.h && o.h > b.h * 1.3 && o.text.length < 9)?.text ?? "";
    const x = Math.min(...used.map((u) => u.x)), y = Math.min(...used.map((u) => u.y));
    out.push({ base, value, asleep, used, blur, x: b.x, y, w: Math.max(...used.map(right)) - x, h: b.h });
  }
  return out.sort((a, b) => a.y - b.y);
}

/** Windows leaves out a word of only two letters more often than it reads it. A value that stands where such a name belongs, with nothing there instead, gets the one name that is so short. */
function nameless(bits: Bit[], rows: Row[], names: { name: string; plain: string; any?: boolean }[]): Row[] {
  const short = names.filter((n) => !n.any && n.plain.length === 2);
  if (short.length !== 1) return [];
  const base = short[0]!.name, used = new Set(rows.flatMap((r) => r.used));
  const row = (b: Bit, value: string, x: number, h: number): Row => ({ base, value, asleep: false, used: [b], blur: "", x, y: b.y, w: right(b) - x, h });
  return bits.flatMap((b) => {
    if (used.has(b)) return [];
    // "HF)+4.7%": the name is there, but not as letters.
    const torn = /^\W*[^\s+]{1,3}\s*\+\s*(\d[\d.,]*%?)$/.exec(b.text), beside = rows.find((r) => r.used.length === 1 && Math.abs(r.x - b.x) < b.h * 1.5 && Math.abs(r.y - b.y) < b.h * 5);
    if (torn && beside) return [{ ...row(b, torn[1]!, b.x, beside.h), asleep: /activ/i.test(b.text) }];
    if (!isValue(b) || /^\s*\+/.test(b.text)) return [];
    // At the end of its row, under or above the values of others.
    const column = rows.filter((r) => r.used.length > 1 && Math.abs(right(r.used.at(-1)!) - right(b)) < b.h && right(b) - r.x > b.h * 8 && Math.abs(mid(r) - mid(b)) < b.h * 9);
    if (column.length > 1) {
      const x = Math.min(...column.map((r) => r.x)), inRow = bits.some((o) => o !== b && o.x >= x - b.h * 2 && right(o) <= b.x + b.h * 0.3 && Math.abs(mid(o) - mid(b)) < b.h * 0.7 && plain(o.text).length > 1);
      return inRow ? [] : [row(b, b.text, x, column[0]!.h)];
    }
    // Large, with its name in small letters above it. Something else in that place is a name that isn't known.
    const above = bits.filter((o) => o !== b && o.y < b.y && Math.abs(o.x - b.x) < b.h * 1.5 && plain(o.text).length > 1).sort((a, c) => c.y - a.y)[0];
    return above && b.h > above.h * 1.3 && b.y - (above.y + above.h) > above.h * 1.8 && b.y - above.y < above.h * 9 ? [row(b, b.text, b.x, above.h)] : [];
  });
}

/** The value under its full name, or nothing if no piece can have that much or that little of it. */
function fit(row: Row, most: Record<string, number>, flat: Record<string, number>, times: number, least: number, lead?: { /** Something stands where the value should be, but it can't be read. */ blur: string }): [string, string, number] | null {
  const n = numberOf(row.value);
  if (!n && !lead) return null;
  const keys = [row.base, `${row.base}%`].filter((k) => k in most);
  const key = keys.length < 2 ? keys[0] : (n ? n.percent || n.point : /[%.]/.test(lead!.blur)) ? keys[1] : keys[0];
  if (!key) return null;
  // A plain number belongs to the other stat of that name, which can't stand here.
  if (n && key !== row.base && row.base in flat && !n.percent && !n.point) return null;
  if (!n) return lead!.blur ? [row.base, key.endsWith("%") ? "?%" : "?", 0] : null;
  const top = most[key]! * times * 1.02, per = key.endsWith("%");
  // The point gets lost before anything else does.
  const value = per && !n.point && n.value > top ? n.value / 10 : n.value;
  if (value > top || value < most[key]! * least) return null;
  return [row.base, per ? `${value.toFixed(1)}%` : value.toLocaleString("en-US"), value];
}

/** The level that goes with a main stat, for when the level itself couldn't be read. Only where a stat grows the same on every piece. */
function fromMain([base, value, n]: [string, string, number], def: PanelDef, most: number): number | null {
  const full = def.mains[value.endsWith("%") ? `${base}%` : base];
  if (def.second || !full || !n) return null;
  return Math.min(most, Math.max(0, Math.round(((n / full - def.from) / (1 - def.from)) * most)));
}

/** The pieces on the screen, from the left. Usually one, or two where the game compares them. */
export function panelsIn(words: Word[], col: CollectionDef, sets: string[] = []): Panel[] {
  const def = col.panel;
  if (!def) return [];
  const bits = bitsOf(words).map((b) => ({ ...b, text: signs(b.text) }));
  const bare = (k: string) => k.replace(/%$/, "");
  const names = [...new Set([...Object.keys(col.stats), ...Object.keys(def.mains)].map(bare))].map((name) => (name.startsWith("* ") ? { name, plain: plain(name.slice(2)), any: true } : { name, plain: plain(name) }));
  const clear = rowsOf(bits, names), rows = [...clear, ...nameless(bits, clear, names)].sort((a, b) => a.y - b.y);
  const { open, more } = col.rolls ?? { open: 4, more: 5 }, most = (col.pieceLevels ?? { max: 20 }).max;
  const taken = new Set<Row>();
  const found: Panel[] = [];
  const tries = rows.flatMap((main, i) => {
    const lead = fit(main, def.mains, col.stats, 1, def.from * 0.4, { blur: main.blur });
    if (!lead) return [];
    const subs: { row: Row; is: [string, string] }[] = [];
    let last = main, second = def.second, hole = "", unread = "";
    for (const row of rows.slice(i + 1)) {
      if (subs.length === open || Math.abs(row.x - main.x) > main.h * 2.4 || row.y <= last.y + last.h * 0.5) continue;
      if (row.y - last.y > main.h * (last === main ? 17 : 5.5)) break;
      last = row;
      if (second) { second = undefined; continue; }
      // One value may be missing. It only counts as a line of this piece once another one follows.
      if (!row.value && !hole && subs.length < open - 1) { hole = row.base; continue; }
      const is = fit(row, col.stats, col.stats, more + 1, 0.3), key = is && (is[1].endsWith("%") ? `${is[0]}%` : is[0]);
      if (!is || subs.some((s) => s.is[0] === is[0] && s.is[1].endsWith("%") === is[1].endsWith("%"))) break;
      if (!col.rolls?.again && key === (lead[1].endsWith("%") ? `${lead[0]}%` : lead[0])) break;
      subs.push({ row, is: [is[0], is[1]] });
      unread = hole;
      if (unread && subs.length === open - 1) break;
    }
    return [{ main, lead, subs, unread }];
  }).sort((a, b) => b.subs.length - a.subs.length || a.main.y - b.main.y);
  for (const { main, lead, subs, unread } of tries) {
    const all = [main, ...subs.map((s) => s.row)];
    if (all.some((r) => taken.has(r))) continue;
    const h = main.h, left = Math.min(...all.map((r) => r.x)), end = Math.max(...all.map((r) => r.x + r.w)), foot = Math.max(...all.map((r) => r.y + r.h));
    const used = new Set(all.flatMap((r) => r.used));
    const near = bits.filter((b) => !used.has(b) && b.x > left - h * 4.5 && b.x < Math.max(end, left + h * 14) && b.y > main.y - h * 16);
    const firstSub = subs[0]?.row.y ?? main.y + h * 13;
    const above = near.filter((b) => b.y < firstSub);
    const placed = above.flatMap((b) => {
      const at = Object.keys(def.places).find((k) => (k.startsWith("[") ? inBrackets(k[1]!).test(b.text) : /\d/.test(k) ? b.text.replace(/\s+/g, "").toLowerCase().startsWith(k.replace(/\s+/g, "").toLowerCase()) : alike(plain(k), plain(b.text))));
      return at ? [{ b, at }] : [];
    }).at(-1);
    const levels = above.flatMap((b) => { const m = /^\W*(?:lv\W*(\d{1,2})(?:\s*\/\s*\d{1,2})?|\+\s*(\d{1,2}))\W*$/i.exec(b.text); const n = m && Number(m[1] ?? m[2]); return n !== null && n <= most ? [{ b, n }] : []; });
    const level = levels.at(-1);
    // A list of the same stats for a whole character has neither a place nor a level, and its numbers are too large.
    if (!(placed ? subs.length > 0 || def.second : subs.length === open || (level && subs.length > 1))) continue;
    for (const r of all) taken.add(r);
    const roof = Math.min(main.y, placed?.b.y ?? Infinity, level?.b.y ?? Infinity);
    const heads = above.filter((b) => b !== level?.b && (b.y < roof || (b === placed?.b && /\[/.test(Object.keys(def.places)[0]!))) && b.x > left - h * 4 && b.x < left + h * 2.4 && plain(b.text).length > 3 && plain(b.text).length > b.text.length * 0.6).sort((a, b) => b.y - a.y);
    const head: Bit[] = [];
    for (const b of heads) if (!head.length || (head.length < 2 && head[0]!.y - (b.y + b.h) < b.h * 0.8 && Math.abs(b.h - head[0]!.h) < b.h * 0.5)) head.unshift(b);
    const name = head.map((b) => b.text).join(" ").replace(LAST, "").replace(/^\W+/, "").trim();
    const bracket = placed?.at.startsWith("[");
    const sets_ = sets.map((s) => [s, plain(s)] as const);
    const isSet = (t: string) => { const p = plain(t); return sets_.find(([, s]) => s.length > 3 && (alike(s, p) || (s.length > 8 && p.includes(s))))?.[0]; };
    const low = near.filter((b) => b.y > foot && b.y < foot + h * 16);
    const colon = low.find((b) => /^[^\d]+:$/.test(b.text) && plain(b.text).length > 4);
    const set = isSet(name) ?? [...near].map((b) => isSet(b.text)).find(Boolean) ?? (bracket ? name || undefined : colon?.text.replace(/:$/, "").replace(/^\W+/, ""));
    const parts: Box[] = [...used, ...head, ...(placed ? [placed.b] : []), ...(level ? [level.b] : [])];
    const x = Math.min(...parts.map((b) => b.x)), y = Math.min(...parts.map((b) => b.y));
    found.push({
      name, ...(placed && { place: def.places[placed.at]! }), ...(set && { set }), level: level?.n ?? fromMain(lead, def, most), main: [lead[0].startsWith("* ") ? main.used[0]!.text.replace(/[+\d].*$/, "").trim() : lead[0], lead[1]],
      subs: subs.map((s) => s.is), asleep: subs.filter((s) => s.row.asleep).length, ...(unread && { unread }), box: { x, y, w: Math.max(...parts.map(right)) - x, h: Math.max(foot, ...parts.map((b) => b.y + b.h)) - y },
    });
    if (found.length === 2) break;
  }
  return found.sort((a, b) => a.box.x - b.box.x);
}

/** A number out of another one, such as 143/200, and where its middle stands across the window, from 0 to 1. */
export interface Share { value: number; x: number }

/** Every "143/200" near the top of the window, if 200 is the most this account can have. */
export function sharesIn(words: Word[], cap: number, width: number, height: number): Share[] {
  return bitsOf(words.filter((w) => w.y < height * 0.12)).flatMap((b) => {
    const x = (b.x + b.w / 2) / width;
    const all = [...` ${b.text}`.matchAll(/(?<=[^\d.,/])(\d{1,4})\s*\/\s*(\d{2,4})(?![\d.,/])/g)].filter((m) => Number(m[2]) === cap && Number(m[1]) <= cap * 20);
    if (all.length) return all.map((m) => ({ value: Number(m[1]), x }));
    // The stroke is often taken for a letter, or for a one. That it was a one is only certain where the game always shows three digits before it.
    const one = /^(\d{1,4})[Il|](\d{2,4})$/.exec(b.text) ?? /^(\d{3})1(\d{3})$/.exec(b.text);
    return one && Number(one[2]) === cap && Number(one[1]) <= cap ? [{ value: Number(one[1]), x }] : [];
  });
}

/** The first of them. */
export const staminaIn = (words: Word[], cap: number, height: number): number | null => sharesIn(words, cap, 1, height)[0]?.value ?? null;

/** What two readings of one picture have in common. A single one could be a slip. */
export const surely = (one: Share[], two: Share[]): Share[] => one.filter((a) => two.some((b) => a.value === b.value && Math.abs(a.x - b.x) < 0.03));

/** Somebody else's number stands there. */
export const STRANGER = "stranger";
/** Whose account the lowest line of the window names, out of the numbers that are known. Nothing if it can't be told: small letters over a moving picture are often read wrong. */
export function uidIn(foot: Word[], known: string[]): string | undefined {
  const seen = bitsOf(foot).flatMap((b) => b.text.replace(/\s+/g, "").replace(/^.*?UID\W*/i, "").replace(/[oOQ]/g, "0").replace(/[Il|]/g, "1").match(/\d{8,11}/g) ?? []);
  const all = known.flatMap((uid) => seen.map((s) => ({ uid, wrong: off(s, uid) }))).sort((a, b) => a.wrong - b.wrong);
  if (all[0] && all[0].wrong < 3) return all[0].uid;
  return all.length && all[0]!.wrong > 4 ? STRANGER : undefined;
}
