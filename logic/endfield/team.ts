// Dresses an Endfield team and lets it fight. Gear is the same quality for everybody: level 90, skills at rank 12, and real pieces of level 70, fully improved: three of one set and a free one.
import { live, type Fighter, type Way } from "../core/live.ts";
import { kits, type Kit } from "../core/notation.ts";
import { climb, often, other, type Shown } from "../core/ways.ts";
import { GAME, UNTIL } from "./rules.ts";

type Four = "str" | "agi" | "int" | "wil";
export type Base = { element: string; role: string; weapon: string; main: Four; sub: Four; atk: number; /** Attributes that raise attack besides the usual two, and by how much a point. */ also?: Partial<Record<Four, number>> } & Record<Four, number>;
export interface Files { kits: string; gear: string; base: Record<string, Base> }
export interface Build { cone: string; /** The set three pieces belong to. */ set: string; /** Gloves, armour and two kits, by name. */ wear: string; others?: [set: string, less: number, wear?: string][]; /** More of something, only to find out what it would bring. */ more?: Record<string, number> }
export interface Book { kits: Map<string, Kit>; gear: Map<string, Kit>; base: Files["base"] }
export function open(f: Files): Book {
  return { kits: kits(f.kits), gear: kits(f.gear), base: f.base };
}

const head = (g: Kit) => g.text.split("\n")[0]!, val = (g: Kit, k: string) => new RegExp(` ${k}=(\\S+)`).exec(head(g))?.[1], panel = (g?: Kit) => (g ? [...head(g).matchAll(/ p\.(\w+)=([\d.]+)/g)].map((m) => [m[1]!, Number(m[2])] as [string, number]) : []);

/** Which pieces of one kind somebody may wear. */
export function choices(b: Book, id: string, what: "set" | "cone"): string[] {
  const k = b.kits.get(id)!, base = b.base[id]!, lead = k.flags.has("lead"), heals = k.stays > 0 || /; heal/.test(k.text), out: string[] = [];
  // Helpers who strengthen the team or weaken the enemy, and those who give Skill Points.
  const does = new Set([base.element, ...(/\+(amp|vuln)|; shield/.test(k.text) ? ["aids"] : []), ...(/[; ]sp\+/.test(k.text) ? ["gives"] : []), ...(heals ? ["heal"] : []), ...(/; (lift|knock|crush|breach|vulnerable)/.test(k.text) ? ["physical"] : [])]);
  for (const g of b.gear.values()) {
    if (g.base === "piece") continue;
    const f = (val(g, "for") ?? "").split(","), need = val(g, "need")?.split(","), type = val(g, "type"), only = val(g, "only");
    // A weapon made for one character is for them alone.
    if (only) { if (only === id && what === "cone") out.push(g.id); continue; }
    if ((what === "cone") !== (g.base === "engine") || (type && type !== base.weapon) || (need && !need.some((n) => does.has(n)))) continue;
    if (f.includes(lead ? "lead" : "help") || f.includes("help") && !lead || f.includes("heal") && heals || lead && does.has("aids") && g.id === "eternal-xiranite") out.push(g.id);
  }
  return out;
}
type Slot = "gloves" | "armor" | "kit";
interface Piece { id: string; set: string; slot: Slot; gives: [string, number][] }
const shelf = new WeakMap<Book["gear"], Piece[]>();
/** Gear comes as it is in the game: every piece has its own fixed attributes and one thing it raises. */
function pieces(b: Book): Piece[] {
  let l = shelf.get(b.gear);
  if (!l) shelf.set(b.gear, l = [...b.gear.values()].filter((g) => g.base === "piece").map((g) => ({ id: g.id, set: val(g, "set")!, slot: val(g, "slot") as Slot, gives: panel(g) })));
  return l;
}
/** The most promising ways to wear three pieces of a set and one of any kind, by what one more of everything is worth. Among them some with none, one and two pieces for Ultimate energy, because energy only helps when it is enough for one more Ultimate. */
function outfits(b: Book, id: string, set: string, worth: (stat: string) => number, many: number): string[] {
  const base = b.base[id]!, uses = new Set<string>([base.main, base.sub, ...Object.keys(base.also ?? {})]), all = pieces(b).map((p) => ({ ...p, er: +p.gives.some(([k]) => k === "er"), v: p.gives.reduce((x, [k, n]) => x + n * worth(k), 0) }));
  const any = (s: Slot) => all.filter((p) => p.slot === s && (p.set === set || p.gives.some(([k]) => uses.has(k)))), own = (s: Slot) => all.filter((p) => p.slot === s && p.set === set), found = new Map<string, [v: number, er: number]>();
  const put = (g: typeof all[0], a: typeof all[0], k: typeof all[0], q: typeof all[0]) => { const w = [g, a, k, q], name = [g.id, a.id, ...[k.id, q.id].sort()].join("+"); if (!found.has(name)) found.set(name, [w.reduce((x, p) => x + p.v, 0), w.reduce((x, p) => x + p.er, 0)]); };
  const g = own("gloves"), a = own("armor"), k = own("kit"), two = k.flatMap((x, i) => k.slice(i).map((y) => [x, y] as const));
  for (const [x, y] of two) { for (const p of any("gloves")) for (const q of a) put(p, q, x, y); for (const p of g) for (const q of any("armor")) put(p, q, x, y); }
  for (const p of g) for (const q of a) for (const x of k) for (const y of any("kit")) put(p, q, x, y);
  const list = [...found].sort((x, y) => y[1][0] - x[1][0]);
  return [...new Set([...list.slice(0, many), ...[0, 1, 2].flatMap((n) => list.filter(([, [, er]]) => er === n).slice(0, Math.ceil(many / 4)))].map(([x]) => x))];
}
/** Roughly what a point of something is worth in % of damage, before anything has been played. */
const rough = (b: Book, id: string) => (k: string) => { const base = b.base[id]!, lead = b.kits.get(id)!.flags.has("lead"); return k === base.main ? 0.15 : k === base.sub ? 0.06 : k === base.element || k === "phys" && base.element === "physical" ? 0.6 : ({ cr: 0.5, skills: 0.4, skill: 0.2, combo: 0.15, ult: 0.12, basic: 0.15, mainp: 0.6, subp: 0.15, ap: 0.05, er: lead ? 0.1 : 0.4, down: 0.15 } as Record<string, number>)[k] ?? 0; };
/** The best pieces for somebody's weapon and set: first how much a little more of everything brings, then the most promising outfits are really played. `quick` plays the team the way that was best so far, `value` tries every way. */
export function refine(b: Book, id: string, w: Build, value: (w: Build) => number, quick = value, many = 12): Build {
  const now = { ...w, wear: w.wear && three(b, w) ? w.wear : outfits(b, id, w.set, rough(b, id), 1)[0]! }, had = quick(now), base = b.base[id]!, steps: Record<string, number> = { cr: 13.5, er: 32, ap: 53.8, skills: 35.9, skill: 53.8, combo: 53.8, ult: 67.3, basic: 35.9, mainp: 26.9, subp: 26.9, down: 53.8, [base.element === "physical" ? "phys" : base.element]: 29.9 };
  for (const k of new Set([base.main, base.sub, ...Object.keys(base.also ?? {})])) steps[k] = 60;
  const gain = Object.fromEntries(Object.entries(steps).map(([k, n]) => [k, Math.log(quick({ ...now, more: { [k]: n } }) / had) / n]));
  const list = [now, ...outfits(b, id, w.set, (k) => gain[k] ?? 0, many).map((wear) => ({ ...w, wear }))].map((x, i) => [x, i ? quick(x) : had] as const).sort((x, y) => y[1] - x[1]).slice(0, 3);
  return list.map(([x]) => [x, value(x)] as const).reduce((a, x) => (x[1] > a[1] ? x : a))[0];
}
/** Whether three pieces really belong to the set. */
const three = (b: Book, w: Build) => w.wear.split("+").filter((x) => { const g = b.gear.get(x); return g && val(g, "set") === w.set; }).length >= 3;

/** An ordinary build to begin with. tools/turns.ts looks for better ones. */
export function plain(b: Book, id: string): Build {
  const k = b.kits.get(id)!, lead = k.flags.has("lead"), sets = choices(b, id, "set"), cone = choices(b, id, "cone"), set = (!lead && sets.find((s) => s === "frontiers" || s === "eternal-xiranite")) || sets[0]!;
  // Their own weapon, or else the first that raises what their attack grows with.
  const good = (x: string) => { const g = b.gear.get(x)!; return panel(g).some(([p]) => p === "main" || p === b.base[id]!.main); };
  return { cone: cone.find((x) => val(b.gear.get(x)!, "only")) ?? cone.find(good) ?? cone[0]!, set, wear: outfits(b, id, set, rough(b, id), 1)[0]! };
}
/** What tools/turns.ts may change, one after the other. For every set it looks for the best pieces with refine(). */
export function tries(b: Book, id: string): Partial<{ [K in keyof Build]: Build[K][] }> {
  return { cone: choices(b, id, "cone"), set: choices(b, id, "set") };
}

const SCHOOLS = ["physical", "heat", "electric", "cryo", "nature"], SORTS = ["skill", "combo", "ult", "basic"];
export function dress(b: Book, id: string, w: Build): Fighter {
  const kit = b.kits.get(id)!, base = b.base[id]!, engine = b.gear.get(w.cone), set = three(b, w) ? b.gear.get(w.set) : undefined, g: Record<string, number> = { ...w.more };
  const add = (k: string, x: number) => { g[k] = (g[k] ?? 0) + x; };
  for (const p of [engine, set, ...w.wear.split("+").map((x) => b.gear.get(x))]) for (const [k, x] of panel(p)) add(k, x);
  if (g.phys) { g.physical = (g.physical ?? 0) + g.phys; }
  const four: Record<string, number> = {}; for (const k of ["str", "agi", "int", "wil"] as const) four[k] = base[k] + (g[k] ?? 0);
  four[base.main]! += g.main ?? 0; four[base.main]! *= 1 + (g.mainp ?? 0) / 100; four[base.sub]! *= 1 + (g.subp ?? 0) / 100;
  const weapon = Number(engine && val(engine, "atk") || 411), grown = Object.entries(base.also ?? {}).reduce((x, [k, by]) => x + by * four[k]!, 1 + 0.005 * four[base.main]! + 0.002 * four[base.sub]!);
  const stats: Record<string, number> = { ...four, atk: (base.atk + weapon) * grown, cr: 5 + (g.cr ?? 0), cd: 50, er: 100 + (g.er ?? 0), ap: g.ap ?? 0, imp: 100, adv: g.adv ?? 0, daze: g.daze ?? 0, own: 0 };
  // Everything that only helps one element or one kind of attack.
  const boost = (stat: string, x: number | undefined, on?: string[]) => (x ? [{ stat, by: () => x, to: "self", ...(on ? { on } : {}), key: `gear/${stat}/${on ?? ""}` } as unknown as Kit["always"][number]] : []);
  const mine = [...boost("atk", g.atkp), ...SCHOOLS.flatMap((e) => boost("dmg", g[e], [e]).map((x) => ({ ...x, key: `weapon/${e}` }))), ...boost("dmg", g.arts, ["arts"]), ...boost("dmg", g.skills, ["skill", "combo", "ult"]), ...SORTS.flatMap((k) => boost("dmg", g[k], [k])), ...boost("dmg", g.down).map((x) => ({ ...x, by: (e: { get(n: string): number }) => g.down! * e.get("open") }))];
  const worn = [engine, set].filter((x): x is Kit => !!x), on = new Map(kit.on);
  for (const p of worn) for (const [ev, does] of p.on) on.set(ev, [...(on.get(ev) ?? []), ...does.map((d) => ("key" in d ? { ...d, key: `=${p.id}/${d.key}` } : d))]);
  return { id, kit: { ...kit, on, counters: new Set([...kit.counters, ...worn.flatMap((p) => [...p.counters])]) } as Kit, element: base.element, role: base.role, camp: "", moves: {}, stats, extra: [...mine, ...worn.flatMap((p) => p.always.map((a, i) => ({ ...a, key: `${p.id}/${i}` })))] };
}

/** What can be done differently, one thing at a time: who spends Skill Points, who holds back their combo skill, how much is piled up before somebody uses it, whose abilities go first, and what is saved for when the enemy is staggered. */
function near(w: Way, size: number, eats: number[], patient: boolean): Way[] {
  const spend = w.spend!;
  return [
    ...Array.from({ length: size }, (_, i) => (spend.includes(i) ? spend.filter((x) => x !== i) : [...spend, i].sort())).filter((x) => x.length).map((x) => ({ ...w, spend: x })),
    ...[-1, ...eats].filter((x) => x !== w.quiet).map((quiet) => ({ ...w, quiet })), ...(patient ? [undefined, 1, 3, 4].filter((x) => x !== w.need).map((x) => other(w, "need", x)) : []),
    other(w, "first", w.first ? undefined : true), ...([undefined, 1, 2] as const).filter((x) => x !== w.save).map((x) => other(w, "save", x)), { ...w, wait: !w.wait },
  ];
}
/** Who gets the Skill Points decides a lot, so every way to share them out is played. With `starts` the best ones are improved step by step as well. */
export function play(b: Book, team: string[], lead: number, builds: (id: string) => Build, only?: Way, starts = 0): Shown {
  const f = team.map((id) => dress(b, id, builds(id))), mean = (way: Way) => often(GAME, f, lead, UNTIL, way); if (only) return often(GAME, f, lead, UNTIL, only, [1.02, 1.07]); let top: Shown | undefined; const ways: [number, Way][] = [];
  const go = (more: Partial<Way>) => { const way = { second: 0, share: 0, wait: false, ...more }, r = live(GAME, f, lead, UNTIL, way); ways.push([r.steady, way]); if (!top || r.steady > top.steady) top = { ...r, way }; };
  // Somebody whose combo skill uses up what the main fighter lives on, or breaks the ice they need, may have to hold it back.
  const eats = team.map((_, i) => i).filter((i) => i !== lead && b.kits.get(team[i]!)!.moves.get("combo")!.does.some((d) => d.do === "other" && ["take", "lift", "knock", "crush", "breach", "vulnerable"].includes(d.what)));
  for (const quiet of [-1, ...eats]) for (let m = 1; m < 1 << team.length; m++) go({ spend: team.map((_, i) => i).filter((i) => m >> i & 1), quiet });
  // Whoever uses up what the others put on the enemy does more with four stacks than with two, and takes them from somebody else.
  const patient = f.some((x) => x.kit.patient), best = (n: number) => ways.sort((x, y) => y[0] - x[0]).slice(0, n).map((x) => x[1]);
  if (patient) for (const way of best(4)) for (const need of [1, 3, 4]) go({ ...way, need });
  for (const way of best(4)) go({ ...way, first: true });
  // Saving up for the moment the enemy is staggered, as most rotations in guides do.
  for (const way of best(4)) for (const save of [1, 2] as const) go({ ...way, save });
  go({ ...top!.way, wait: true });
  const four = best(4).map(mean).sort((x, y) => y.steady - x.steady); return starts ? climb(four.slice(0, starts).map((x) => x.way), (w) => near(w, team.length, eats, patient), mean) : four[0]!;
}
/** The same team once more, played the same way, in other gear. */
export const again = (b: Book, team: string[], builds: (id: string) => Build, lead: number, like: { way: Way }): Shown => play(b, team, lead, builds, like.way);
/** Damage per second, whatever the length of the fight. */
export const worth = (r: { steady: number }) => r.steady;
/** The best way to play a team: everybody who can be the main fighter gets a try as the one you control, and the strongest counts. All four fight at once, so the team belongs to whoever deals the most in it, controlled or not. If two deal about the same it is the one you control. */
export function strongest(b: Book, team: string[], builds: (id: string) => Build, thorough = false) {
  const can = team.filter((id) => b.kits.get(id)!.flags.has("lead")), some = can.length ? can : team;
  const top = some.map((id) => { const at = team.indexOf(id), r = play(b, team, at, builds, undefined, thorough ? 2 : 0); return { at, ...r, worth: worth(r) }; }).reduce((a, x) => (x.worth > a.worth ? x : a)), deals = (id: string) => top.by[team.indexOf(id)]!;
  const most = some.reduce((a, x) => (deals(x) > deals(a) ? x : a)), front = team[top.at]!;
  return { ...top, lead: some.includes(front) && deals(front) >= deals(most) * 0.9 ? front : most };
}
