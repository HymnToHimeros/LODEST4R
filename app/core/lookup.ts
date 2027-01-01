import { bitsOf, type Word } from "./panel";
import type { Find, LookupDef } from "./types";

// Looking something up while the game runs: which words on the screen can be pressed, and where they lead.

export interface Spoken { text: string; x: number; y: number; w: number; h: number }

/** Somebody speaking, and not the name of something. */
const LONG = 6;

/** The names in a sentence, each on its own: words with a capital that stand together. */
function namesIn(words: Word[]): Word[][] {
  const out: Word[][] = [];
  let group: Word[] = [], starts = true;
  const done = () => {
    while (group.length && /^(?:of|the|and|in)$/.test(group.at(-1)!.t)) group.pop();
    // Alone at the beginning of a sentence, any word has a capital.
    if (group.length > 1 || (group.length && !first)) out.push(group);
    group = [];
  };
  let first = false;
  for (const w of words) {
    const big = /^["'“‘(]*\p{Lu}[\p{L}'’-]{2,}/u.test(w.t);
    if (big) { if (!group.length) first = starts; group.push(w); } else if (group.length && /^(?:of|the|and|in)$/.test(w.t)) group.push(w); else done();
    starts = /[.!?…:]["'”’)]*$/.test(w.t);
    if (/[.,!?…:;]["'”’)]*$/.test(w.t) || /['’]s$/.test(w.t)) done();
  }
  done();
  return out;
}

/** Every bit of text that could be the name of something. A lonely small word is the end of a sentence, or no word at all. */
export function pressable(words: Word[]): Spoken[] {
  const sentences = new Set<number>();
  for (const n of new Set(words.map((w) => w.n))) if (words.filter((w) => w.n === n).length > LONG) sentences.add(n);
  const names = [...sentences].flatMap((n) => namesIn(words.filter((w) => w.n === n))).map((l, i) => l.map((w) => ({ ...w, n: 1e6 + i })));
  return bitsOf([...words.filter((w) => !sentences.has(w.n)), ...names.flat()])
    .map(({ text, x, y, w, h }) => ({ text: searchable(text).replace(/['’]s$/, ""), x, y, w, h }))
    .filter((b) => (b.text.match(/\p{L}/gu)?.length ?? 0) >= 3 && !/^UID/i.test(b.text) && /^[^\p{Ll}]|\s/u.test(b.text) && b.h > 5);
}

/** What stands around a name on the screen, but isn't part of it: a level, an amount, a sign. */
export const searchable = (s: string) => s.replace(/\s+/g, " ").replace(/^[^\p{L}\p{N}"“'(]+|[^\p{L}\p{N})"”'!?]+$/gu, "").replace(/\s*[x×*]\s*\d[\d,.]*$/i, "").replace(/\s+Lv\.?\s*\d+$/i, "").replace(/^(?:Lv\.?|Level)\s*\d+\s+/i, "").replace(/\s+\d+\s*[/1]\s*\d+$/, "").trim();

/** The address for some words, or for a link that was pasted. */
export function addressFor(text: string, def: LookupDef, on: "videos" | "wiki"): string {
  const words = text.trim();
  if (/^https:\/\/[^\s/]+\.[^\s/]+/i.test(words)) return words;
  return def[on].replace("{words}", encodeURIComponent(words.slice(0, 200)));
}

/** A page with something on it, and not a list of results. */
const isPage = (url: string) => { try { const u = new URL(url); return !/results|search|^\/$/i.test(u.pathname) && !u.searchParams.has("search"); } catch { return false; } };

const same = (a: string, b: string) => a.replace(/[&?]t=\d+s?/, "") === b.replace(/[&?]t=\d+s?/, "");

/** Keeps the last few pages, each with the place somebody got to in its video. */
export function remember(list: Find[], f: Find): Find[] {
  // While it still loads, a page is often called like its website.
  if (!isPage(f.url) || !f.title.trim() || new URL(f.url).hostname.split(".").includes(f.title.trim().toLowerCase())) return list;
  const title = f.title.replace(/^\(\d+\)\s*/, "").replace(/\s+[-|–]\s+(?:YouTube|Fandom)$/i, "").replace(/\s*\|\s*[^|]*Wiki.*$/i, "").slice(0, 120);
  return [{ ...f, title, ...(f.at !== undefined && { at: Math.floor(f.at) }) }, ...list.filter((x) => !(x.packId === f.packId && same(x.url, f.url)))].slice(0, 24);
}

export const clock = (s: number) => `${s >= 3600 ? `${Math.floor(s / 3600)}:` : ""}${String(Math.floor((s % 3600) / 60)).padStart(s >= 3600 ? 2 : 1, "0")}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
