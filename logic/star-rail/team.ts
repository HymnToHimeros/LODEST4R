// Dresses a Star Rail team and lets it fight. Gear is the same quality for everybody: level 80, one copy of their own Light Cone or one that everybody can get, the same number of good rolls.
import { spread, whose, type Worn } from "../core/dress.ts";
import { fight, type Base, type Member, type Result } from "../core/fight.ts";
import { kits, type Kit } from "../core/notation.ts";
import { GAME, UNTIL } from "./rules.ts";

export interface Files { kits: string; gear: string; base: Record<string, Base & { rank: number }>; cones: Record<string, [hp: number, atk: number, def: number]> }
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

const head = (g: Kit) => g.text.split("\n")[0]!, val = (g: Kit, k: string) => new RegExp(` ${k}=(\\S+)`).exec(head(g))?.[1];
const SHIELDS = ["aventurine", "gepard", "march-7th", "trailblazer-preservation", "dan-heng-permansor-terrae"];
/** Which pieces of one kind somebody may wear. */
export function choices(b: Book, id: string, kind: "set" | "ring" | "cone"): string[] {
  const k = b.kits.get(id)!, base = b.base[id]!, lead = k.flags.has("lead"), out: string[] = [], shreds = /\+pen [^;\n]*\bfoes\b/.test(k.text);
  const fits = (x: string) => x === "shred" ? shreds : x === "shield" ? k.stays > 0 && SHIELDS.includes(id) : x === "heal" ? k.stays > 0 && !SHIELDS.includes(id) : x === "stay" ? k.stays > 0
    : x === "joyhelp" ? !lead && k.flags.has("joy") : x === "helpbreak" ? !lead && k.flags.has("be") : x === "help" || x === "help1" ? !lead && !k.stays
    : x === "break" ? k.flags.has("break") || k.stays > 0 && k.flags.has("be") : x === "crit" ? !k.stays && (k.flags.has("crit") || lead && !k.flags.has("break") && !k.flags.has("dot") && !k.flags.has("def")) : k.flags.has(x) && (lead || !k.stays) || x === base.path;
  for (const g of b.gear.values()) {
    const f = (val(g, "for") ?? "").split(","), cone = !!val(g, "cone"), only = val(g, "only");
    // Nobody borrows somebody else's own Light Cone.
    if (kind === "cone") { if (cone && (only ? only.split(",").includes(id) : f[0] === base.path && (f.length === 1 || f.slice(1).some((x) => x === id || fits(x))))) out.push(g.id); continue; }
    if (cone || !head(g).includes(` ${kind} `)) continue;
    const el = val(g, "el"), path = val(g, "path"); if ((el && el !== base.element) || (path && path !== base.path)) continue;
    if (f.some(fits)) out.push(g.id);
  }
  return out;
}

/** How many Eidolons of somebody count: all six of the 4-star characters and the Trailblazer, and two of the 5-star ones everybody gets over time without trying. */
export const copies = (b: Book, id: string) => (b.base[id]!.rank === 4 || id.startsWith("trailblazer-") ? 6 : b.kits.get(id)!.flags.has("standard") ? 2 : 0);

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

export function dress(b: Book, id: string, w: Build, paths: string[]): Member {
  const kit = b.kits.get(id)!, base = b.base[id]!, g: Record<string, number> = { atkf: 352 + 60, hpf: 705 + 120, deff: 60 };
  const add = (k: string, n: number) => { g[k] = (g[k] ?? 0) + n; };
  for (const x of [w.body, w.feet, w.sphere, w.rope]) add(x, MAIN[x]!);
  for (const [k, n] of Object.entries(w.rolls)) add(k, n * ROLL[k]!);
  const pieces = [w.cone, w.set, w.ring].map((x) => b.gear.get(x)).filter((x): x is Kit => !!x), cone = b.gear.get(w.cone), c = b.cones[cone && val(cone, "cone") || "21000"] ?? [953, 423, 397], quick = Number(cone && val(cone, "spd") || 0);
  // Rules of the gear that react to something are hung onto the wearer's own.
  const on = new Map(kit.on); for (const p of pieces) for (const [ev, does] of p.on) on.set(ev, [...(on.get(ev) ?? []), ...does]);
  const alike = paths.filter((p) => p === base.path).length, [most, path] = (cone && val(cone, "maxsp") || "0").split(":"), more = path ? Math.min(Number(most), paths.filter((p) => p === path).length) : Number(most);
  const summons = kit.text.includes("clock ") || kit.text.includes("as=memo") ? 1 : 0;
  const extra = pieces.flatMap((p) => p.always.map((a, i) => ({ ...a, key: `${p.id}/${i}` })));
  return { kit: { ...kit, on, maxsp: kit.maxsp + more, counters: new Set([...kit.counters, ...pieces.flatMap((p) => [...p.counters]), "summons", "samepath", "copies"]) }, base: { ...base, hp: base.hp + c[0], atk: base.atk + c[1], def: base.def + c[2], spd: base.spd + quick }, gear: g, extra, given: { summons, samepath: +(alike > 1), copies: copies(b, id) } };
}

/** Skill Points the helpers could leave for others. */
export const LEAVE = [0, 1, 3, 5];

/** How fast somebody is before the fight moves anything. */
export function pace(b: Book, id: string, w: Build): number {
  const x = b.base[id]!, sets = [w.cone, w.set, w.ring].reduce((a, g) => a + [...(/^always:.*$/m.exec(b.gear.get(g)?.text ?? "")?.[0] ?? "").matchAll(/\+spd ([\d.]+) self(?! if)/g)].reduce((n, m) => n + Number(m[1]), 0), 0);
  const cone = b.gear.get(w.cone), own = x.spd + Number(cone && val(cone, "spd") || 0);
  return own * (1 + ((x.plus.spd ?? 0) + sets) / 100) + (x.plus.spdf ?? 0) + (w.feet === "spdf" ? MAIN.spdf! : 0) + (w.rolls.spdf ?? 0) * ROLL.spdf!;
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

/** How much faster or slower somebody could be. */
const FASTER = [-20, -10, -5, 5, 10, 20];

export interface Played { one: Result; three: Result; /** What everybody wore. */ worn: Build[]; /** How many Skill Points the helpers left, against one and against three. */ left: [number, number] }
/** One team, one main fighter, against a boss alone and against a boss with company. `tune`: everybody also gets the speed that suits these partners, as players do once a team stands. That takes some ten times as long. */
export function play(b: Book, team: string[], lead: number, builds: (id: string) => Build, tune = false): Played {
  const paths = team.map((id) => b.base[id]!.path);
  const go = (worn: Build[], left?: [number, number]): Played => {
    const members = team.map((id, i) => dress(b, id, worn[i]!, paths));
    // Nobody knows beforehand how many skill points the helpers should leave, so every amount is played and the best one counts.
    const best = (foes: number, known?: number): [Result, number] => { let top: [Result, number] | undefined; for (const leave of known === undefined ? LEAVE : [known]) { const r = fight(GAME, members, lead, foes, UNTIL, leave); if (!top || r.total > top[0].total) top = [r, leave]; } return top!; };
    const [one, a] = best(1, left?.[0]), [three, c] = best(3, left?.[1]); return { one, three, worn, left: [a, c] };
  };
  const tuned = (best: Played): Played => {
    for (;;) {
      let next = best;
      team.forEach((id, i) => { for (const more of FASTER) { const w = paced(b, id, best.worn[i]!, pace(b, id, best.worn[i]!) + more), r = w && go(best.worn.map((x, j) => (j === i ? w : x)), best.left); if (r && worth(r) > worth(next)) next = r; } });
      if (worth(next) <= worth(best) * 1.005) return best; best = go(next.worn);
    }
  };
  const usual = team.map(builds); let top = go(usual); const at = team.findIndex((id, i) => i !== lead && pushes(b.kits.get(id)!)); if (at < 0) return tune ? tuned(top) : top;
  // Speeds are matched to the main fighter, who may also want to be faster than usual.
  const mine = usual[lead]!, own = pace(b, team[lead]!, mine);
  for (const l of [mine, paced(b, team[lead]!, mine, own + 40)]) if (l) for (const step of STEPS) {
    const h = paced(b, team[at]!, usual[at]!, pace(b, team[lead]!, l) - step); if (!h) continue;
    const r = go(usual.map((w, i) => (i === lead ? l : i === at ? h : w))); if (worth(r) > worth(top)) top = r;
  }
  return tune ? tuned(top) : top;
}
/** The same team once more, played the same way, in other gear. */
export function again(b: Book, team: string[], builds: (id: string) => Build, lead: number, like: Played): Played {
  const paths = team.map((id) => b.base[id]!.path), worn = team.map(builds), members = team.map((id, i) => dress(b, id, worn[i]!, paths));
  return { one: fight(GAME, members, lead, 1, UNTIL, like.left[0]), three: fight(GAME, members, lead, 3, UNTIL, like.left[1]), worn, left: like.left };
}
/** Strength of a team: half against one enemy, half against three (worth as much as they are on average), per round of play. */
export const worth = (r: { one: Result; three: Result }) => (r.one.total + r.three.total / 2) / 2 / 5.5;

/** The best way to play a team: everybody who can be the main fighter gets a try. Without one, anybody does. */
export function strongest(b: Book, team: string[], builds: (id: string) => Build, thorough = false): Played & { lead: string; worth: number } {
  const can = team.filter((id) => b.kits.get(id)!.flags.has("lead")), wear = spread(b.gear, team, builds);
  return whose((can.length ? can : team).map((id) => { const at = team.indexOf(id), r = play(b, team, at, wear, thorough); return { lead: id, at, by: r.one.by.map((x, i) => x + r.three.by[i]! / 2), ...r, worth: worth(r) }; }));
}
