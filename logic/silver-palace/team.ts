// Dresses a Silver Palace team and lets it fight. Gear is the same quality for everybody: level 80, skills at level 10, four pieces of one set, an Epiphany, the same number of good rolls.
import { live, type Attack, type Fighter, type Report, type Way } from "../core/live.ts";
import { whose } from "../core/dress.ts";
import { kits, type Kit } from "../core/notation.ts";
import { GAME, UNTIL } from "./rules.ts";

export interface Base { element: string; role: string; identity: string; hp: number; atk: number; def: number; /** How much Break DMG is worth to them, and the Break Exploit they start with. */ coef: number; expl: number; /** What their own Methods add. */ plus: Record<string, number> }
export interface Files { kits: string; gear: string; base: Record<string, Base>; moves: Record<string, Record<string, Attack>> }
export interface Build { cone: string; set: string; /** The Epiphany. */ two: string; /** Good rolls by stat. */ rolls: Record<string, number> }
export interface Book { kits: Map<string, Kit>; gear: Map<string, Kit>; base: Files["base"]; moves: Files["moves"] }
export function open(f: Files): Book {
  return { kits: kits(f.kits), gear: kits(f.gear), base: f.base, moves: f.moves };
}

/** What one good roll gives, half a line of an Epiphany (estimate). */
const ROLL: Record<string, number> = { atkp: 3.4, cr: 4.1, cd: 8.2, rcr: 4.1, rcd: 8.2, be: 3.4, er: 5.1 };
/** Every set has a piece with 30% ATK. Flat ATK of the other pieces was worked out from other calculators' finished characters (estimate). */
const NECK = 30, FLAT = 330;

const head = (g: Kit) => g.text.split("\n")[0]!, val = (g: Kit, k: string) => new RegExp(` ${k}=(\\S+)`).exec(head(g))?.[1], panel = (g?: Kit) => (g ? [...head(g).matchAll(/ p\.(\w+)=([\d.]+)/g)].map((m) => [m[1]!, Number(m[2])] as [string, number]) : []);

/** Which pieces of one kind somebody may use: "engine" Motives, "set" Implements, "epi" Epiphanies. */
export function choices(b: Book, id: string, what: "set" | "cone" | "two"): string[] {
  const k = b.kits.get(id)!, base = b.base[id]!, breaker = k.flags.has("breaker"), stays = k.stays > 0, out: string[] = [];
  const is = new Set([...(k.flags.has("lead") || breaker ? [k.flags.has("res") ? "res" : "", k.flags.has("crit") ? "crit" : ""] : []), ...(breaker ? ["breaker"] : stays ? ["sustain", ...(/; heal/.test(k.text) ? ["heal"] : []), ...(/shield/.test(k.text) ? ["shield"] : [])] : k.flags.has("lead") ? [] : ["aid"])]);
  for (const g of b.gear.values()) {
    const type = val(g, "type"), only = val(g, "only"); if ({ engine: "cone", set: "set", epi: "two" }[g.base] !== what || (type && type !== base.identity) || (only && only !== base.element)) continue;
    if ((val(g, "for") ?? "").split(",").some((x) => is.has(x))) out.push(g.id);
  }
  return out;
}
const ROLLS: Record<string, Record<string, number>[]> = {
  crit: [{ cr: 8, cd: 5, atkp: 3 }, { cr: 5, cd: 8, atkp: 3 }, { cr: 10, cd: 6 }, { cr: 4, cd: 12 }], res: [{ rcr: 8, rcd: 5, atkp: 3 }, { rcr: 5, rcd: 8, atkp: 3 }, { rcr: 11, rcd: 5 }],
  breaker: [{ be: 6, atkp: 10 }, { be: 10, atkp: 6 }], aid: [{ er: 6, atkp: 10 }, { er: 10, atkp: 6 }],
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
  const add = (k: string, n: number) => { g[k] = (g[k] ?? 0) + n; };
  add("atkp", NECK); for (const [k, n] of Object.entries(w.rolls)) add(k, n * ROLL[k]!); for (const p of worn) for (const [k, n] of panel(p)) add(k, n);
  const pct = (k: string) => 1 + (g[`${k}p`] ?? 0) / 100, weapon = Number(val(worn[0]!, "atk") ?? 341), own = (k: string) => g[k] ?? 0;
  const stats: Record<string, number> = { atk: (base.atk + weapon) * pct("atk") + FLAT, hp: (base.hp + weapon * 10) * pct("hp") + 1200, def: base.def * pct("def") + 150, imp: 100, am: 100, cr: 5 + own("cr"), cd: 50 + own("cd"), rcr: 5 + own("rcr"), rcd: 50 + own("rcd"), be: own("be"), expl: base.expl + own("expl"), coef: base.coef, er: 100 + own("er"), own: own("own") };
  // The same gear on two people helps the team once: "==" makes it one boost, whoever it comes from. What only helps the wearer stays theirs.
  const mark = (p: Kit, d: { to: string; key: string }) => (["all", "allies", "who"].includes(d.to) || d.to.startsWith("each.") ? `==${p.id}/${d.key}` : `=${p.id}/${d.key}`);
  const on = new Map(kit.on); for (const p of worn) for (const [ev, does] of p.on) on.set(ev, [...(on.get(ev) ?? []), ...does.map((d) => (d.do === "boost" ? { ...d, key: mark(p, d) } : d))]);
  const extra = worn.flatMap((p) => {
    const m = /^(cd|rcd)([\d.]+)$/.exec(val(p, "share") ?? ""), shared = m ? [{ do: "boost", stat: m[1]!, by: () => Number(m[2]), to: `each.${base.element}`, stacks: 1, key: "share" } as unknown as Kit["always"][number]] : [];
    return [...p.always, ...shared].map((a) => ({ ...a, key: mark(p, a) }));
  });
  return { id, kit: { ...kit, on, counters: new Set([...kit.counters, ...worn.flatMap((p) => [...p.counters])]) } as Kit, element: base.element, role: base.role, camp: base.identity, moves: b.moves[id]!, stats, extra };
}

/** Nobody knows beforehand who should fill the gaps, whether the main fighter waits for the opening, and who gets the Tactical Assaults, so every way is played and the best one counts. */
export function play(b: Book, team: string[], lead: number, builds: (id: string) => Build): Report & { way: Way } {
  const f = team.map((id) => dress(b, id, builds(id))); let top: Report & { way: Way } | undefined;
  // Whoever is named first in a team must not matter, so there is one order with helpers first and one with whoever wears the boss down first.
  const rank = (i: number) => (b.kits.get(team[i]!)!.flags.has("breaker") ? 2 : b.kits.get(team[i]!)!.stays ? 1 : 0), others = team.map((_, i) => i).filter((i) => i !== lead).sort((x, y) => rank(x) - rank(y) || (team[x]! < team[y]! ? -1 : 1));
  const go = (way: Way) => { const r = live(GAME, f, lead, UNTIL, way); if (!top || r.total > top.total * (1 + 1e-9)) top = { ...r, way }; };
  for (const order of [others, [...others].reverse()]) for (const share of [0, 0.4, 0.8]) for (const second of share ? others : [lead]) for (const gives of [false, true]) go({ second, share, wait: false, gives, order });
  go({ ...top!.way, wait: true });
  return top!;
}
/** Damage per second. */
export const worth = (r: { total: number }) => r.total / UNTIL;
/** The best way to play a team: everybody who can be the main fighter gets a try. Without one, anybody does. */
export function strongest(b: Book, team: string[], builds: (id: string) => Build) {
  const can = team.filter((id) => b.kits.get(id)!.flags.has("lead"));
  return whose((can.length ? can : team).map((id) => { const at = team.indexOf(id), r = play(b, team, at, builds); return { lead: id, at, ...r, worth: worth(r) }; }));
}
