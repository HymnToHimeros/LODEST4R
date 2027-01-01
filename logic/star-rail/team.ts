// Dresses a Star Rail team and lets it fight. Gear is the same quality for everybody: level 80, 4-star Light Cones, the same number of good rolls.
import type { Worn } from "../core/dress.ts";
import { fight, type Base, type Member, type Result } from "../core/fight.ts";
import { kits, type Kit } from "../core/notation.ts";
import { GAME, UNTIL } from "./rules.ts";

export interface Files { kits: string; gear: string; base: Record<string, Base>; cones: Record<string, [hp: number, atk: number, def: number]> }
export interface Build extends Worn { cone: string; ring: string; body: string; feet: string; sphere: string; rope: string; /** Good rolls by stat. */ rolls: Record<string, number> }
export interface Book { kits: Map<string, Kit>; gear: Map<string, Kit>; base: Files["base"]; cones: Files["cones"] }
export const open = (f: Files): Book => ({ kits: kits(f.kits), gear: kits(f.gear), base: f.base, cones: f.cones });

/** What a main stat gives at its highest. */
const MAIN: Record<string, number> = { cr: 32.4, cd: 64.8, atk: 43.2, hp: 43.2, def: 54, ehr: 43.2, be: 64.8, err: 19.4, spdf: 25, own: 38.8 };
/** What one average good roll gives. */
const ROLL: Record<string, number> = { cr: 2.92, cd: 5.83, atk: 3.89, hp: 3.89, def: 4.86, spdf: 2.3, ehr: 3.89, be: 5.83 };
/** Good rolls each character gets. */
export const ROLLS = 24;

const wants = (k: Kit, name: string) => (k.flags.has(name) || k.moves.size === 0 ? true : false);
export const grows = (k: Kit) => (wants(k, "hp") ? "hp" : wants(k, "def") ? "def" : "atk");

function forWhom(g: Kit) { return (/for=(\S+)/.exec(g.text)?.[1] ?? "").split(","); }
/** Which pieces of one kind somebody may wear. */
export function choices(b: Book, id: string, kind: "set" | "ring" | "cone"): string[] {
  const k = b.kits.get(id)!, base = b.base[id]!, helps = !k.flags.has("lead"), out: string[] = [];
  for (const g of b.gear.values()) {
    const f = forWhom(g), cone = /cone=(\d+)/.test(g.text), head = g.text.split("\n")[0]!;
    if (kind === "cone" ? !cone : cone || !head.includes(` ${kind} `)) continue;
    if (kind === "cone") { if (!f.includes(base.path)) continue; if (f.includes("break") && !k.flags.has("break")) continue; if (f.includes("helpbreak") && !k.flags.has("be")) continue; out.push(g.id); continue; }
    const el = /el=(\S+)/.exec(head)?.[1], path = /path=(\S+)/.exec(head)?.[1]; if ((el && el !== base.element) || (path && path !== base.path)) continue;
    const ok = k.stays ? f.includes("stay") || f.includes(["aventurine", "gepard", "march-7th", "trailblazer-preservation", "dan-heng-permansor-terrae"].includes(id) ? "shield" : "heal")
      : helps ? f.includes("help") || f.includes("help1") || (f.includes("helpbreak") && k.flags.has("be")) || (f.includes("joy") && k.flags.has("joy"))
      : f.some((x) => k.flags.has(x)) || (f.includes("crit") && !k.flags.has("break") && !k.flags.has("dot") && !k.flags.has("def"));
    if (ok) out.push(g.id);
  }
  return out;
}

/** An ordinary build to begin with. tools/turns.ts looks for better ones. */
export function plain(b: Book, id: string): Build {
  const k = b.kits.get(id)!, main = grows(k), lead = k.flags.has("lead"), cone = choices(b, id, "cone")[0] ?? "", set = choices(b, id, "set")[0] ?? "", ring = choices(b, id, "ring")[0] ?? "";
  if (lead && k.flags.has("break")) return { cone, set, ring, body: main, feet: "spdf", sphere: main, rope: "be", rolls: { be: 12, spdf: 8, atk: 4 } };
  if (lead && k.flags.has("dot")) return { cone, set, ring, body: "ehr", feet: "spdf", sphere: "own", rope: main, rolls: { atk: 12, spdf: 6, ehr: 6 } };
  if (lead) return { cone, set, ring, body: "cd", feet: k.flags.has("spd") ? "spdf" : main, sphere: "own", rope: main, rolls: { cr: 11, cd: 9, [main]: 4 } };
  const body = k.flags.has("cd") ? "cd" : k.flags.has("ehr") ? "ehr" : main, rope = k.flags.has("be") ? "be" : k.energy.counter || !k.energy.max ? main : "err";
  return { cone, set, ring, body, feet: "spdf", sphere: main, rope, rolls: { spdf: 12, [k.flags.has("cd") ? "cd" : k.flags.has("be") ? "be" : k.flags.has("ehr") ? "ehr" : main]: 12 } };
}

/** Good rolls worth trying, by what somebody grows with. */
function rollings(main: string, lead: boolean, first: Build): Record<string, number>[] {
  if (!lead) return [first.rolls, { cr: 6, cd: 6, spdf: 12 }, { cr: 11, cd: 9, spdf: 4 }];
  if (first.rolls.be) return [first.rolls, { be: 16, spdf: 8 }, { be: 10, spdf: 12, atk: 2 }];
  if (first.rolls.ehr) return [first.rolls, { atk: 14, spdf: 10 }, { atk: 10, ehr: 10, spdf: 4 }];
  return [{ cr: 11, cd: 9, [main]: 4 }, { cr: 8, cd: 12, [main]: 4 }, { cr: 5, cd: 13, [main]: 6 }, { cr: 13, cd: 9, [main]: 2 }, { cr: 9, cd: 8, spdf: 7 }, { cr: 6, cd: 10, spdf: 8 }, { cr: 6, cd: 6, spdf: 12 }];
}
/** What tools/turns.ts may change, one after the other. */
export function tries(b: Book, id: string): { [K in keyof Build]?: Build[K][] } {
  const k = b.kits.get(id)!, lead = k.flags.has("lead"), hits = lead || k.flags.has("crit") && !k.stays, first = plain(b, id), main = grows(k);
  return {
    cone: choices(b, id, "cone"), set: choices(b, id, "set"), ring: choices(b, id, "ring"),
    ...(!lead && hits ? { body: ["cr", "cd", main, first.body] } : lead ? { body: first.rolls.cr ? ["cr", "cd", main] : [first.body, main], feet: ["spdf", main], sphere: ["own", main], rope: first.rolls.be ? ["be", main] : k.energy.counter || !k.energy.max ? [main] : [main, "err"] } : {}), rolls: hits ? rollings(main, lead, first) : [first.rolls],
  };
}

export function dress(b: Book, id: string, w: Build, same: boolean): Member {
  const kit = b.kits.get(id)!, base = b.base[id]!, g: Record<string, number> = { atkf: 352 + 60, hpf: 705 + 120, deff: 60 };
  const add = (k: string, n: number) => { g[k] = (g[k] ?? 0) + n; };
  for (const x of [w.body, w.feet, w.sphere, w.rope]) add(x, MAIN[x]!);
  for (const [k, n] of Object.entries(w.rolls)) add(k, n * ROLL[k]!);
  const pieces = [w.cone, w.set, w.ring].map((x) => b.gear.get(x)).filter((x): x is Kit => !!x), number = /cone=(\d+)/.exec(b.gear.get(w.cone)?.text ?? "")?.[1], c = b.cones[number ?? "21000"] ?? [953, 423, 397];
  // Rules of the gear that react to something are hung onto the wearer's own.
  const on = new Map(kit.on); for (const p of pieces) for (const [ev, does] of p.on) on.set(ev, [...(on.get(ev) ?? []), ...does]);
  const summons = kit.text.includes("clock ") || kit.text.includes("as=memo") ? 1 : 0;
  const extra = pieces.flatMap((p) => p.always.map((a, i) => ({ ...a, key: `${p.id}/${i}` })));
  return { kit: { ...kit, on, counters: new Set([...kit.counters, "summons", "samepath"]) }, base: { ...base, hp: base.hp + c[0], atk: base.atk + c[1], def: base.def + c[2] }, gear: g, extra, given: { summons, samepath: +same } };
}

/** Skill Points the helpers could leave for others. */
export const LEAVE = [0, 1, 3, 5];

/** How fast somebody is before the fight moves anything. */
function pace(b: Book, id: string, w: Build): number {
  const x = b.base[id]!, sets = [w.cone, w.set, w.ring].reduce((a, g) => a + [...(b.gear.get(g)?.text ?? "").matchAll(/\+spd ([\d.]+) self(?! if)/g)].reduce((n, m) => n + Number(m[1]), 0), 0);
  return x.spd * (1 + ((x.plus.spd ?? 0) + sets) / 100) + (x.plus.spdf ?? 0) + (w.feet === "spdf" ? MAIN.spdf! : 0) + (w.rolls.spdf ?? 0) * ROLL.spdf!;
}
/** The same build at another speed. What speed doesn't need goes back into the rest, and the other way round. */
function paced(b: Book, id: string, w: Build, spd: number): Build | undefined {
  const { spdf: had = 0, ...rest } = w.rolls, all = Object.values(w.rolls).reduce((x, y) => x + y, 0), other = Object.values(rest).reduce((x, y) => x + y, 0), bare = pace(b, id, { ...w, feet: "", rolls: {} });
  for (const feet of w.feet === "spdf" ? [grows(b.kits.get(id)!), "spdf"] : [w.feet, "spdf"]) {
    const need = (spd - bare - (feet === "spdf" ? MAIN.spdf! : 0)) / ROLL.spdf!; if (need > 12 || need < 0 && feet === "spdf" || !other) continue;
    const n = Math.max(0, need); return { ...w, feet, rolls: { ...Object.fromEntries(Object.entries(rest).map(([k, x]) => [k, x * (all - n) / other])), spdf: n } };
  }
  return undefined;
}
/** Whoever sends the main fighter to the front of the line has to go right after them, or the push is wasted. */
const pushes = (k: Kit) => !k.flags.has("lead") && /^skill:.*\badv 100 partner/m.test(k.text);
/** How far behind (or ahead of) the main fighter somebody who pushes may be. */
const STEPS = [1, 6, -4];

export interface Played { one: Result; three: Result; /** What everybody wore. */ worn: Build[] }
/** One team, one main fighter, against a boss alone and against a boss with company. */
export function play(b: Book, team: string[], lead: number, builds: (id: string) => Build): Played {
  const paths = team.map((id) => b.base[id]!.path);
  const go = (worn: Build[]): Played => {
    const members = team.map((id, i) => dress(b, id, worn[i]!, paths.some((p, j) => j !== i && p === paths[i])));
    // Nobody knows beforehand how many skill points the helpers should leave, so every amount is played and the best one counts.
    const best = (foes: number) => { let top: Result | undefined; for (const leave of LEAVE) { const r = fight(GAME, members, lead, foes, UNTIL, leave); if (!top || r.total > top.total) top = r; } return top!; };
    return { one: best(1), three: best(3), worn };
  };
  const usual = team.map(builds); let top = go(usual); const at = team.findIndex((id, i) => i !== lead && pushes(b.kits.get(id)!)); if (at < 0) return top;
  // Speeds are matched to the main fighter, who may also want to be faster than usual.
  const mine = usual[lead]!, own = pace(b, team[lead]!, mine);
  for (const l of [mine, paced(b, team[lead]!, mine, own + 40)]) if (l) for (const step of STEPS) {
    const h = paced(b, team[at]!, usual[at]!, pace(b, team[lead]!, l) - step); if (!h) continue;
    const r = go(usual.map((w, i) => (i === lead ? l : i === at ? h : w))); if (worth(r) > worth(top)) top = r;
  }
  return top;
}
/** Strength of a team: half against one enemy, half against three (worth as much as they are on average), per round of play. */
export const worth = (r: { one: Result; three: Result }) => (r.one.total + r.three.total / 2) / 2 / 5.5;

/** The best way to play a team: everybody who can be the main fighter gets a try. Without one, anybody does. */
export function strongest(b: Book, team: string[], builds: (id: string) => Build): Played & { lead: string; worth: number } {
  const can = team.filter((id) => b.kits.get(id)!.flags.has("lead"));
  return (can.length ? can : team).map((id) => { const r = play(b, team, team.indexOf(id), builds); return { lead: id, ...r, worth: worth(r) }; }).reduce((a, x) => (x.worth > a.worth ? x : a));
}
