// Dresses a Wuthering Waves team and lets it fight. Gear is the same quality for everybody: level 90, 4-star weapons fully refined, five gold Echoes with the same number of good rolls.
import { live, type Attack, type Fighter, type Report, type Way } from "../core/live.ts";
import { whose } from "../core/dress.ts";
import { kits, type Kit } from "../core/notation.ts";
import { GAME, UNTIL } from "./rules.ts";

export interface Base { element: string; weapon: string; rank: number; atk: number; hp: number; def: number; atkp: number; hpp: number; defp: number; cr: number; cd: number; /** % more damage of their own element. */ own: number; heal: number }
export interface Files { kits: string; gear: string; base: Record<string, Base>; moves: Record<string, Record<string, Attack>> }
export interface Build { cone: string; set: string; /** Two more pieces, for sets that need fewer than five. */ two: string; four: string; five: string; six: string; /** Good rolls by stat. */ rolls: Record<string, number> }
export interface Book { kits: Map<string, Kit>; gear: Map<string, Kit>; base: Files["base"]; moves: Files["moves"] }
/** What everybody does without a line of their own: come in, leave, and call their Echo once in a while. */
const PLAIN = kits("# plain x\nintro: @i1\noutro: @o1\necho: atk 350 as=echo; wait 22; t0.4\nleaves: t0.1").get("plain")!;
export function open(f: Files): Book {
  const all = kits(f.kits);
  for (const [id, k] of all) {
    for (const name of ["intro", "outro", "echo"]) if (!k.moves.has(name)) k.moves.set(name, name === "outro" && !f.moves[id]?.o1 ? { ...PLAIN.moves.get("leaves")!, name } : PLAIN.moves.get(name)!);
    const u = k.moves.get("ult"); if (u && !u.cost) u.cost = k.energy.max ?? 0;
    // Healers keep a team alive, a shield or a main fighter who heals on the side does it partly.
    k.stays = /; heal/.test(k.text) && !k.flags.has("lead") ? 2 : /; (heal|shield)/.test(k.text) ? 1 : 0;
    k.use.unshift({ move: "echo" } as Kit["use"][number]);
  }
  return { kits: all, gear: kits(f.gear), base: f.base, moves: f.moves };
}

/** What the main stat of a 4-cost, 3-cost and 1-cost Echo gives at its highest. */
const MAIN: Record<string, [stat: string, big: number, middle: number, small: number]> = { cr: ["cr", 22, 0, 0], cd: ["cd", 44, 0, 0], atk: ["atkp", 33, 30, 18], hp: ["hpp", 33, 30, 22.8], def: ["defp", 41.5, 38, 18], own: ["own", 0, 30, 0], er: ["er", 0, 32, 0] };
/** What one average good roll gives. */
const ROLL: Record<string, number> = { cr: 8.1, cd: 16.2, atkp: 8.6, hpp: 8.6, defp: 10.9, er: 9.2, basic: 8.6, heavy: 8.6, skill: 8.6, lib: 8.6 }, TYPES = ["basic", "heavy", "skill", "lib", "echo"];

const head = (g: Kit) => g.text.split("\n")[0]!, val = (g: Kit, k: string) => new RegExp(` ${k}=(\\S+)`).exec(head(g))?.[1], panel = (g?: Kit) => (g ? [...head(g).matchAll(/ p\.(\w+)=([\d.]+)/g)].map((m) => [m[1]!, Number(m[2])] as [string, number]) : []);
const grows = (k: Kit) => (k.flags.has("hp") ? "hp" : k.flags.has("def") ? "def" : "atk"), pieces = (g?: Kit) => Number((g && val(g, "n")) ?? 5);
/** The kind of attack somebody mostly does, which their gear should help. */
const kind = (r: Record<string, number>) => TYPES.find((t) => t in r);

/** Which pieces of one kind somebody may wear. */
export function choices(b: Book, id: string, what: "set" | "cone"): string[] {
  const k = b.kits.get(id)!, base = b.base[id]!, lead = k.flags.has("lead"), heals = /; heal/.test(k.text), out: string[] = [];
  for (const g of b.gear.values()) {
    const f = (val(g, "for") ?? "").split(","), el = val(g, "el"), need = val(g, "need")?.split(","), only = val(g, "only"), type = val(g, "type");
    if ((what === "cone") !== (g.base === "engine") || (el && el !== base.element) || (type && type !== base.weapon) || (only && only !== id) || (need && !need.some((n) => k.flags.has(n) || n === base.element || (n === "shield" && /; shield/.test(k.text))))) continue;
    if (f.includes(lead ? "lead" : "help") || f.includes("heal") && heals) out.push(g.id);
  }
  return out;
}
const twos = (b: Book, id: string) => { const el = b.base[id]!.element; return [...[...b.gear.values()].filter((g) => val(g, "el") === el && /p\.own/.test(head(g))).slice(0, 1).map((g) => g.id), "lingering", "moonlit"]; };

/** An ordinary build to begin with. tools/turns.ts looks for better ones. */
export function plain(b: Book, id: string): Build {
  const k = b.kits.get(id)!, main = grows(k), pct = `${main}p`, set = choices(b, id, "set"), heals = !k.flags.has("lead") && /; heal/.test(k.text), base = { cone: choices(b, id, "cone")[0] ?? "", set: (heals ? "rejuvenating" : k.flags.has("lead") ? set[0] : "moonlit") ?? "moonlit", two: twos(b, id)[0]!, six: main };
  if (heals) return { ...base, four: main, five: "er", rolls: { [pct]: 5, er: 5, cr: 3, cd: 3 } };
  // Whoever grows with Energy Regen starts out with a lot of it, one piece at a time would never get there.
  if (k.flags.has("er")) return { ...base, cone: choices(b, id, "cone").find((x) => /p\.er/.test(head(b.gear.get(x)!))) ?? base.cone, set: set.includes("tidebreaking") ? "tidebreaking" : base.set, four: "cr", five: "er", rolls: { cr: 5, cd: 5, [pct]: 1, er: 5 } };
  return { ...base, four: "cr", five: k.flags.has("lead") ? "own" : "own+er", rolls: { cr: 5, cd: 5, [pct]: 3, [k.flags.has("heavy") ? "heavy" : k.flags.has("basic") ? "basic" : "skill"]: 2, er: 1 } };
}
/** What tools/turns.ts may change, one after the other. */
export function tries(b: Book, id: string): Partial<{ [K in keyof Build]: Build[K][] }> {
  const k = b.kits.get(id)!, main = grows(k), pct = `${main}p`, types = TYPES.slice(0, 4);
  return { cone: choices(b, id, "cone"), set: choices(b, id, "set"), two: twos(b, id), four: ["cr", "cd", main], five: ["own", "own+er", `own+${main}`, "er", main], six: [main],
    rolls: [...types.map((t) => ({ cr: 5, cd: 5, [pct]: 3, [t]: 2, er: 1 })), { cr: 5, cd: 5, [pct]: 1, er: 5 }, ...types.slice(0, 4).map((t) => ({ cr: 4, cd: 5, [pct]: 2, [t]: 2, er: 3 })), { [pct]: 5, er: 5, cr: 3, cd: 3 }] };
}

export function dress(b: Book, id: string, w: Build): Fighter {
  const kit = b.kits.get(id)!, base = b.base[id]!, engine = b.gear.get(w.cone), set = b.gear.get(w.set), g: Record<string, number> = {}, own = base.element, n = pieces(set), type = kind(w.rolls) ?? "skill";
  const add = (k: string, x: number) => { g[k] = (g[k] ?? 0) + x; };
  const five = w.five.split("+"), mains: [string, 1 | 2 | 3][] = [[w.four, 1], [five[0]!, 2], [five[1] ?? five[0]!, 2], [w.six, 3], [w.six, 3]];
  for (const [m, size] of mains) add(MAIN[m]![0], MAIN[m]![size] as number);
  for (const [k, x] of Object.entries(w.rolls)) add(k, x * ROLL[k]!);
  // Sets of three leave room for two more pieces, sets of one for four.
  const small = n === 5 ? [] : [w.two, ...(n === 1 ? [w.two === "lingering" ? twos(b, id)[0]! : "lingering"] : [])];
  for (const p of [engine, set, ...small.map((x) => b.gear.get(x))]) for (const [k, x] of panel(p)) add(k, x);
  // The Echo in the first place gives 12% for the element and 12% for a kind of attack.
  add("own", 12); add(type, 12);
  const weapon = Number(engine && val(engine, "atk") || 412.5), pct = (k: "atk" | "hp" | "def") => 1 + ((g[`${k}p`] ?? 0) + base[`${k}p`]) / 100;
  const stats: Record<string, number> = { atk: (base.atk + weapon) * pct("atk") + 350, hp: base.hp * pct("hp") + 4560, def: base.def * pct("def"), cr: base.cr + (g.cr ?? 0), cd: base.cd - 100 + (g.cd ?? 0), er: 100 + (g.er ?? 0), own: base.own + (g.own ?? 0), tbb: kit.flags.has("tuner") ? 10 : 0 };
  const worn = [engine, set].filter((x): x is Kit => !!x), typed = TYPES.filter((t) => g[t]).map((t) => ({ stat: "dmg", by: () => g[t]!, to: "self", on: [t], key: `rolls/${t}` }) as unknown as Kit["always"][number]), on = new Map(kit.on);
  for (const p of worn) for (const [ev, does] of p.on) on.set(ev, [...(on.get(ev) ?? []), ...does.map((d) => ("key" in d ? { ...d, key: `=${p.id}/${d.key}` } : d))]);
  return { id, kit: { ...kit, on, rules: worn.flatMap((p) => [...p.on]) } as Kit, element: own, role: "", camp: "", moves: b.moves[id]!, stats, extra: [...typed, ...worn.flatMap((p) => p.always.map((a, i) => ({ ...a, key: `${p.id}/${i}` })))] };
}

/** The main fighter comes in last, after everybody has helped. Which of the others goes first is tried out. */
export function play(b: Book, team: string[], lead: number, builds: (id: string) => Build): Report & { way: Way } {
  const f = team.map((id) => dress(b, id, builds(id))), rest = team.map((_, i) => i).filter((i) => i !== lead); let top: Report & { way: Way } | undefined;
  for (const order of [[...rest, lead], [...rest.reverse(), lead]]) { const way = { second: 0, share: 0, wait: false, order }, r = live(GAME, f, lead, UNTIL, way); if (!top || r.total > top.total) top = { ...r, way }; }
  return top!;
}
/** Damage per second. */
export const worth = (r: { total: number }) => r.total / UNTIL;
/** The best way to play a team: everybody who can be the main fighter gets a try. Without one, anybody does. */
export function strongest(b: Book, team: string[], builds: (id: string) => Build) {
  const can = team.filter((id) => b.kits.get(id)!.flags.has("lead"));
  return whose((can.length ? can : team).map((id) => { const at = team.indexOf(id), r = play(b, team, at, builds); return { lead: id, at, ...r, worth: worth(r) }; }));
}
