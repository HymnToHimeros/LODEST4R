// Dresses a Zenless team and lets it fight. Gear is the same quality for everybody: level 60, their own W-Engine, the same number of good rolls.
import { live, type Attack, type Fighter, type Report, type Way } from "../core/live.ts";
import { spread, whose, type Worn } from "../core/dress.ts";
import { kits, type Kit } from "../core/notation.ts";
import { GAME, UNTIL } from "./rules.ts";

export interface Base { element: string; role: string; camp: string; rank: number; atk: number; hp: number; def: number; imp: number; am: number; ap: number; cr: number; cd: number; er: number; pen: number; /** % on top that the core skill gives. */ hpp?: number; atkp?: number }
export interface Files { kits: string; gear: string; base: Record<string, Base>; moves: Record<string, Record<string, Attack>> }
export interface Build extends Worn { cone: string; two: string; four: string; five: string; six: string; /** Good rolls by stat. */ rolls: Record<string, number> }
export interface Book { kits: Map<string, Kit>; gear: Map<string, Kit>; base: Files["base"]; moves: Files["moves"] }
/** A kit only writes down what is special: an attack without a line of its own is the plain one from the game's list. */
const PLAIN = kits(`# plain x\n${["basic", "chain", "ult", "assist", "counter"].map((m) => `${m}: @${m}`).join("\n")}`).get("plain")!.moves;
export function open(f: Files): Book {
  const all = kits(f.kits); for (const [id, k] of all) for (const [name, m] of PLAIN) if (!k.moves.has(name) && f.moves[id]?.[name]) k.moves.set(name, m);
  return { kits: all, gear: kits(f.gear), base: f.base, moves: f.moves };
}

/** What the main stats of discs 4, 5 and 6 give at their highest. */
const MAIN: Record<string, [stat: string, n: number]> = { cr: ["cr", 24], cd: ["cd", 48], atk: ["atkp", 30], hp: ["hpp", 30], def: ["defp", 48], ap: ["ap", 92], own: ["own", 30], pen: ["pen", 24], am: ["amp", 30], imp: ["impp", 18], er: ["erp", 60] };
/** What one good roll gives. */
const ROLL: Record<string, number> = { cr: 2.4, cd: 4.8, atkp: 3, hpp: 3, defp: 4.8, ap: 9 };
export const ROLLS = 24;

const head = (g: Kit) => g.text.split("\n")[0]!, val = (g: Kit, k: string) => new RegExp(` ${k}=(\\S+)`).exec(head(g))?.[1], panel = (g?: Kit) => (g ? [...head(g).matchAll(/ p\.(\w+)=([\d.]+)/g)].map((m) => [m[1]!, Number(m[2])] as [string, number]) : []);
export const grows = (k: Kit) => (k.flags.has("hp") ? "hp" : k.flags.has("sharp") || k.flags.has("def") ? "def" : "atk");
const kind = (k: Kit) => (k.flags.has("sharp") ? "sharp" : k.flags.has("sheer") ? "sheer" : k.flags.has("ano") ? "ano" : "crit");

/** Which pieces of one kind somebody may wear. */
export function choices(b: Book, id: string, what: "set" | "cone"): string[] {
  const k = b.kits.get(id)!, base = b.base[id]!, lead = k.flags.has("lead"), out: string[] = [];
  // Whoever has a W-Engine of their own wears it.
  if (what === "cone") { const own = [...b.gear.values()].find((g) => val(g, "only")?.split(",").includes(id)); if (own) return [own.id]; }
  for (const g of b.gear.values()) {
    const f = (val(g, "for") ?? "").split(","), el = val(g, "el"); if ((what === "cone") !== (g.base === "engine") || (el && el !== base.element) || val(g, "only")) continue;
    if (what === "cone" ? f.includes(base.role) : lead ? f.includes(kind(k)) || (k.flags.has("sheer") || k.flags.has("sharp")) && f.includes("crit") && ["woodpecker", "branch", "puffer"].includes(g.id) || f.includes("after") && k.flags.has("after")
      : f.includes("help") || f.includes(base.role) || f.includes("shield") && /shield/.test(k.text) || f.includes("anohelp") && k.flags.has("ano")) out.push(g.id);
  }
  return out;
}
/** Two pieces that anybody of this kind can use. */
const twos = (k: Kit) => (kind(k) === "sharp" ? ["rose", "woodpecker", "branch"] : kind(k) === "sheer" ? ["yunkui", "woodpecker", "branch"] : k.flags.has("ano") ? ["freedom", "phaethon", "hormone"] : k.flags.has("lead") ? ["woodpecker", "branch", "puffer", "hormone"] : ["swing", "hormone", "shockstar", "bunny", ...(k.flags.has("crit") ? ["woodpecker"] : []), ...(k.flags.has("am") ? ["phaethon"] : [])]);

/** An ordinary build to begin with. tools/turns.ts looks for better ones. */
export function plain(b: Book, id: string): Build {
  const k = b.kits.get(id)!, role = b.base[id]!.role, main = grows(k), pct = `${main}p`, cone = choices(b, id, "cone")[0] ?? "", set = choices(b, id, "set")[0] ?? "", two = twos(k).find((x) => x !== set)!;
  if (k.flags.has("ano")) return { cone, set, two, four: "ap", five: "own", six: k.flags.has("lead") ? "am" : k.flags.has("er") ? "er" : "am", rolls: { ap: 12, atkp: 12 } };
  if (k.flags.has("lead")) return { cone, set, two, four: "cr", five: main === "atk" ? "own" : main, six: main, rolls: { cr: 12, cd: 9, [pct]: 3 } };
  const four = k.flags.has("crit") ? "cr" : k.flags.has("cr") ? "cr" : main, five = k.flags.has("pen") ? "pen" : main, six = k.flags.has("am") ? "am" : role === "stun" ? "imp" : k.flags.has("hp") || k.flags.has("atk") ? main : "er";
  return { cone, set, two, four, five, six, rolls: k.flags.has("crit") ? { cr: 14, cd: 6, [pct]: 4 } : { [pct]: 16, cr: 8 } };
}
/** What tools/turns.ts may change, one after the other. */
export function tries(b: Book, id: string): Partial<{ [K in keyof Build]: Build[K][] }> {
  const k = b.kits.get(id)!, main = grows(k), pct = `${main}p`, lead = k.flags.has("lead"), role = b.base[id]!.role, base = { cone: choices(b, id, "cone"), set: choices(b, id, "set"), two: twos(k) };
  if (k.flags.has("ano")) return { ...base, five: ["own", "pen", "atk"], six: ["am", "atk", "er"], rolls: [{ ap: 12, atkp: 12 }, { ap: 16, atkp: 8 }, { ap: 9, atkp: 9, cr: 6 }] };
  if (lead) return { ...base, four: ["cr", "cd"], five: [...new Set(["own", main, ...(kind(k) === "crit" ? ["pen"] : [])])], six: [...new Set([main, ...(k.flags.has("er") ? ["er"] : [])])], rolls: [{ cr: 12, cd: 9, [pct]: 3 }, { cr: 8, cd: 13, [pct]: 3 }, { cr: 5, cd: 15, [pct]: 4 }, { cr: 14, cd: 8, [pct]: 2 }, { cr: 3, cd: 15, [pct]: 6 }] };
  return { ...base, ...(k.flags.has("crit") ? { four: ["cr", "cd"], rolls: [{ cr: 14, cd: 6, [pct]: 4 }, { cr: 14, [pct]: 10 }] } : { rolls: [{ [pct]: 16, cr: 8 }, { [pct]: 10, cr: 7, cd: 7 }] }), six: [...new Set([...(role === "stun" ? ["imp"] : []), main, "er", ...(k.flags.has("am") ? ["am"] : [])])] };
}

/** What gear gives to others helps the team once, however many wear it. */
const named = (p: Kit, to: string, key: string) => `${to === "self" ? "" : "=="}${p.id}/${key}`;

/** How many copies of somebody count: all six of the lower rank, and two of the agents everybody gets over time without trying. */
export const copies = (b: Book, id: string) => (b.base[id]!.rank === 4 ? 6 : b.kits.get(id)!.flags.has("standard") ? 2 : 0);

export function dress(b: Book, id: string, w: Build): Fighter {
  const kit = b.kits.get(id)!, base = b.base[id]!, engine = b.gear.get(w.cone), set = b.gear.get(w.set), g: Record<string, number> = {};
  const add = (k: string, n: number) => { g[k] = (g[k] ?? 0) + n; };
  for (const x of [w.four, w.five, w.six]) add(...MAIN[x]!);
  for (const [k, n] of Object.entries(w.rolls)) add(k, n * ROLL[k]!);
  for (const p of [engine, set, w.two === w.set ? undefined : b.gear.get(w.two)]) for (const [k, n] of panel(p)) add(k, n);
  const pct = (k: string, more = 0) => 1 + ((g[`${k}p`] ?? 0) + more) / 100, main = base.role === "armorer" ? "def" : "atk", weapon = Number(engine && val(engine, "atk") || 594);
  const stats: Record<string, number> = {
    // Armorers' W-Engines carry DEF where the others carry ATK.
    atk: (base.atk + (main === "atk" ? weapon : 0)) * pct("atk", base.atkp) + 316 + 38, hp: base.hp * pct("hp", base.hpp) + 2200 + 112, def: (base.def + (main === "def" ? weapon : 0)) * pct("def") + 184 + 15,
    imp: base.imp * pct("imp"), am: base.am * pct("am"), ap: base.ap + (g.ap ?? 0), cr: base.cr + (g.cr ?? 0), cd: base.cd + (g.cd ?? 0), er: (base.er || 2) * pct("er"), pen: base.pen + (g.pen ?? 0), own: g.own ?? 0, daze: g.daze ?? 0, copies: copies(b, id),
  };
  const on = new Map(kit.on), worn = [engine, set].filter((x): x is Kit => !!x); for (const p of worn) for (const [ev, does] of p.on) on.set(ev, [...(on.get(ev) ?? []), ...does.map((d) => (d.do === "boost" ? { ...d, key: named(p, d.to, d.key) } : d))]);
  return { id, kit: { ...kit, on, counters: new Set([...kit.counters, ...worn.flatMap((p) => [...p.counters])]), rules: worn.flatMap((p) => [...p.on]) } as Kit, element: base.element, role: base.role, camp: base.camp, moves: b.moves[id]!, stats, extra: worn.flatMap((p) => p.always.map((a, i) => ({ ...a, key: named(p, a.to, String(i)) }))) };
}

/** Nobody knows beforehand who should share the front and how long, so every way is played and the best one counts. */
const SHARES = [0, 0.3, 0.6];
export function play(b: Book, team: string[], lead: number, builds: (id: string) => Build): Report & { way: Way } {
  const f = team.map((id) => dress(b, id, builds(id))); let top: (Report & { way: Way }) | undefined;
  const go = (way: Way) => { const r = live(GAME, f, lead, UNTIL, way); if (!top || r.steady > top.steady) top = { ...r, way }; };
  for (const wait of [false, true]) for (const share of SHARES) for (const second of share ? team.map((_, i) => i).filter((i) => i !== lead) : [0]) go({ second, share, wait });
  go({ ...top!.way, first: true });
  return top!;
}
/** The same team once more, played the same way, in other gear. */
export const again = (b: Book, team: string[], builds: (id: string) => Build, lead: number, like: { way: Way }): Report & { way: Way } => ({ ...live(GAME, team.map((id) => dress(b, id, builds(id))), lead, UNTIL, like.way), way: like.way });
/** Damage per second. */
export const worth = (r: { steady: number }) => r.steady;
/** The best way to play a team: everybody who can be the main fighter gets a try. Without one, anybody does. */
export function strongest(b: Book, team: string[], builds: (id: string) => Build) {
  const can = team.filter((id) => b.kits.get(id)!.flags.has("lead")), wear = spread(b.gear, team, builds);
  return whose((can.length ? can : team).map((id) => { const at = team.indexOf(id), r = play(b, team, at, wear); return { lead: id, at, ...r, worth: worth(r) }; }));
}
