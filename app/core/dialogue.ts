import type { Word } from "./panel";
import type { DialogueDef } from "./types";

// Finds what a character says among the words on the screen, and decides when a line is worth reading aloud.

export interface Line { /** Empty if nobody is named. */ who: string; text: string }
interface Row { text: string; x: number; y: number; w: number; h: number }

const letters = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");

/** How much two texts have in common, 0 to 1, by the pairs of letters in them. */
export function like(a: string, b: string): number {
  const p = letters(a), q = letters(b);
  if (p === q) return 1;
  if (p.length < 2 || q.length < 2) return 0;
  const pairs = new Map<string, number>();
  for (let i = 1; i < p.length; i++) pairs.set(p.slice(i - 1, i + 1), (pairs.get(p.slice(i - 1, i + 1)) ?? 0) + 1);
  let same = 0;
  for (let i = 1; i < q.length; i++) {
    const k = q.slice(i - 1, i + 1), n = pairs.get(k) ?? 0;
    if (n > 0) { same++; pairs.set(k, n - 1); }
  }
  return (2 * same) / (p.length + q.length - 2);
}

/** The usual slips of a text reader put right, so that a voice doesn't stumble over them. */
const tidy = (s: string) => s.replace(/[|]/g, "I").replace(/\bl(?=\s|'|’|$)/g, "I").replace(/\.(?:\s?\.){2,}/g, "…").replace(/\s+([,.!?;:])/g, "$1").replace(/\s{2,}/g, " ").replace(/\s+—\s*c?$/, "").trim();

const median = (l: number[]) => [...l].sort((a, b) => a - b)[Math.floor(l.length / 2)]!;

/** Words that stand on the same height belong to one row, unless there is a very wide gap between them: now and then a word in the middle isn't read. One word that was measured far too tall changes nothing. */
function rowsOf(words: Word[]): Row[] {
  const rows: Word[][] = [], mid = (w: Word) => w.y + w.h / 2;
  for (const w of words.filter((w) => /[\p{L}\p{N}?!…—.-]/u.test(w.t)).sort((a, c) => a.x - c.x)) {
    const row = rows.find((r) => { const last = r.at(-1)!, h = median(r.map((o) => o.h)); return Math.abs(median(r.map(mid)) - mid(w)) < h * 0.55 && w.x - last.x - last.w < Math.max(h, w.h) * 6; });
    if (row) row.push(w); else rows.push([w]);
  }
  return rows.map((r) => { const h = median(r.map((w) => w.h)), last = r.at(-1)!; return { text: r.map((w) => w.t).join(" "), x: r[0]!.x, w: last.x + last.w - r[0]!.x, y: median(r.map(mid)) - h / 2, h }; }).sort((a, b) => a.y - b.y);
}

const nameLike = (r: Row) => r.text.length <= 42 && /^["'“‘(<[?\p{Lu}\p{N}]/u.test(r.text) && (/^\?+$/.test(r.text) || (!/[.!,;…—-]$/.test(r.text.replace(/\b(Mr|Mrs|Ms|Dr|St)\.$/, "")) && !/[^?]\?$/.test(r.text)));

/** What is being said, or nothing if no dialogue is on the screen. */
export function dialogueIn(words: Word[], def: DialogueDef, width: number, height: number): Line | null {
  const { part } = def, middle = ((part.left + part.right) / 2) * width;
  // The number of the account stands in a corner of every screen.
  const uid = new Set(words.filter((w) => /^U[I1l]D/i.test(w.t)).map((w) => w.n));
  const inside = words.filter((w) => !uid.has(w.n) && w.x + w.w / 2 >= part.left * width && w.x + w.w / 2 <= part.right * width && w.y >= part.top * height && w.y + w.h <= part.bottom * height + w.h * 0.5);
  const all = rowsOf(inside).filter((r) => letters(r.text).length > 1 || /^[?!…I.\s]+$/.test(r.text));
  // The body is where most of the letters are. Everything else has to line up with it.
  const long = [...all].sort((a, b) => b.text.length - a.text.length)[0];
  if (!long || letters(long.text).length < 2) return null;
  const centered = (r: Row) => Math.abs(r.x + r.w / 2 - middle) < width * 0.035;
  const rows = all.filter((r) => r.h > long.h * 0.5 && (r === long || centered(r) || Math.abs(r.x - long.x) < long.h * 1.6));
  const at = rows.indexOf(long), tall = median(rows.map((r) => r.h));
  const near = (a: Row, b: Row, by: number) => b.y - (a.y + a.h) < Math.max(tall, long.h) * by;
  /** Short enough beside the text under it. The first line of a longer text goes nearly to the end instead. */
  const above = (i: number) => { const r = rows[i], under = rows[i + 1]; return r && under && near(r, under, 1.7) && nameLike(r) && (r.w < under.w * 0.75 || r.text.split(" ").length < 4) ? r : undefined; };
  let from = at, to = at, who = "";
  while (to < rows.length - 1 && near(rows[to]!, rows[to + 1]!, 1.3)) to++;
  // Upwards until the name. What stands above that belongs to something else on the screen.
  for (; from > 0; from--) {
    const name = above(from - 1);
    if (name) {
      // What somebody does for a living may stand under the name, in smaller letters.
      const over = above(from - 2);
      who = (over && name.h < long.h * 0.95 ? over : name).text;
      break;
    }
    if (!near(rows[from - 1]!, rows[from]!, 1.3)) break;
  }
  const block = rows.slice(from, to + 1);
  if (!who && def.inline) {
    const m = /^([^:.!?]{2,42}):\s+(\S.*)$/.exec(block[0]!.text);
    if (m) { who = m[1]!; block[0] = { ...block[0]!, text: m[2]! }; }
  }
  const text = tidy(block.map((r) => r.text).join(" "));
  // One lonely line without a name is more often a sign or a button than somebody speaking.
  if (!letters(text) || (!who && (letters(text).length < 12 || !/[.!?…"”]$/.test(text)))) return null;
  return { who: tidy(who), text };
}

/** Listens to one reading after the other, and says which lines are new. */
export class Teller {
  private last: Line | null = null;
  private told: { line: Line; at: number }[] = [];

  /** The line to read aloud now. `grown` is only what was added to the one before. */
  hear(line: Line | null, now: number): { line: Line; say: string; grown: boolean } | null {
    const before = this.last;
    this.last = line;
    // Letters often come in one by one. Only what stands there twice the same is finished.
    if (!line || !before || like(line.text, before.text) < 0.94 || Math.abs(line.text.length - before.text.length) > 2) return null;
    const known = this.told.find((t) => like(t.line.text, line.text) > 0.88 && (!t.line.who || !line.who || like(t.line.who, line.who) > 0.5));
    if (known) {
      // Still there, so its time begins anew. It may be said again when somebody comes back much later.
      const again = now - known.at > 90_000;
      known.at = now;
      if (!again) return null;
      return { line, say: line.text, grown: false };
    }
    const newest = this.told.at(-1);
    this.told = [...this.told.slice(-7), { line, at: now }];
    if (newest && now - newest.at < 20_000 && line.text.length > newest.line.text.length + 3) {
      const head = line.text.slice(0, newest.line.text.length);
      if (letters(head).length > 5 && like(head, newest.line.text) > 0.9) {
        const rest = line.text.slice(newest.line.text.length).replace(/^\S*(?=\s)/, (x) => (/^\p{L}/u.test(x) && /\p{L}$/u.test(head) ? "" : x)).trim();
        this.told = this.told.filter((t) => t !== newest);
        return { line, say: rest || line.text, grown: true };
      }
    }
    return { line, say: line.text, grown: false };
  }
}

export interface Voice { id: string; name: string; language: string; kind: "woman" | "man" }
/** What the person chose for one character: a voice of Windows, or silence. */
export type VoiceChoice = { voice?: string; off?: true };

const sum = (s: string) => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.codePointAt(0)!, 16777619); return h >>> 0; };
export const nameKey = (who: string) => letters(who);

/** The voices that speak the language, or all of them if none does. */
export const speaking = (voices: Voice[], language = "en") => { const l = voices.filter((v) => v.language.toLowerCase().startsWith(language)); return l.length ? l : voices; };

/** Everybody keeps the same voice all the time. With only a few voices around, the height tells people apart. */
export function voiceFor(who: string, voices: Voice[], choice?: VoiceChoice): { voice?: string; pitch: number } | null {
  if (choice?.off) return null;
  const l = speaking(voices), key = nameKey(who);
  const chosen = l.concat(voices).find((v) => v.id === choice?.voice);
  if (!key) return { voice: (chosen ?? l[0])?.id, pitch: 1 };
  const n = sum(key);
  return { voice: (chosen ?? l[n % Math.max(1, l.length)])?.id, pitch: [0.86, 1, 1.14, 0.93, 1.07][Math.floor(n / 97) % 5]! };
}
