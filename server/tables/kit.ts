import { spawnSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import type { Gift, Pays as Said } from "../../app/core/live.ts";
import { slug } from "../words.ts";

// The makers' own number tables say exactly what everything gives. These files read the tables, add up and check the result.
// The tables are fetched for each new version of a game and thrown away again. Nothing of them is kept in LODEST4R.

/** One row of a table. Some names of fields are scrambled by the makers and change with every version. */
export type Row = Record<string, any>;
/** Nothing goes into a list here without what it gives. */
export type Pays = Said & { gives: Gift[] };
export interface Lists { lists: Record<string, Pays[]>; /** What isn't in the tables, in plain words. */ missing: string[] }

/** One file, from a folder or from the web. Nothing if it isn't there. The tables are read one after the other, so waiting for each is fine. */
export function fileAt(at: string): string | undefined {
  if (!at.startsWith("https://")) return existsSync(at) ? readFileSync(at, "utf8") : undefined;
  let said = "";
  for (let n = 0; n < 4; n++) {
    // curl itself would wait as long as a busy website tells it to, which can be many minutes.
    if (n) Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, n * 3000);
    const { stdout = "" } = spawnSync("curl", ["-sSL", "--connect-timeout", "15", "--max-time", "90", "-A", "Mozilla/5.0 (compatible; reader/1.0)", "-w", "\n%{http_code}", at], { encoding: "utf8", maxBuffer: 2 ** 29 });
    const cut = stdout.lastIndexOf("\n");
    said = stdout.slice(cut + 1);
    if (said === "200") return stdout.slice(0, cut);
    if (said === "404") return undefined;
  }
  throw new Error(`${at} can't be read right now (${said || "no answer"}).`);
}

/** Opens the place with one game's tables, a folder or an address. Each is read once, and only if it is needed. Numbers longer than JavaScript can count are read as words where `long` says so. */
export function open(root: string, endings: string[] = [".json"], long?: RegExp) {
  const kept = new Map<string, unknown>();
  return <T = Row[]>(name: string): T => {
    if (!kept.has(name)) {
      let text: string | undefined;
      for (const e of ["", ...endings]) if (text === undefined && (name + e).endsWith(".json")) text = fileAt(`${root}/${name}${e}`);
      if (text === undefined) throw new Error(`The table ${name} isn't there any more.`);
      kept.set(name, JSON.parse(long ? text.replace(long, '$1"$2"') : text));
    }
    return kept.get(name) as T;
  };
}

/** Finds a scrambled field by what it holds: the one in which every row that has it passes the test, and the most rows have. `mostly` lets single rows fail it. */
export function field(rows: Row[], holds: (value: unknown, row: Row) => boolean, not: string[] = [], mostly = false): string {
  const seen = new Map<string, number>();
  for (const row of rows) for (const [k, v] of Object.entries(row)) if (!not.includes(k)) seen.set(k, (seen.get(k) ?? 0) + (holds(v, row) ? 1 : mostly ? 0 : -Infinity));
  const [best] = [...seen].filter(([, n]) => n > 0).sort((a, b) => b[1] - a[1]);
  if (!best) throw new Error("A field of a table can't be found any more. The makers have changed the table.");
  return best[0];
}

/** Puts gifts together, the same thing in one line. What counts toward pulls comes first, the rest stays in the order it came. */
export function sum(...all: (Gift[] | undefined)[]): Gift[] {
  const by = new Map<string, Gift>();
  for (const g of all.flatMap((x) => x ?? [])) {
    const had = by.get(g.name);
    if (!had) by.set(g.name, { ...g });
    else {
      if (had.most !== undefined || g.most !== undefined) had.most = (had.most ?? had.amount) + (g.most ?? g.amount);
      had.amount += g.amount;
    }
  }
  return [...by.values()].sort((a, b) => Number(!!b.currency) - Number(!!a.currency));
}
export const times = (gifts: Gift[], n: number): Gift[] => gifts.map((g) => ({ ...g, amount: g.amount * n, ...(g.most !== undefined && { most: g.most * n }) }));
export const amountOf = (gifts: Gift[] | undefined, currency: string) => gifts?.find((g) => g.currency === currency)?.amount ?? 0;

export { slug };
export const groupBy = <T, K>(list: T[], key: (x: T) => K) => list.reduce((m, x) => m.set(key(x), [...(m.get(key(x)) ?? []), x]), new Map<K, T[]>());

/** Takes out the signs that colour words, and blanks that are only there for the layout. */
export const bare = (text: string) => text.replace(/<[^>]+>/g, "").replace(/\\n/g, " ").replace(/\s+/g, " ").trim();
/** One table that has changed must not take the others down with it. What went wrong stands in the list with a "!" in front, unlike what has never been in the tables. */
export const parts = (missing: string[]) => (what: string, run: () => void) => { try { run(); } catch (e) { missing.push(`! ${what}: ${(e as Error).message}`); } };
export const filled = (list: { name: string; gives: Gift[] }[]) => list.filter((s) => s.gives.length);
export const whole = (list: { gives: Gift[] }[]) => sum(...list.map((s) => s.gives));
/** Many things of one kind as the steps of one record. */
export const folders = (list: Pays[], name: (g: Pays) => string, many: string) => [...groupBy(list, name)].map(([n, l]) => ({ name: `${n}, ${l.length.toLocaleString("en")} ${many}`, gives: whole(l) }));

/** Stops everything if a record is broken, before it can reach anybody. */
export function checked(list: Pays[]): Pays[] {
  const seen = new Set<string>();
  for (const g of list) {
    const gifts = [...g.gives, ...(g.costs ?? []), ...(g.parts ?? []).flatMap((s) => s.gives)];
    const wrong = !g.id || seen.has(g.id) ? "its id" : !g.name.trim() ? "its name" : !g.gives.length ? "what it gives"
      : gifts.some((x) => !x.name.trim() || !(x.amount >= 0) || !Number.isFinite(x.amount) || (x.most !== undefined && x.most < x.amount)) ? "an amount" : "";
    if (wrong) throw new Error(`"${g.name}" (${g.id}): something is wrong with ${wrong}. ${JSON.stringify(g).slice(0, 300)}`);
    seen.add(g.id);
  }
  return list;
}
