// What the tools that measure and check people's own gear have in common: the same game with somebody who isn't at their best.
import type { Do, Hit, Kit } from "../core/notation.ts";

export const GAMES = ["star-rail", "zenless", "wuthering-waves", "endfield", "silver-palace"] as const;
export type Calculated = (typeof GAMES)[number];
export type Build = import("../star-rail/team.ts").Build & { wear?: string; more?: Record<string, number> };

/** What is different from game to game. `level`: level, share of the base stats that leaves, share of the damage that comes through the enemy's defence with it. `arm`: level of the weapon, share of its attack, share of its second stat. */
const FACTS: Record<Calculated, { level: [number, number, number][]; arm: [number, number, number][]; /** What a weapon's effect is worth with one copy, as a share of all copies. */ once: number; slots: Record<string, string[]>; rolls: string[]; more?: string[] }> = {
  // Base stats grow by 5% of the first level's with every level and by 40% with every ascension. Attack gets through (level + 20) against an enemy of level 95.
  "star-rail": { level: [[70, 0.878, 0.944], [50, 0.633, 0.813], [20, 0.32, 0.555]], arm: [[70, 0.86, 1], [50, 0.58, 1], [20, 0.26, 1]], once: 0.55, slots: { body: ["cr", "cd", "atk", "hp", "def", "ehr"], feet: ["spdf", "atk", "hp", "def"], sphere: ["own", "atk", "hp", "def"], rope: ["err", "be", "atk", "hp", "def"] }, rolls: ["cr", "cd", "atk", "hp", "def", "spdf", "ehr", "be"] },
  zenless: { level: [[50, 0.84, 0.843], [40, 0.67, 0.674], [20, 0.35, 0.336]], arm: [[50, 0.84, 0.85], [40, 0.67, 0.7], [20, 0.35, 0.5]], once: 0.625, slots: { four: ["cr", "cd", "atk", "hp", "def", "ap"], five: ["own", "pen", "atk", "hp", "def"], six: ["atk", "hp", "def", "am", "imp", "er"] }, rolls: ["cr", "cd", "atkp", "hpp", "defp", "ap"] },
  "wuthering-waves": { level: [[80, 0.9, 0.973], [60, 0.69, 0.913], [30, 0.37, 0.81]], arm: [[80, 0.9, 0.9], [60, 0.69, 0.72], [30, 0.37, 0.45]], once: 0.5, slots: { four: ["cr", "cd", "atk", "hp", "def"], five: ["own", "own+er", "er", "atk", "own+atk", "er+atk", "hp", "own+hp", "er+hp", "def", "own+def", "er+def", "cr", "cd"], six: ["atk", "hp", "def"] }, rolls: ["cr", "cd", "atkp", "hpp", "defp", "er", "basic", "heavy", "skill", "lib"] },
  // Every enemy has the same defence, whoever hits it.
  endfield: { level: [[80, 0.9, 1], [60, 0.7, 1], [30, 0.39, 1]], arm: [[80, 0.9, 0.95], [60, 0.7, 0.8], [30, 0.39, 0.6]], once: 0.6, slots: {}, rolls: [], more: ["cr", "er", "ap", "skills", "skill", "combo", "ult", "basic", "mainp", "subp", "down"] },
  "silver-palace": { level: [[70, 0.89, 1], [50, 0.66, 1], [20, 0.32, 1]], arm: [[70, 0.89, 1], [50, 0.66, 1], [20, 0.32, 1]], once: 0.6, slots: {}, rolls: ["cr", "cd", "rcr", "rcd", "atkp", "hpp", "defp", "be", "er", "level", "level-basic", "level-skill", "level-ult"] },
};

/** One game with everything that is needed to play it with other gear. */
export async function wearing(game: Calculated) {
  const { files, load } = await import(`../${game}/data.ts`) as typeof import("../star-rail/data.ts"), index = await import(`../${game}/index.ts`) as typeof import("../star-rail/index.ts"), team = await import(`../${game}/team.ts`) as typeof import("../star-rail/team.ts") & { suited?: unknown; refine?: (x: unknown, id: string, w: Build, value: (w: Build) => number, quick: (w: Build) => number) => Build };
  const all = files(), d = load(), b = d.book;
  type Book = typeof b;
  const head = (g: Kit) => g.text.split("\n")[0]!, val = (g: Kit, k: string) => new RegExp(` ${k}=(\\S+)`).exec(head(g))?.[1];

  const F = FACTS[game];

  /** A kit that hits `hits` times as hard and strengthens others `gives` times as much. */
  function dim(k: Kit, hits: number, gives: number): Kit {
    const by = <T extends ((e: never) => number) | undefined>(f: T, x: number): T => (f && x !== 1 ? Object.assign((e: never) => f(e) * x, f) : f) as T;
    const hit = (h: Hit): Hit => (h.of === "move" ? h : { ...h, main: by(h.main, hits), ...(h.near ? { near: by(h.near, hits) } : {}), ...(h.far ? { far: by(h.far, hits) } : {}) });
    const go = (l: Do[]): Do[] => l.map((x) => (x.do === "hit" ? { ...x, hit: hit(x.hit) } : x.do === "boost" ? { ...x, by: by(x.by, gives) } : x));
    return { ...k, moves: new Map([...k.moves].map(([n, m]) => [n, { ...m, does: go(m.does) }])), on: new Map([...k.on].map(([n, l]) => [n, go(l)])), always: go(k.always) as Kit["always"] };
  }
  /** The same book with one person who isn't at their best: base stats, damage, what they give to others. */
  function less(id: string, stats: number, hits: number, gives: number, b: Book = d.book): Book {
    const base = { ...b.base[id]! } as Record<string, unknown>; for (const k of ["atk", "hp", "def", ...(game === "endfield" ? ["str", "agi", "int", "wil"] : [])]) base[k] = Number(base[k]) * stats;
    const moves = (b as unknown as { moves?: Record<string, Record<string, { hits: number[][] }>> }).moves;
    return { ...b, base: { ...b.base, [id]: base as never }, kits: new Map(b.kits).set(id, dim(b.kits.get(id)!, hits, gives)), ...(moves?.[id] ? { moves: { ...moves, [id]: Object.fromEntries(Object.entries(moves[id]!).map(([k, a]) => [k, { ...a, hits: a.hits.map(([x, ...rest]) => [x! * hits, ...rest]) }])) } } : {}) } as Book;
  }
  /** The same book with a weapon of a lower level, or whose effect is stronger or weaker. */
  function arm(x: string, atk: number, second: number, effect: number, b: Book = d.book): Book {
    const g = b.gear.get(x); if (!g) return b;
    const [first, ...rest] = g.text.split("\n") as [string, ...string[]], k = { ...dim(g, effect, effect), text: [first.replace(/ atk=([\d.]+)/, (_, n) => ` atk=${Number(n) * atk}`).replace(/ p\.(\w+)=([\d.]+)/g, (_, s, n) => ` p.${s}=${Number(n) * second}`), ...rest].join("\n") };
    const cones = (b as unknown as { cones?: Record<string, number[]> }).cones, c = val(g, "cone");
    return { ...b, gear: new Map(b.gear).set(x, k), ...(cones && c && cones[c] ? { cones: { ...cones, [c]: cones[c]!.map((n) => n * atk) } } : {}) } as Book;
  }

  /** Every weapon somebody can hold, whether it suits them or not. Somebody else's own weapon counts too, where the game allows it. */
  function weapons(id: string): string[] {
    const base = b.base[id]! as unknown as { path?: string; role: string; weapon?: string; identity?: string };
    return [...b.gear.values()].filter((g) => {
      if (game === "star-rail") return !!val(g, "cone") && cone(val(g, "only") ?? "", (val(g, "for") ?? "").split(",")[0]!) === base.path;
      if (g.base !== "engine") return false;
      const type = val(g, "type"), only = val(g, "only");
      if (game === "zenless") return (only ? b.base[only.split(",")[0]!] as unknown as { role: string } | undefined : undefined)?.role === base.role || (val(g, "for") ?? "").split(",").includes(base.role);
      return game === "silver-palace" ? type === base.identity : type === base.weapon;
    }).map((g) => g.id);
  }
  /** The path of a Light Cone is the one of whoever it was made for. */
  const cone = (only: string, first: string) => (only ? (b.base[only.split(",")[0]!] as unknown as { path: string } | undefined)?.path : first);
  const stars = (x: string) => { const g = b.gear.get(x)!, f = [...head(g).split(/\s+/)]; return Number(f.find((k) => k.startsWith("stars="))?.slice(6) ?? (f.some((k) => k.startsWith("only=")) ? 5 : 4)); };
  const sets = (kind: "set" | "ring" | "epi") => [...b.gear.values()].filter((g) => (game === "star-rail" ? !val(g, "cone") && head(g).includes(` ${kind} `) : g.base === kind)).map((g) => g.id);

  return { game, all, d, b, team, index, F, head, val, less, arm, weapons, stars, sets };
}
