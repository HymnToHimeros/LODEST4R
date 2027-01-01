// Measures what somebody's own gear is worth: every weapon, every set, every main stat, good rolls, levels and abilities, one thing at a time in their strongest teams.
// With that the app can judge a real account at once, without playing a fight for it. The numbers go into <game>/own.json, what they mean is in core/own.ts.
// Usage: node logic/tools/own.ts <game> [only these characters, with commas]. Genshin has own-full.ts, because its fights are played by another program.
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { availableParallelism } from "node:os";
import { isMainThread, parentPort, Worker, workerData } from "node:worker_threads";
import { spread } from "../core/dress.ts";
import type { Do, Hit, Kit } from "../core/notation.ts";
import type { Own } from "../core/own.ts";

const GAMES = ["star-rail", "zenless", "wuthering-waves", "endfield", "silver-palace"] as const, game = GAMES.find((g) => g === process.argv[2]); if (!game) throw new Error(`Which game? ${GAMES.join(" or ")}`);
const { files, load } = await import(`../${game}/data.ts`) as typeof import("../star-rail/data.ts"), { ALIVE, wears } = await import(`../${game}/index.ts`) as typeof import("../star-rail/index.ts"), team = await import(`../${game}/team.ts`) as typeof import("../star-rail/team.ts") & { suited?: unknown; refine?: (x: unknown, id: string, w: Build, value: (w: Build) => number, quick: (w: Build) => number) => Build };
type Build = import("../star-rail/team.ts").Build & { wear?: string; more?: Record<string, number> };
type Book = typeof b;
const all = files(), d = load(), b = d.book, people = new Map(d.people.map((p) => [p.id, p])), out = new URL(`../${game}/own.json`, import.meta.url);
const dressed = wears as (...x: Parameters<typeof wears>) => (id: string, main?: boolean) => Build, options = team.tries as (...x: [...Parameters<typeof team.tries>, main?: boolean]) => Record<string, unknown[]>;
const head = (g: Kit) => g.text.split("\n")[0]!, val = (g: Kit, k: string) => new RegExp(` ${k}=(\\S+)`).exec(head(g))?.[1];

/** What is different from game to game. `level`: level, share of the base stats that leaves, share of the damage that comes through the enemy's defence with it. `arm`: level of the weapon, share of its attack, share of its second stat. */
const FACTS: Record<typeof game & string, { level: [number, number, number][]; arm: [number, number, number][]; /** What a weapon's effect is worth with one copy, as a share of all copies. */ once: number; slots: Record<string, string[]>; rolls: string[]; more?: string[] }> = {
  // Base stats grow by 5% of the first level's with every level and by 40% with every ascension. Attack gets through (level + 20) against an enemy of level 95.
  "star-rail": { level: [[70, 0.878, 0.944], [50, 0.633, 0.813], [20, 0.32, 0.555]], arm: [[70, 0.86, 1], [50, 0.58, 1], [20, 0.26, 1]], once: 0.55, slots: { body: ["cr", "cd", "atk", "hp", "def", "ehr"], feet: ["spdf", "atk", "hp", "def"], sphere: ["own", "atk", "hp", "def"], rope: ["err", "be", "atk", "hp", "def"] }, rolls: ["cr", "cd", "atk", "hp", "def", "spdf", "ehr", "be"] },
  zenless: { level: [[50, 0.84, 0.843], [40, 0.67, 0.674], [20, 0.35, 0.336]], arm: [[50, 0.84, 0.85], [40, 0.67, 0.7], [20, 0.35, 0.5]], once: 0.625, slots: { four: ["cr", "cd", "atk", "hp", "def", "ap"], five: ["own", "pen", "atk", "hp", "def"], six: ["atk", "hp", "def", "am", "imp", "er"] }, rolls: ["cr", "cd", "atkp", "hpp", "defp", "ap"] },
  "wuthering-waves": { level: [[80, 0.9, 0.973], [60, 0.69, 0.913], [30, 0.37, 0.81]], arm: [[80, 0.9, 0.9], [60, 0.69, 0.72], [30, 0.37, 0.45]], once: 0.5, slots: { four: ["cr", "cd", "atk", "hp", "def"], five: ["own", "own+er", "er", "atk", "own+atk", "er+atk", "hp", "own+hp", "er+hp", "def", "own+def", "er+def", "cr", "cd"], six: ["atk", "hp", "def"] }, rolls: ["cr", "cd", "atkp", "hpp", "defp", "er", "basic", "heavy", "skill", "lib"] },
  // Every enemy has the same defence, whoever hits it.
  endfield: { level: [[80, 0.9, 1], [60, 0.7, 1], [30, 0.39, 1]], arm: [[80, 0.9, 0.95], [60, 0.7, 0.8], [30, 0.39, 0.6]], once: 0.6, slots: {}, rolls: [], more: ["cr", "er", "ap", "skills", "skill", "combo", "ult", "basic", "mainp", "subp", "down"] },
  "silver-palace": { level: [[70, 0.89, 1], [50, 0.66, 1], [20, 0.32, 1]], arm: [[70, 0.89, 1], [50, 0.66, 1], [20, 0.32, 1]], once: 0.6, slots: {}, rolls: ["cr", "cd", "rcr", "rcd", "atkp", "hpp", "defp", "be", "er", "level", "level-basic", "level-skill", "level-ult"] },
};
const F = FACTS[game]!;

/** A kit that hits `hits` times as hard and strengthens others `gives` times as much. */
function dim(k: Kit, hits: number, gives: number): Kit {
  const by = <T extends ((e: never) => number) | undefined>(f: T, x: number): T => (f && x !== 1 ? Object.assign((e: never) => f(e) * x, f) : f) as T;
  const hit = (h: Hit): Hit => (h.of === "move" ? h : { ...h, main: by(h.main, hits), ...(h.near ? { near: by(h.near, hits) } : {}), ...(h.far ? { far: by(h.far, hits) } : {}) });
  const go = (l: Do[]): Do[] => l.map((x) => (x.do === "hit" ? { ...x, hit: hit(x.hit) } : x.do === "boost" ? { ...x, by: by(x.by, gives) } : x));
  return { ...k, moves: new Map([...k.moves].map(([n, m]) => [n, { ...m, does: go(m.does) }])), on: new Map([...k.on].map(([n, l]) => [n, go(l)])), always: go(k.always) as Kit["always"] };
}
/** The same book with one person who isn't at their best: base stats, damage, what they give to others. */
function less(id: string, stats: number, hits: number, gives: number): Book {
  const base = { ...b.base[id]! } as Record<string, unknown>; for (const k of ["atk", "hp", "def", ...(game === "endfield" ? ["str", "agi", "int", "wil"] : [])]) base[k] = Number(base[k]) * stats;
  const moves = (b as unknown as { moves?: Record<string, Record<string, { hits: number[][] }>> }).moves;
  return { ...b, base: { ...b.base, [id]: base as never }, kits: new Map(b.kits).set(id, dim(b.kits.get(id)!, hits, gives)), ...(moves?.[id] ? { moves: { ...moves, [id]: Object.fromEntries(Object.entries(moves[id]!).map(([k, a]) => [k, { ...a, hits: a.hits.map(([x, ...rest]) => [x! * hits, ...rest]) }])) } } : {}) } as Book;
}
/** The same book with a weapon of a lower level, or whose effect is stronger or weaker. */
function arm(x: string, atk: number, second: number, effect: number): Book {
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

interface Job { id: string; role?: "lead" | "help"; team: string[]; lead: string }
const round = (x: number) => Math.round(x * 1000) / 1000;
function measure({ id, team: t, lead }: Job): Own {
  const wear = dressed(b, all.builds), main = id === lead, at = t.indexOf(lead), as = spread(b.gear, t, (q) => wear(q, q === lead), id, !!team.suited), like = team.play(b, t, at, as), worn = new Map(t.map((q, i) => [q, (like as { worn?: Build[] }).worn?.[i] ?? as(q)]));
  const ref: Build = { ...worn.get(id)! }; delete ref.others;
  // The best way to play the team is looked for once. With another weapon or set it is nearly always the same one, and repeating it takes a tenth of the time.
  const go = (w: Build, bk: Book = b) => team.worth(team.again(bk, t, (q) => (q === id ? w : worn.get(q)!), at, like));
  /** Some gear speaks of things only certain characters have (Punchline, for example). On everybody else it does nothing. */
  const base = go(ref), share = (w: Build, bk?: Book, or = 0) => { try { return go(w, bk) / base; } catch (e) { if (!or) throw e; return or; } };
  // The same number of good rolls can be spread in other ways, and crit can sit on the big piece in two. Whoever holds another weapon would do that as well.
  const crit = (["body", "four"] as const).find((k) => /^c[rd]$/.test((ref as unknown as Record<string, string>)[k] ?? "")), list = options(b, id, main), rolls = (list.rolls ?? []) as Build["rolls"][];
  const ways = (w: Build): Build[] => [...(crit ? [{ ...w, [crit]: (w as unknown as Record<string, string>)[crit] === "cr" ? "cd" : "cr" }] : []), ...rolls.filter((r) => JSON.stringify(r) !== JSON.stringify(w.rolls)).flatMap((r) => [{ ...w, rolls: r }, ...(crit ? [{ ...w, rolls: r, [crit]: (w as unknown as Record<string, string>)[crit] === "cr" ? "cd" : "cr" }] : [])])];
  const best = (w: Build, or: number, over = 0.85): [number, Build] => { let now: [number, Build] = [share(w, b, or), w]; if (now[0] > over && now[0] !== or) for (const x of ways(w).slice(0, 6)) { const v = share(x); if (v > now[0]) now = [v, x]; } return now; };
  const plain = share({ ...ref, cone: "" }), none = share({ ...ref, set: "" });
  const own: Own = { weapons: {}, plain: round(plain), sets: {}, none: round(none), mains: {}, rolls: {}, good: 0, curve: [], level: [], arm: [], skills: 0 };
  for (const x of weapons(id)) { const [v, w] = best({ ...ref, cone: x }, plain), many = stars(x) === 5, other = share(w, arm(x, 1, 1, many ? 1 / F.once : F.once), plain); own.weapons[x] = many ? [round(v), round(Math.max(v, other))] : [round(Math.min(v, other)), round(v)]; }
  if (team.refine) {
    for (const x of sets("set")) own.sets[x] = x === ref.set ? 1 : round(share(team.refine(b, id, { ...ref, set: x, wear: "" }, go, go)));
    // What one more of everything is worth, in parts of a thousand: every piece of gear has its own stats here.
    const info = b.base[id]! as unknown as { main: string; sub: string; element: string; also?: Record<string, number> };
    for (const k of new Set([...F.more!, info.element === "physical" ? "phys" : info.element, info.main, info.sub, ...Object.keys(info.also ?? {})])) own.rolls[k] = Math.round(Math.log(share({ ...ref, more: { [k]: 30 } })) / 30 * 1e5) / 1e5;
    own.curve = [[0, round(share({ ...ref, set: "", wear: "" }))]];
  } else {
    for (const x of sets("set")) own.sets[x] = round(best({ ...ref, set: x }, none, none + 0.01)[0]);
  }
  const extra = game === "star-rail" ? "ring" : game === "silver-palace" ? "epi" : "";
  if (extra) { const slot = extra === "ring" ? "ring" : "two", list: Record<string, number> = {}, bare = share({ ...ref, [slot]: "" }); for (const x of sets(extra)) list[x] = round(best({ ...ref, [slot]: x }, bare, bare + 0.01)[0]); own.extra = list; own.bare = round(bare); }
  for (const [slot, which] of Object.entries(F.slots)) {
    const l: Record<string, number> = {}; for (const x of which) l[x] = round(share({ ...ref, [slot]: x }));
    // Crit Rate or CRIT DMG on the big piece: whoever has one of them gets the other from good rolls.
    if (l.cr && l.cd) l.cr = l.cd = Math.max(l.cr, l.cd);
    own.mains[slot] = l;
  }
  const sum = Object.values(ref.rolls ?? {}).reduce((x, y) => x + y, 0);
  if (F.rolls.length) {
    const gain = Object.fromEntries(F.rolls.map((k) => [k, Math.max(0, Math.log(share({ ...ref, rolls: { ...ref.rolls, [k]: (ref.rolls[k] ?? 0) + 5 } })))])), top = Math.max(1e-4, ...Object.values(gain));
    own.rolls = Object.fromEntries(Object.entries(gain).map(([k, x]) => [k, Math.round(x / top * 100) / 100]).filter(([, x]) => (x as number) >= 0.05)) as Record<string, number>;
    own.good = Math.round(Object.entries(ref.rolls).reduce((n, [k, x]) => n + x * Math.max(own.rolls[k] ?? 0, sum ? 0.5 : 0), 0) * 10) / 10;
    // More speed than planned only upsets who acts when, so that part doesn't grow any further.
    own.curve = [0, 0.5, 1.4].map((x) => [x, round(share({ ...ref, rolls: Object.fromEntries(Object.entries(ref.rolls).map(([k, n]) => [k, x > 1 && k === "spdf" ? n : n * x])) }))] as [number, number]);
  }
  own.level = F.level.map(([l, stats, hits]) => [l, round(share(ref, less(id, stats, hits, 1)))]); own.arm = F.arm.map(([l, atk, second]) => [l, round(share(ref, arm(ref.cone, atk, second, 1)))]);
  // Abilities a quarter weaker. What they give to others grows about half as fast as their damage.
  own.skills = Math.max(0, round((1 - share(ref, less(id, 1, 0.75, 0.875))) / 0.25));
  return own;
}

if (!isMainThread) parentPort!.on("message", (j: Job) => parentPort!.postMessage(measure(j)));
else if (workerData !== "work") {
  const some = process.argv[3]?.split(","), started = Date.now(), alive = (t: string[]) => (d.rules.alive ?? ALIVE)[Math.min(2, t.reduce((a, id) => a + b.kits.get(id)!.stays, 0))]!;
  const strong = d.strengths.map((s) => ({ ...s, dps: s.dps * alive(s.team) })).sort((x, y) => y.dps - x.dps), jobs: Job[] = [];
  for (const p of d.people) {
    if (some && !some.includes(p.id)) continue;
    // Who can be the main fighter as well as a helper is measured in both roles, if there is a strong team for it.
    const as = (main: boolean) => strong.filter((s) => s.team.includes(p.id) && (s.lead === p.id) === main), flag = (x: string) => b.kits.get(p.id)!.flags.has(x), first = flag("lead") || flag("both") && as(true).length > 0, teams = [first, !first].map((main) => [main, as(main)] as const), best = Math.max(0, ...strong.filter((s) => s.team.includes(p.id)).map((s) => s.dps));
    for (const [main, list] of teams) {
      if (!list.length || main !== first && !(flag("both") || list[0]!.dps > best * 0.8)) continue;
      // Two teams, as different as possible, so that not everything depends on the same partners.
      const one = list[0]!, other = list.slice(1, 12).sort((x, y) => x.team.filter((q) => one.team.includes(q)).length - y.team.filter((q) => one.team.includes(q)).length || y.dps - x.dps)[0];
      for (const s of [one, ...(other ? [other] : [])]) jobs.push({ id: p.id, role: main ? "lead" : "help", team: s.team, lead: s.lead });
    }
    if (!teams.some(([, l]) => l.length)) console.log("no team for", p.id);
  }
  // The slowest teams first would be best, but nobody knows them, so simply one after the other.
  const got: Own[] = Array(jobs.length); let next = 0, done = 0;
  await Promise.all(Array.from({ length: Math.min(availableParallelism(), jobs.length) }, () => new Promise<void>((end, fail) => {
    const w = new Worker(new URL(import.meta.url), { workerData: "work", argv: process.argv.slice(2) }); let at = -1;
    const give = () => { if (next >= jobs.length) { void w.terminate(); end(); return; } at = next++; w.postMessage(jobs[at]); };
    w.on("message", (x: Own) => { got[at] = x; if (++done % 20 === 0) console.log(done, "of", jobs.length, Math.round((Date.now() - started) / 1000), "s"); give(); }).on("error", (e) => { console.log("failed:", JSON.stringify(jobs[at])); fail(e); }); give();
  })));
  const { middle } = await import("../core/own.ts"), fresh: Record<string, Own> = {};
  for (const p of d.people) for (const role of ["lead", "help"] as const) { const mine = got.filter((_, i) => jobs[i]!.id === p.id && jobs[i]!.role === role); if (mine.length) fresh[`${p.id}/${role}`] = middle(mine); }
  // Whoever only has one role is found under their plain name.
  const named = Object.fromEntries(Object.entries(fresh).map(([k, x]) => { const [id, role] = k.split("/") as [string, string]; return [fresh[`${id}/${role === "lead" ? "help" : "lead"}`] ? k : id, x]; }));
  const before = some && existsSync(out) ? Object.fromEntries(Object.entries(JSON.parse(readFileSync(out, "utf8")) as Record<string, Own>).filter(([k]) => !some.includes(k.split("/")[0]!) && people.has(k.split("/")[0]!))) : {};
  writeFileSync(out, `{\n${Object.entries({ ...before, ...named }).sort(([x], [y]) => (x < y ? -1 : 1)).map(([k, x]) => `${JSON.stringify(k)}:${JSON.stringify(x)}`).join(",\n")}\n}\n`);
  console.log(jobs.length, "measured in", Math.round((Date.now() - started) / 1000), "s");
}
