// Dresses an Endfield team and lets it fight. Gear is the same quality for everybody: level 90, skills at rank 12, a full set of level 70 gear plus one free piece.
import { live, type Fighter, type Report, type Way } from "../core/live.ts";
import { kits, type Kit } from "../core/notation.ts";
import { GAME, UNTIL } from "./rules.ts";

type Four = "str" | "agi" | "int" | "wil";
export type Base = { element: string; role: string; weapon: string; main: Four; sub: Four; atk: number } & Record<Four, number>;
export interface Files { kits: string; gear: string; base: Record<string, Base> }
export interface Build { cone: string; set: string; /** What the gloves, the two kits ("er+er") and the armour give besides attributes. */ four: string; five: string; six: string }
export interface Book { kits: Map<string, Kit>; gear: Map<string, Kit>; base: Files["base"] }
export function open(f: Files): Book {
  return { kits: kits(f.kits), gear: kits(f.gear), base: f.base };
}

/** What one kit gives at its highest. Gloves give 5/6 of it, armour half. */
const PIECE: Record<string, number> = { cr: 10.8, er: 25.7, own: 24, ap: 43.2, skills: 28.8, skill: 43.2, combo: 43.2, ult: 54, basic: 28.8, mainp: 17.3, subp: 21.6, heal: 21.5 };
/** Attributes from four pieces with two attributes each. */
const MAIN = 216, SUB = 143;

const head = (g: Kit) => g.text.split("\n")[0]!, val = (g: Kit, k: string) => new RegExp(` ${k}=(\\S+)`).exec(head(g))?.[1], panel = (g?: Kit) => (g ? [...head(g).matchAll(/ p\.(\w+)=([\d.]+)/g)].map((m) => [m[1]!, Number(m[2])] as [string, number]) : []);

/** Which pieces of one kind somebody may wear. */
export function choices(b: Book, id: string, what: "set" | "cone"): string[] {
  const k = b.kits.get(id)!, base = b.base[id]!, lead = k.flags.has("lead"), heals = k.stays > 0 || /; heal/.test(k.text), out: string[] = [];
  // Helpers who strengthen the team or weaken the enemy, and those who give Skill Points.
  const does = new Set([base.element, ...(/\+(amp|vuln)|; shield/.test(k.text) ? ["aids"] : []), ...(/[; ]sp\+/.test(k.text) ? ["gives"] : []), ...(heals ? ["heal"] : []), ...(/; (lift|knock|crush|breach|vulnerable)/.test(k.text) ? ["physical"] : [])]);
  for (const g of b.gear.values()) {
    const f = (val(g, "for") ?? "").split(","), need = val(g, "need")?.split(","), type = val(g, "type");
    if ((what === "cone") !== (g.base === "engine") || (type && type !== base.weapon) || (need && !need.some((n) => does.has(n)))) continue;
    if (f.includes(lead ? "lead" : "help") || f.includes("help") && !lead || f.includes("heal") && heals || lead && does.has("aids") && g.id === "eternal-xiranite") out.push(g.id);
  }
  return out;
}
/** An ordinary build to begin with. tools/turns.ts looks for better ones. */
export function plain(b: Book, id: string): Build {
  const k = b.kits.get(id)!, lead = k.flags.has("lead"), set = choices(b, id, "set"), cone = choices(b, id, "cone");
  return { cone: cone.at(-1)!, set: (!lead && set.find((s) => s === "frontiers" || s === "eternal-xiranite")) || set[0]!, four: lead ? "own" : "er", five: lead ? "own+own" : "er+er", six: lead ? "own" : "er" };
}
/** What tools/turns.ts may change, one after the other. */
export function tries(b: Book, id: string): Partial<{ [K in keyof Build]: Build[K][] }> {
  const all = ["own", "er", "ap", "skills", "skill", "combo", "ult", "basic", "cr", "mainp"];
  return { cone: choices(b, id, "cone"), set: choices(b, id, "set"), five: ["er+er", ...all.flatMap((x) => (x === "er" ? [] : [`${x}+${x}`, `${x}+er`])), "own+mainp", "ap+mainp", "skills+mainp"], four: all.filter((x) => x !== "mainp"), six: all.filter((x) => x !== "mainp") };
}

const SCHOOLS = ["physical", "heat", "electric", "cryo", "nature"], SORTS = ["skill", "combo", "ult", "basic"];
export function dress(b: Book, id: string, w: Build): Fighter {
  const kit = b.kits.get(id)!, base = b.base[id]!, engine = b.gear.get(w.cone), set = b.gear.get(w.set), g: Record<string, number> = {};
  const add = (k: string, x: number) => { g[k] = (g[k] ?? 0) + x; };
  const five = w.five.split("+"); for (const [k, part] of [[w.four, 5 / 6], [five[0]!, 1], [five[1] ?? five[0]!, 1], [w.six, 0.5]] as [string, number][]) add(k, (PIECE[k] ?? 0) * part);
  for (const p of [engine, set]) for (const [k, x] of panel(p)) add(k === "phys" ? "physical" : k, x);
  const four: Record<string, number> = {}; for (const k of ["str", "agi", "int", "wil"] as const) four[k] = base[k] + (g[k] ?? 0);
  four[base.main]! += MAIN + (g.main ?? 0); four[base.sub]! += SUB; four[base.main]! *= 1 + (g.mainp ?? 0) / 100; four[base.sub]! *= 1 + (g.subp ?? 0) / 100;
  const weapon = Number(engine && val(engine, "atk") || 411), grown = 1 + 0.005 * four[base.main]! + 0.002 * four[base.sub]!;
  const stats: Record<string, number> = { ...four, atk: (base.atk + weapon) * grown, cr: 5 + (g.cr ?? 0), cd: 50, er: 100 + (g.er ?? 0), ap: g.ap ?? 0, imp: 100, adv: g.adv ?? 0, daze: g.daze ?? 0, own: 0 };
  // Everything that only helps one element or one kind of attack.
  const boost = (stat: string, x: number | undefined, on?: string[]) => (x ? [{ stat, by: () => x, to: "self", ...(on ? { on } : {}), key: `gear/${stat}/${on ?? ""}` } as unknown as Kit["always"][number]] : []);
  const mine = [...boost("atk", g.atkp), ...boost("dmg", g.own, [base.element]), ...SCHOOLS.flatMap((e) => boost("dmg", g[e], [e]).map((x) => ({ ...x, key: `weapon/${e}` }))), ...boost("dmg", g.arts, ["arts"]), ...boost("dmg", g.skills, ["skill", "combo", "ult"]), ...SORTS.flatMap((k) => boost("dmg", g[k], [k]))];
  const worn = [engine, set].filter((x): x is Kit => !!x), on = new Map(kit.on);
  for (const p of worn) for (const [ev, does] of p.on) on.set(ev, [...(on.get(ev) ?? []), ...does.map((d) => ("key" in d ? { ...d, key: `=${p.id}/${d.key}` } : d))]);
  return { id, kit: { ...kit, on, counters: new Set([...kit.counters, ...worn.flatMap((p) => [...p.counters])]) } as Kit, element: base.element, role: base.role, camp: "", moves: {}, stats, extra: [...mine, ...worn.flatMap((p) => p.always.map((a, i) => ({ ...a, key: `${p.id}/${i}` })))] };
}

/** Who gets the Skill Points decides a lot, so every way to share them out is played. */
export function play(b: Book, team: string[], lead: number, builds: (id: string) => Build): Report & { way: Way } {
  const f = team.map((id) => dress(b, id, builds(id))); let top: Report & { way: Way } | undefined;
  const go = (more: Partial<Way>) => { const way = { second: 0, share: 0, wait: false, ...more }, r = live(GAME, f, lead, UNTIL, way); if (!top || r.total > top.total) top = { ...r, way }; };
  // Somebody whose combo skill uses up what the main fighter lives on, or breaks the ice they need, may have to hold it back.
  const eats = team.map((_, i) => i).filter((i) => i !== lead && b.kits.get(team[i]!)!.moves.get("combo")!.does.some((d) => d.do === "other" && ["take", "lift", "knock", "crush", "breach", "vulnerable"].includes(d.what)));
  for (const quiet of [-1, ...eats]) for (let m = 1; m < 1 << team.length; m++) go({ spend: team.map((_, i) => i).filter((i) => m >> i & 1), quiet });
  go({ ...top!.way, wait: true });
  return top!;
}
/** Damage per second. */
export const worth = (r: { total: number }) => r.total / UNTIL;
/** The best way to play a team: everybody who can be the main fighter gets a try as the one you control. They only count as the main fighter if nobody does more. Without one, anybody does. */
export function strongest(b: Book, team: string[], builds: (id: string) => Build) {
  const can = team.filter((id) => b.kits.get(id)!.flags.has("lead")), all = (can.length ? can : team).map((id) => { const at = team.indexOf(id), r = play(b, team, at, builds); return { lead: id, ...r, worth: worth(r), first: r.by[at]! >= Math.max(...r.by) }; });
  return (all.some((x) => x.first) ? all.filter((x) => x.first) : all).reduce((a, x) => (x.worth > a.worth ? x : a));
}
