// Dresses a Silver Palace team and lets it fight. Gear is the same quality for everybody: level 80, skills at level 10, four pieces of one set and an Epiphany, all fully perfected, and four Ending Effects with three dots each.
import { live, type Attack, type Fighter, type Report, type Way } from "../core/live.ts";
import { whose } from "../core/dress.ts";
import { kits, type Kit } from "../core/notation.ts";
import { GAME, UNTIL } from "./rules.ts";

export interface Base { element: string; role: string; identity: string; hp: number; atk: number; def: number; /** How much Break DMG is worth to them, and the Break Exploit they start with. */ coef: number; expl: number; /** What their own Methods add. */ plus: Record<string, number> }
export interface Files { kits: string; gear: string; base: Record<string, Base>; moves: Record<string, Record<string, Attack>> }
export interface Build { cone: string; set: string; /** The Epiphany. */ two: string; /** Dots of its Ending Effects. */ rolls: Record<string, number> }
export interface Book { kits: Map<string, Kit>; gear: Map<string, Kit>; base: Files["base"]; moves: Files["moves"] }
export function open(f: Files): Book {
  return { kits: kits(f.kits), gear: kits(f.gear), base: f.base, moves: f.moves };
}

/** What one dot of an Ending Effect gives. An Epiphany holds four different ones with up to five dots each. */
const DOT: Record<string, number> = { atkp: 6.8, hpp: 6.8, defp: 6.8, be: 6.8, cr: 8.16, cd: 16.32, rcr: 8.16, rcd: 16.32, er: 10.2 };
/** Or a dot is one more level, three at most: for everything they do, or for one kind of it. Every level hits and fills gauges 8% harder. */
const LEVELS: Record<string, string[]> = { level: ["basic", "charged", "counter", "exec", "skill", "ult", "ta"], "level-basic": ["basic", "charged", "counter", "exec"], "level-skill": ["skill"], "level-ult": ["ult"] }, LEVEL = 1.08;
/** What the four pieces of every set have in common. */
const FLAT = { atk: 649, hp: 3528, def: 248 };

const head = (g: Kit) => g.text.split("\n")[0]!, val = (g: Kit, k: string) => new RegExp(` ${k}=(\\S+)`).exec(head(g))?.[1], panel = (g?: Kit) => (g ? [...head(g).matchAll(/ p\.(\w+)=([\d.]+)/g)].map((m) => [m[1]!, Number(m[2])] as [string, number]) : []);

/** Which pieces of one kind somebody may use: "engine" Motives, "set" Implements, "epi" Epiphanies. */
export function choices(b: Book, id: string, what: "set" | "cone" | "two"): string[] {
  const k = b.kits.get(id)!, base = b.base[id]!, breaker = k.flags.has("breaker"), stays = k.stays > 0, out: string[] = [];
  const is = new Set([...(k.flags.has("lead") || breaker ? [k.flags.has("res") ? "res" : "", k.flags.has("crit") ? "crit" : ""] : []), ...(breaker ? ["breaker"] : stays ? ["sustain", ...(/; heal/.test(k.text) ? ["heal"] : []), ...(/shield/.test(k.text) ? ["shield"] : [])] : k.flags.has("lead") ? [] : ["aid"])]);
  for (const g of b.gear.values()) {
    const type = val(g, "type"), only = val(g, "only"); if ({ engine: "cone", set: "set", epi: "two" }[g.base] !== what || (type && type !== base.identity) || (only && only !== base.element && only !== id)) continue;
    if ((val(g, "for") ?? "").split(",").some((x) => is.has(x))) out.push(g.id);
  }
  return out;
}
const four = (...all: string[]) => Object.fromEntries(all.map((x) => [x, 3])), single = ["level-basic", "level-skill", "level-ult"];
const ROLLS: Record<string, Record<string, number>[]> = {
  crit: [four("cr", "cd", "level", "atkp"), ...single.map((x) => four("cr", "cd", "level", x)), four("cd", "level", "atkp", "level-basic"), four("cd", "level", "atkp", "level-skill")],
  res: [four("rcr", "rcd", "level", "atkp"), ...single.map((x) => four("rcr", "rcd", "level", x)), four("rcd", "level", "atkp", "level-basic"), four("rcd", "level", "atkp", "level-skill")],
  breaker: [four("be", "atkp", "level", "er"), ...single.map((x) => four("be", "atkp", "level", x))], aid: [four("er", "atkp", "level", "level-skill"), ...single.slice(1).map((x) => four("atkp", "level", "level-basic", x))],
};
/** An ordinary build to begin with. tools/turns.ts looks for better ones. */
export function plain(b: Book, id: string): Build {
  return { cone: choices(b, id, "cone")[0]!, set: choices(b, id, "set")[0]!, two: choices(b, id, "two")[0]!, rolls: tries(b, id).rolls![0]! };
}
/** What tools/turns.ts may change, one after the other. */
export function tries(b: Book, id: string): Partial<{ [K in keyof Build]: Build[K][] }> {
  const k = b.kits.get(id)!, kinds = [...(k.flags.has("breaker") ? ["breaker"] : k.flags.has("lead") ? [] : ["aid"]), ...(k.flags.has("crit") ? ["crit"] : []), ...(k.flags.has("res") ? ["res"] : [])];
  return { cone: choices(b, id, "cone"), set: choices(b, id, "set"), two: choices(b, id, "two"), rolls: kinds.flatMap((x) => ROLLS[x]!) };
}

export function dress(b: Book, id: string, w: Build): Fighter {
  const kit = b.kits.get(id)!, base = b.base[id]!, worn = [w.cone, w.set, w.two].map((x) => b.gear.get(x)).filter((x): x is Kit => !!x), g: Record<string, number> = { ...base.plus };
  const add = (k: string, n: number) => { g[k] = (g[k] ?? 0) + n; }, lifts: Record<string, number> = {};
  for (const [k, n] of Object.entries(w.rolls)) if (LEVELS[k]) for (const x of LEVELS[k]!) lifts[x] = (lifts[x] ?? 1) * LEVEL ** n; else add(k, n * DOT[k]!);
  // A piece for one element only helps characters of that element.
  for (const p of worn) for (const [k, n] of panel(p)) add(k === base.element ? "own" : k, n);
  const pct = (k: string) => 1 + (g[`${k}p`] ?? 0) / 100, weapon = Number(val(worn[0]!, "atk") ?? 341), own = (k: string) => g[k] ?? 0;
  const stats: Record<string, number> = { atk: (base.atk + weapon) * pct("atk") + FLAT.atk, hp: (base.hp + weapon * 10) * pct("hp") + FLAT.hp, def: base.def * pct("def") + FLAT.def, imp: 100, am: 100, cr: 5 + own("cr"), cd: 50 + own("cd"), rcr: 5 + own("rcr"), rcd: 50 + own("rcd"), be: own("be"), expl: base.expl + own("expl"), coef: base.coef, er: 100 + own("er"), own: own("own"), atkb: base.atk + weapon, hpb: base.hp + weapon * 10, defb: base.def };
  // The same gear on two people helps the team once: "==" makes it one boost, whoever it comes from. What only helps the wearer stays theirs.
  const mark = (p: Kit, d: { to: string; key: string }) => (["all", "allies", "who"].includes(d.to) || d.to.startsWith("each.") ? `==${p.id}/${d.key}` : `=${p.id}/${d.key}`);
  const on = new Map(kit.on); for (const p of worn) for (const [ev, does] of p.on) on.set(ev, [...(on.get(ev) ?? []), ...does.map((d) => (d.do === "boost" ? { ...d, key: mark(p, d) } : d))]);
  const extra = worn.flatMap((p) => {
    const m = /^(cd|rcd)([\d.]+)$/.exec(val(p, "share") ?? ""), shared = m ? [{ do: "boost", stat: m[1]!, by: () => Number(m[2]), to: `each.${base.element}`, stacks: 1, key: "share" } as unknown as Kit["always"][number]] : [];
    return [...p.always, ...shared].map((a) => ({ ...a, key: mark(p, a) }));
  });
  return { id, kit: { ...kit, on, counters: new Set([...kit.counters, ...worn.flatMap((p) => [...p.counters])]) } as Kit, element: base.element, role: base.role, camp: base.identity, moves: b.moves[id]!, stats, lifts, extra };
}

/** One way of playing, with everything a little quicker or slower. The best of many ways is partly the luckiest, and nobody plays to the tenth of a second, so the average counts. */
function often(f: Fighter[], lead: number, way: Way, lags = [1, 1.03, 1.06, 1.09]): Report & { way: Way } {
  const l = lags.map((lag) => live(GAME, f, lead, UNTIL, { ...way, lag })), mean = (v: (r: Report) => number) => l.reduce((x, r) => x + v(r), 0) / l.length;
  return { ...l[0]!, steady: mean((r) => r.steady), total: mean((r) => r.total), by: f.map((_, i) => mean((r) => r.by[i]!)), way };
}
/** Nobody knows beforehand who should fill the gaps, whether the main fighter waits for the opening, and who gets the Tactical Assaults, so every way is played and the best one counts. */
export function play(b: Book, team: string[], lead: number, builds: (id: string) => Build): Report & { way: Way } {
  const f = team.map((id) => dress(b, id, builds(id))), ways: [number, Way][] = [];
  // Whoever is named first in a team must not matter, so there is one order with helpers first and one with whoever wears the boss down first.
  const rank = (i: number) => (b.kits.get(team[i]!)!.flags.has("breaker") ? 2 : b.kits.get(team[i]!)!.stays ? 1 : 0), others = team.map((_, i) => i).filter((i) => i !== lead).sort((x, y) => rank(x) - rank(y) || (team[x]! < team[y]! ? -1 : 1));
  const go = (way: Way) => { ways.push([live(GAME, f, lead, UNTIL, way).steady, way]); }, best = (n: number) => ways.sort((x, y) => y[0] - x[0]).slice(0, n).map((x) => x[1]);
  const aids = others.filter((i) => rank(i) < 2), breakers = others.filter((i) => rank(i) === 2);
  for (const order of [others, [...others].reverse(), [...aids, lead, ...breakers], [lead, ...others]]) for (const share of [0, 0.4, 0.8]) for (const second of share ? others : [lead]) for (const gives of [false, true]) go({ second, share, wait: false, gives, order });
  for (const way of best(4)) for (const thrift of [3, 15]) go({ ...way, thrift });
  for (const way of best(2)) go({ ...way, wait: true });
  return best(4).map((way) => often(f, lead, way)).reduce((a, x) => (x.steady > a.steady ? x : a));
}
/** Damage per second, whatever the length of the fight. */
export const worth = (r: { steady: number }) => r.steady;
/** The best way to play a team: everybody who can be the main fighter gets a try. Without one, anybody does. */
export function strongest(b: Book, team: string[], builds: (id: string) => Build) {
  const can = team.filter((id) => b.kits.get(id)!.flags.has("lead"));
  return whose((can.length ? can : team).map((id) => { const at = team.indexOf(id), r = play(b, team, at, builds); return { lead: id, at, ...r, worth: worth(r) }; }));
}
