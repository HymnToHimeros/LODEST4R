// Plays out one fight between a team and its enemies, from the facts in the kits. Everything that belongs to one game (its damage rules, gear, speeds) comes in through Game.
// Nothing is rolled: chances count as their average, so the same team always gives the same number.
import type { Do, Env, Expr, Hit, Kit } from "./notation.ts";

export interface Base { element: string; path: string; atk: number; hp: number; def: number; spd: number; /** Percentages that are always there, traces included. */ plus: Record<string, number> }
export interface Member { kit: Kit; base: Base; /** Weapon and artifacts: percentages, plus atkf, hpf, deff, spdf. */ gear: Record<string, number>; /** Boosts that come with the gear. */ extra?: Kit["always"]; /** Facts about this member that the gear asks for. */ given?: Record<string, number> }
/** What a hit is worth once every boost is known. */
export interface Power { of: number; dmg: number; crit: number; res: number; pen: number; vuln: number; be: number; el: number; final: number; true: number; broken: boolean; punch: number; tough: number; element: string }
export interface Game {
  /** Time until the next turn at this speed. */
  turn(spd: number): number;
  damage(kind: "hit" | "break" | "super" | "joy" | "dot", p: Power): number;
  foes: { spd: number; tough: number[]; delay: number };
  aha(speeds: number[], special: boolean): number;
  points: { start: number; max: number };
}
export interface Result { total: number; /** By member, in the order of the team. */ by: number[]; turns: number[]; ults: number[]; /** What each ability did: how often, how much. */ parts: Record<string, [times: number, dealt: number]>[] }

interface Boost { stat: string; value: Expr; from: Unit; to: string; on?: string[]; if?: Expr; key: string; stacks: number; max: number; turns?: number; unit?: string; until?: number; fresh?: boolean; debuff: boolean; amount?: number }
interface Unit { i: number; kit: Kit; m: Member; id: string; c: Record<string, number>; en: number; at: number; /** The speed the time until the next turn was worked out with. */ pace: number; /** The skill used last. */ last: string; left: number; held: boolean; clocks: Map<string, { spd: number; at: number; left: number; once: boolean }>; /** Off the field for now, and since when. */ away: boolean; since: number; /** Takes no turns for now, but can still use the ultimate. */ rests: boolean; turns: number; ults: number; bangs: [n: number, turns: number][]; dealt: number; parts: Record<string, [number, number]>; env: Env; memo: Map<string, number>; tags: Set<string> }
interface Ctx { unit: Unit; move: string; tags: string[]; hits: number; tough: number; attacked: boolean; scale: number; punch?: number; usedsp: boolean; fua: boolean; /** A copy that costs no skill points. */ free?: boolean }
interface Dot { from: Unit; name: string; mult: number; el: string; ticks: number; wide: boolean }
type Args = Record<string, number | Unit | undefined>;

const PERCENT: Record<string, string> = { atk: "atk", hp: "hp", def: "def", spd: "spd" };
const ELEMENTS: Record<string, string> = { shock: "lightning", burn: "fire", wind: "wind", shear: "wind", bleed: "physical", roast: "fire" };
const EPS = 1e-6;
/** What can be read of somebody else. */
const VALUES = new Set(["atk", "hp", "def", "spd", "cr", "cd", "be", "ehr", "el", "err"]);
const SHARED = new Set(["sp", "bang", "ahaspd", "punch"]);

export function fight(game: Game, team: Member[], leadAt: number, foes: number, until: number, /** Skill points the helpers leave for others. Left out: a sensible number for this team. */ leave?: number): Result {
  let now = 0, sp = game.points.start, version = 0, depth = 0, acts = 0, punch = 0, p0 = 0, ahaspd = 0, joyTotal = 0, args: Args = {}, ctx: Ctx | undefined;
  const boosts: Boost[] = [], dots: Dot[] = [], maxsp = game.points.max + team.reduce((a, m) => a + m.kit.maxsp, 0);
  const foe = Array.from({ length: foes }, (_, i) => ({ max: game.foes.tough[Math.min(i, game.foes.tough.length - 1)]!, tough: game.foes.tough[Math.min(i, game.foes.tough.length - 1)]!, broken: false, again: false }));
  let foeAt = game.turn(game.foes.spd);
  const units: Unit[] = team.map((m, i) => {
    const u: Unit = { i, kit: m.kit, m, id: m.kit.id, c: {}, en: 0, at: 0, pace: 1, last: "skill", left: 0, held: false, clocks: new Map(), away: false, since: 0, rests: false, turns: 0, ults: 0, bangs: [], dealt: 0, parts: {}, memo: new Map(), tags: new Set([m.kit.id, m.base.element, m.base.path, ...m.kit.flags]), env: { get: (n) => read(u, n) } };
    if (m.kit.stays) u.tags.add("sustain");
    // Those the whole team shares, or that are counted elsewhere, must not get a second, empty copy here.
    for (const c of m.kit.counters) if (!SHARED.has(c)) u.c[c] = m.given?.[c] ?? 0;
    return u;
  });
  const lead = units[leadAt]!, partnerOf = (u: Unit) => (u !== lead ? lead : units.find((x) => x !== u && !x.kit.stays && x.kit.flags.has("lead")) ?? units.find((x) => x !== u && !x.kit.stays) ?? u);
  const other = (u: Unit) => units.find((x) => x !== u && x.kit.flags.has("lead")) ?? partnerOf(u);
  const memos = new Set(units.filter((u) => u.m.base.path === "remembrance"));
  const named = (id: string) => units.find((u) => u.id === id);
  /** Whether somebody's companion is there. One without a clock of its own always is. */
  const shown = (u: Unit) => u.clocks.size > 0 || (memos.has(u) && !u.kit.text.includes("clock "));

  /** Most energy somebody can have. None for those whose ultimate needs something else. */
  const full = (u: Unit) => (u.kit.energy.counter ? 0 : u.kit.energy.max);
  /** Attack with their own gear, before anybody helps. */
  const own = (u: Unit) => u.m.base.atk * (1 + ((u.m.base.plus.atk ?? 0) + (u.m.gear.atk ?? 0)) / 100) + (u.m.gear.atkf ?? 0);

  function read(u: Unit, n: string): number {
    const a = args[n]; if (typeof a === "number") return a;
    if (n in u.c) return u.c[n]!;
    const dot = n.indexOf(".");
    if (dot > 0) {
      const k = n.slice(0, dot), x = n.slice(dot + 1);
      if (k === "team") return units.filter((v) => v.tags.has(x)).length;
      if (k === "has") return named(x) ? 1 : 0;
      if (k !== "p" && k !== "who") { const v = named(k); return v ? read(v, x) : 0; }
      const w = k === "p" ? partnerOf(u) : args.who as Unit | undefined; if (!w) return 0;
      if (x === "emax") return full(w); if (x === "counter") return +!!w.kit.energy.counter; if (x === "atk0") return w.m.base.atk; if (x === "atkown") return own(w); if (x === "big") return +(w.kit.energy.max >= 160 && !w.kit.energy.counter);
      if (x === "partner") return +(w === lead); if (x === "ehr75") return +(stat(w, "ehr") >= 75); if (x === "fua") return +!!ctx?.fua; if (x === "usedsp") return +!!ctx?.usedsp;
      if (x === "summon") return +(memos.has(w) || w.clocks.size > 0); if (x === "same") return +(w.m.base.element === u.m.base.element); if (x === "paired") return +units.some((v) => v !== w && v.m.base.path === w.m.base.path);
      if (VALUES.has(x)) return stat(w, x);
      return +w.tags.has(x);
    }
    switch (n) {
      case "sp": return sp; case "spmax": return maxsp; case "foes": return foes; case "turns": return u.turns; case "punch": return punch; case "p0": return p0; case "en": return u.en; case "emax": return full(u);
      case "bang": return u.bangs.reduce((s, b) => s + b[0], 0); case "broken": return +foe[0]!.broken; case "basespd": return u.m.base.spd; case "summoned": return +shown(u); case "crowd": return units.filter((v) => !v.away).length + [...memos].filter((v) => !v.away && shown(v)).length; case "shredded": return +boosts.some((b) => b.stat === "pen" && b.to === "foes" && on(b)); case "atk0": return u.m.base.atk; case "atkown": return own(u);
      case "debuffs": return new Set([...boosts.filter((b) => b.debuff && on(b)).map((b) => b.from.i + b.key), ...dots.map((d) => d.name)]).size;
      case "chrysospartner": return +partnerOf(u).tags.has("chrysos"); case "teamhp": return units.reduce((s, v) => s + (v === u ? v.m.base.hp * 1.5 : stat(v, "hp")), 0); case "scale": return ctx?.scale ?? 1; case "ahaspd": return ahaspd;
      case "atk": case "hp": case "def": case "spd": case "cr": case "cd": case "be": case "ehr": case "el": case "err": return stat(u, n);
    }
    throw new Error(`${u.id}: nothing is called ${n}`);
  }

  const on = (b: Boost) => !b.if || b.if(b.from.env) !== 0;
  function reaches(b: Boost, u: Unit, tags?: string[]): boolean {
    if (b.on && !(tags && b.on.some((t) => tags.includes(t)))) return false;
    switch (b.to) {
      case "all": case "foes": return true; case "self": return b.from === u; case "partner": return partnerOf(b.from) === u; case "allies": return b.from !== u; case "other": return other(b.from) === u;
      case "memo": return memos.has(u) && !!tags?.includes("memo");
    }
    return b.to === u.id || b.to === `#${u.i}`;
  }
  let nested = 0;
  /** Sum of every boost of one kind. A boost that grows with somebody's stat takes that stat without other such boosts, as the games do. */
  function sum(u: Unit, k: string, tags?: string[]): number {
    let v = 0;
    for (const b of boosts) if (b.stat === k && reaches(b, u, tags)) {
      if (b.amount !== undefined) { v += b.amount * b.stacks; continue; }
      if (nested > 1) continue;
      const keep = args; nested++; args = { ...keep, who: u };
      if (on(b)) v += b.value(b.from.env) * b.stacks;
      nested--; args = keep;
    }
    return v;
  }
  function stat(u: Unit, k: string, tags?: string[]): number {
    const key = nested ? "" : `${k}|${tags ?? ""}`; if (key) { if (u.memo.get("v") !== version) { u.memo.clear(); u.memo.set("v", version); } const m = u.memo.get(key); if (m !== undefined) return m; }
    const b = u.m.base, g = u.m.gear, plus = (b.plus[k] ?? 0) + (g[k] ?? 0);
    let v = plus + sum(u, k, tags);
    if (k in PERCENT) v = (b as unknown as Record<string, number>)[k]! * (1 + v / 100) + (g[`${k}f`] ?? 0) + (b.plus[`${k}f`] ?? 0) + (k === "def" ? 0 : sum(u, `${k}f`, tags));
    if (key) u.memo.set(key, v);
    return v;
  }

  /** How much of the last damage worked out isn't added true damage. */
  let plain = 1;
  function power(u: Unit, h: Pick<Hit, "of" | "fixed">, tags: string[], element: string, value: number, broken: boolean, punchline: number): Power {
    const src = h.of === "lend" ? partnerOf(u) : u, scale = h.of === "atk" || h.of === "lend" ? stat(src, "atk", tags) : h.of === "hp" ? stat(u, "hp", tags) : h.of === "def" ? stat(u, "def", tags) : 1, t = [...tags, element];
    const more = stat(src, "true", t); plain = 1 / (1 + more / 100);
    const cr = h.fixed ? h.fixed[0] : Math.min(100, Math.max(0, stat(src, "cr", t))), cd = h.fixed ? h.fixed[1] : stat(src, "cd", t);
    return { of: value / 100 * scale, dmg: stat(src, "dmg", t) + (element === src.m.base.element ? (src.m.base.plus.own ?? 0) + (src.m.gear.own ?? 0) : 0), crit: 1 + cr / 100 * cd / 100, res: stat(src, "res", t), pen: stat(src, "pen", t), vuln: stat(src, "vuln", t), be: stat(src, "be", t), el: stat(src, "el", t), final: stat(src, "final", t), true: more, broken, punch: punchline, tough: foe[0]!.max, element };
  }
  function deal(u: Unit, d: number, atMain: number, share = plain) {
    if (d <= 0) return; u.dealt += d; (u.parts[ctx ? (ctx.unit === u ? ctx.move : `${ctx.unit.id}'s ${ctx.move}`) : "over time"] ??= [0, 0])[1] += d;
    const keep = args; args = { ...args, n1: d * atMain * share, n2: d * (1 - atMain) * share };
    for (const v of units) for (const r of v.kit.on.get("dealt") ?? []) if (r.do === "count") count(v, r);
    args = keep;
  }
  function crack(u: Unit, f: (typeof foe)[number], by: number, element: string) {
    if (f.broken) { const l = sum(u, "luster"); if (l > 0 && !f.again) { f.tough -= by; if (f.tough <= -f.max * l / 100) { f.again = true; snap(u, f, element); } } return; }
    f.tough -= by; if (f.tough <= EPS) { f.broken = true; f.tough = 0; version++; if (f === foe[0]) foeAt += game.turn(game.foes.spd) * game.foes.delay / 100; snap(u, f, element); if (ctx) (ctx as Ctx & { debuff?: boolean }).debuff = true; fire("broke", { who: u }); }
  }
  function snap(u: Unit, f: (typeof foe)[number], element: string) { deal(u, game.damage("break", { ...power(u, { of: "flat" }, ["break"], element, 100, true, 0), tough: f.max }), +(f === foe[0])); }

  function hit(self: Unit, h: Hit, c: Ctx) {
    // Joy that counts with somebody else's stats is theirs.
    const u = h.of === "joy" && h.who ? (h.who === "who" ? args.who as Unit | undefined : h.who === "partner" ? partnerOf(self) : named(h.who)) : self; if (!u) return;
    const near = Math.min(2, foes - 1), far = foes - 1 - near, el = h.el ?? (h.of === "lend" ? (h.who ? named(h.who) : partnerOf(u))?.m.base.element : undefined) ?? u.m.base.element;
    if (h.who && h.of === "lend") { const w = named(h.who); if (!w) return; const p = power(w, { of: "atk" }, ["fua"], el, h.main(u.env) * c.scale, foe[0]!.broken, 0); deal(w, game.damage("hit", p) * (h.spread === "all" ? foes : 1), 1 / foes); return; }
    const tags = h.of === "joy" ? [...(h.as ?? c.tags), "joy"] : h.as ?? c.tags, n = h.times ? Math.max(0, h.times(u.env)) : 1, v = h.main(self.env) * c.scale * n; let main = v, rest = 0;
    if (h.spread === "all") rest = v * (foes - 1); else if (h.spread === "split" || h.spread === "bounce") { main = v / foes; rest = v - main; }
    else rest = (h.near ? h.near(u.env) * near : 0) * c.scale * n + (h.far ? h.far(u.env) * far : 0) * c.scale * n;
    const joy = h.of === "joy", pl = joy ? (h.p ? (h.p[0] === "is" ? h.p[1] : Math.max(h.p[1], read(u, "bang"))) : c.punch ?? (read(u, "bang") || read(self, "bang"))) : 0, out = foe.slice(1), wide = out.length ? out.filter((f) => f.broken).length / out.length : 0;
    if (h.of === "truedmg") { deal(u, h.main(u.env) * c.scale, 1, 0); return; }
    const kind = joy ? "joy" : tags.includes("dot") ? "dot" : "hit";
    if (h.of === "breakdmg") { for (const f of h.spread === "all" ? foe : foe.slice(0, 1)) if (v > 0) deal(u, game.damage("break", { ...power(u, { of: "flat" }, ["break"], el, 100, f.broken, 0), tough: f.max }) * v / 100, +(f === foe[0])); return; }
    if (h.of === "superbreak") { const t = h.tough!(u.env) * (1 + stat(u, "eff") / 100); if (foe[0]!.broken) deal(u, game.damage("super", { ...power(u, { of: "flat" }, ["break", "super"], el, 100, true, 0), tough: t }) * v / 100, 1); return; }
    const dmg = (value: number, broken: boolean) => (value > 0 ? game.damage(kind, power(u, h, tags, el, value, broken, pl)) : 0);
    const a = dmg(main, foe[0]!.broken), b = rest > 0 ? dmg(rest, false) * (1 - wide) + (wide > 0 ? dmg(rest, true) * wide : 0) : 0;
    deal(u, a + b, a / (a + b || 1)); if (joy) joyTotal += a + b;
    if (!tags.includes("add") && kind !== "dot" && !(joy && !c.tags.includes("elation"))) {
      c.attacked = true; c.hits = Math.max(c.hits, h.spread === "one" ? 1 + (h.near ? near : 0) + (h.far ? far : 0) : Math.min(foes, h.spread === "bounce" ? n : foes)); if (tags.includes("fua")) c.fua = true;
    }
    if (h.tough) {
      const eff = 1 + stat(u, "eff") / 100, t = h.tough(u.env) * eff * (h.spread === "bounce" ? n / foes : 1) * c.scale, near1 = (h.toughNear ? h.toughNear(u.env) : 0) * eff * c.scale;
      foe.forEach((f, i) => { const by = i === 0 || h.spread !== "one" ? t : i <= 2 ? near1 : 0; if (by > 0) { const was = f.broken; superbreak(u, f, by, el, was); crack(u, f, by, el); } });
    }
  }
  function superbreak(u: Unit, f: (typeof foe)[number], by: number, el: string, broken: boolean) {
    const sb = stat(u, "sb"); if (sb <= 0 || (!broken && stat(u, "early") <= 0)) return;
    deal(u, game.damage("super", { ...power(u, { of: "flat" }, ["break", "super"], el, 100, broken, 0), tough: by }) * sb / 100, +(f === foe[0]));
  }

  function gain(u: Unit, n: number, raw = false) {
    if (u.kit.energy.counter) return;
    const got = raw ? n : n * (1 + stat(u, "err") / 100); u.en = Math.min(u.kit.energy.cap, u.en + got); version++;
    if (got > 0) { tell(u, "energy", { n: got }); fire("ally-energy", { n: got }); }
  }
  function points(n: number, who: Unit) {
    if (n > 0) { sp = Math.min(maxsp, sp + n); version++; fire("spgain", { n, who }); }
    else if (n < 0) { sp = Math.max(0, sp + n); version++; if (ctx) ctx.usedsp = true; fire("sp", { n: -n, who }); fire("ally-sp", { n: -n, who }); }
  }
  function line(n: number) { if (!units.some((u) => u.tags.has("elation"))) return; punch += n; version++; fire("punch", { n }); }
  function banged(u: Unit, n: number) { if (n <= 0) return; u.bangs.push([n, u.id === "pearl" ? 99 : u.id === "yao-guang" || u.id === "aventurine-waveflair" ? 3 : 2]); if (u.id === "pearl") while (read(u, "bang") > 50) { const over = read(u, "bang") - 50, b = u.bangs[0]!; if (b[0] <= over) u.bangs.shift(); else b[0] -= over; } version++; tell(u, "banged", { n }); fire("ally-banged", { n, who: u }, u); }

  function count(u: Unit, d: Extract<Do, { do: "count" }>) {
    if (d.if && !d.if(u.env)) return;
    const n = d.by(u.env); version++;
    if (d.name === "sp") { if (d.op === "+" || !ctx?.free) points(d.op === "+" ? n : -n, u); return; }
    const t = d.to ? (d.to === "partner" ? partnerOf(u) : d.to === "who" ? args.who as Unit | undefined : named(d.to)) : u; if (!t) return;
    if (d.name === "bang") { if (d.op === "+") return banged(t, n); let rest = n; while (rest > EPS && t.bangs.length) { const b = t.bangs.at(-1)!; if (b[0] <= rest + EPS) { rest -= b[0]; t.bangs.pop(); } else { b[0] -= rest; rest = 0; } } return; }
    if (d.name === "ahaspd") { ahaspd = d.op === "+" ? ahaspd + n : n; return; }
    if (d.to && !(d.name in t.c)) return;
    t.c[d.name] = d.op === "=" ? n : (t.c[d.name] ?? 0) + (d.op === "+" ? n : -n);
    const e = t.kit.energy; if (e.counter === d.name) t.c[d.name] = Math.min(e.cap, t.c[d.name]!);
  }

  function run(u: Unit, does: Do[], c: Ctx) {
    for (const d of does) {
      if (d.do === "count") { count(u, d); continue; }
      if (d.if && !d.if(u.env)) continue;
      if (d.do === "hit") { if (d.hit.who === "who" && d.hit.of === "joy" && !args.who) continue; hit(u, d.hit, c); }
      else if (d.do === "boost") boost(u, d, c);
      else word(u, d, c);
    }
  }
  function boost(u: Unit, d: Extract<Do, { do: "boost" }>, c: Ctx) {
    let to = d.to; if (to === "who") { const w = args.who as Unit | undefined; if (!w) return; to = `#${w.i}`; }
    const key = `${u.i}:${d.key[0] === "=" ? "" : c.move}:${d.key}:${to}`, amount = d.by(u.env), was = boosts.find((b) => b.key === key), [n, unit] = d.lasts ?? [];
    const time = unit === "f" ? { until: now + n! * game.turn(game.foes.spd) } : unit ? { turns: n!, unit } : {};
    if (was) { was.stacks = Math.min(was.max, was.stacks + 1); was.amount = Math.max(amount, was.stacks > 1 ? was.amount ?? 0 : amount); Object.assign(was, time, { fresh: d.lasts?.[1] === "t" }); }
    else boosts.push({ stat: d.stat, value: d.by, from: u, to, ...(d.on ? { on: d.on } : {}), key, stacks: 1, max: d.stacks, ...time, fresh: unit === "t", debuff: to === "foes", amount });
    version++; if (d.to === "foes") c.hits = Math.max(c.hits, 0), (c as Ctx & { debuff?: boolean }).debuff = true;
    if (["partner", "all", "allies"].includes(d.to)) (c as Ctx & { helped?: string }).helped = d.to;
  }
  function word(u: Unit, d: Extract<Do, { do: "other" }>, c: Ctx) {
    const n = d.by ? d.by(u.env) : 0, a = d.args, who = (s?: string): Unit[] => (s === undefined || s === "self" ? [u] : s === "partner" ? [partnerOf(u)] : s === "who" ? (args.who ? [args.who as Unit] : []) : s === "other" ? [other(u)] : s === "allies" ? units.filter((x) => x !== u) : s === "all" ? units : named(s) ? [named(s)!] : []);
    switch (d.what) {
      case "heal": case "shield": (c as Ctx & { helped?: string }).helped ??= "all"; for (const v of units) if (v !== u) { if (d.what === "heal") tell(v, "healed", {}); tell(v, "tended", {}); } return;
      case "do": { const t = a[1] && !d.by ? named(a[1]) : u; if (t) play(t, a[0]!, d.by ? n * c.scale : c.scale); return; }
      case "energy": { const b = a.filter((x) => x !== "fix"); for (const v of who(b[1])) { const pct = b[0]!.endsWith("%"); if (pct && b.length === 1) { v.en = Math.max(v.en, Math.min(v.kit.energy.max, n / 100 * v.kit.energy.max)); version++; } else gain(v, pct ? Math.max(Number(b[2]?.replace("min", "") ?? 0), n / 100 * (v.kit.energy.counter ? 0 : v.kit.energy.max)) : n, pct || v !== u || b.length < a.length); if (v !== u) tell(v, "targeted", {}); } return; }
      case "full": for (const v of who(a[0])) { const e = v.kit.energy; if (e.counter) v.c[e.counter] = Math.max(v.c[e.counter]!, e.max); else v.en = Math.max(v.en, e.max); } version++; return;
      case "adv": if (a[1]?.startsWith("@")) { const k = u.clocks.get(a[1].slice(1)); if (k) k.at = Math.max(now, k.at - game.turn(k.spd) * n / 100); } else for (const v of who(a[1]?.replace("+", ""))) { if (!v.held) { repace(v); v.at = Math.max(now, v.at - game.turn(v.pace) * n / 100); } if (a[1]?.endsWith("+")) for (const k of v.clocks.values()) if (!k.once) k.at = Math.max(now, k.at - game.turn(k.spd) * n / 100); } return;
      case "clock": case "timer": { const k = u.clocks.get(a[0]!); if (k && d.what === "clock") { k.at = now + (k.at - now) * k.spd / n; k.spd = n; } else u.clocks.set(a[0]!, { spd: n, at: now + game.turn(n), left: 0, once: d.what === "timer" }); return; }
      // An extra turn right away: one more ability, and nothing runs out because of it.
      case "turn": for (const v of who(a[0])) if (!v.away) play(v, choose(v), 1, undefined, true); return;
      case "stop": u.clocks.delete(a[0]!); return;
      case "hold": for (const v of who(a[0])) { if (!v.held) v.left = v.at - now; v.held = true; v.rests = a[1] === "ult"; if (v !== u && !v.away) { v.away = true; v.since = now; } } version++; return;
      case "go": for (const v of who(a[0])) { if (v.held) v.at = now + Math.max(0, v.left); if (v.away) for (const k of v.clocks.values()) k.at += now - v.since; v.held = v.away = v.rests = false; } version++; return;
      case "delay": foeAt += game.turn(game.foes.spd) * n / 100; return;
      case "dot": { const ticks = parseInt(a[2]!), name = a[3]!, wide = a[4] === "all", mult = n * c.scale; const was = dots.find((x) => x.from === u && x.name === name); if (was) { was.mult = Math.max(was.mult, mult); was.ticks = ticks; was.wide ||= wide; } else dots.push({ from: u, name, mult, el: ELEMENTS[name] ?? u.m.base.element, ticks, wide }); version++; (c as Ctx & { debuff?: boolean }).debuff = true; return; }
      case "burst": {
        // "one" sets it off on a single enemy only. Who listens learns how many instances there were and on what part of the enemies.
        const one = a.includes("one"), name = a.slice(1).find((x) => x !== "one"), reach = one ? 1 / foes : 1; let k = 0;
        for (const x of dots) if (!name || name === x.name) { tick(x, n / 100 * c.scale * (x.wide ? reach : 1)); k += x.wide || one ? 1 : 1 / foes; }
        for (const v of units) tell(v, "burst", { n: n * c.scale * reach, reach }); if (k) fire("dot", { count: k, reach }); return;
      }
      case "lose": { const l = who(a[1]), total = l.reduce((s, v) => s + stat(v, "hp") * n / 100, 0); for (const v of units) tell(v, "loss", { hp: total, count: l.length, pct: n, mine: +l.includes(v) }); return; }
      case "aha": ahaAt = Math.max(now, ahaAt - ahaTurn() * n / 100); return;
      case "aha20": instant(n); return;
      case "punch": line(n); return;
      case "echo": deal(u, joyTotal * n / 100, 1 / foes, 0); return;
      case "force": { const t = partnerOf(u); if (t.kit.moves.has("elation")) { play(t, "elation", 1, Number(a[1])); tell(t, "elation", { who: t }); } return; }
      // The same ability once more, for free.
      case "again": { const t = partnerOf(u); play(t, t.last, 1, undefined, t.last.startsWith("skill"), true); return; }
      case "turnon": extra = true; return; case "repeat": return;
      // Gives that many enemies a weakness they did not have.
      case "implant": for (const v of units) tell(v, "implanted", { who: u, n }); return;
      // Damage over time that an ability dealt by itself: others may react to it.
      case "ticked": fire("dot", { count: n, reach: Number(args.reach ?? 1) }); return;
      // Weakens an enemy in a way that has no number here. While an enemy acts, it says how often that happens.
      case "sap": if (ctx) (c as Ctx & { debuff?: boolean }).debuff = true; else fire("debuff", { who: u, n: d.by ? n : 1, ult: 0 }); return;
      // Something that counts as using an ability of that kind.
      case "used": { const e: Args = { who: u, cost: u.kit.energy.max, hits: c.hits }; if (a[0] === "skill") u.last = c.move; tell(u, a[0]!, e); if (u === lead) for (const v of units) if (v !== u) tell(v, `partner-${a[0]}`, e); fire(`ally-${a[0]}`, e, u); return; }
    }
    throw new Error(`${u.id}: can't do ${d.what}`);
  }
  let extra = false;
  /** Whoever gets faster or slower while waiting arrives sooner or later. */
  function repace(u: Unit) { const spd = stat(u, "spd"); if (Math.abs(spd - u.pace) > EPS) { u.at = now + Math.max(0, u.at - now) * game.turn(spd) / game.turn(u.pace); u.pace = spd; } }
  const context = (u: Unit, move: string, scale: number): Ctx => ({ unit: u, move, tags: [move.startsWith("basic") ? "basic" : move.startsWith("skill") ? "skill" : move.startsWith("ult") ? "ult" : move.startsWith("elation") ? "elation" : ["fua", "joint", "swing"].includes(move) ? "fua" : move === "extra" || move === "add" ? "add" : move], hits: 0, tough: 0, attacked: false, scale, usedsp: false, fua: false });

  function tell(u: Unit, ev: string, a: Args) {
    const does = u.kit.on.get(ev); if (!does || depth > 14) return;
    const keep = args; args = { ...a }; if (keep.who && !a.who) args.who = keep.who; depth++;
    // Abilities set off by an event come after the rest of its rule, so what they cost is already paid and they can't set themselves off again.
    const c = context(u, `on ${ev}`, 1), later: [Unit, string, number][] = [];
    for (const d of does) {
      if (d.do !== "other" || d.what !== "do") { run(u, [d], c); continue; }
      if (d.if && !d.if(u.env)) continue;
      const to = d.args[1] && !d.by ? named(d.args[1]) : u; if (to) later.push([to, d.args[0]!, d.by ? d.by(u.env) : 1]);
    }
    for (const [to, name, scale] of later) play(to, name, scale);
    // Weakening an enemy because of an ability belongs to that ability: together they count once.
    if (ctx && (c as Ctx & { debuff?: boolean }).debuff) (ctx as Ctx & { debuff?: boolean }).debuff = true;
    depth--; args = keep;
  }
  function fire(ev: string, a: Args, not?: Unit) { for (const u of units) if (u !== not) tell(u, ev, a); }

  /** One ability, from start to what others do because of it. */
  function play(u: Unit, name: string, scale = 1, punchline?: number, top = false, free = false) {
    const m = u.kit.moves.get(name); if (!m) throw new Error(`${u.id} has no ${name}`);
    if (depth > 14 || ++acts > 6000 || scale <= 0) return; depth++;
    (u.parts[name] ??= [0, 0])[0]++;
    const c = { ...context(u, name, scale), free } as Ctx & { debuff?: boolean; helped?: string }, keep = args, before = ctx; if (punchline !== undefined) c.punch = punchline; args = { ...keep }; ctx = c;
    if (top && !free && m.sp && m.sp < 0) points(m.sp, u);
    // "When using an ultimate" already counts for that ultimate.
    if (top) tell(u, `pre-${c.tags[0]}`, { who: u, cost: u.kit.energy.max });
    run(u, m.does, c);
    if (top && !free && m.sp && m.sp > 0) points(m.sp, u);
    const kind = c.tags[0]!, e = m.energy ?? (top ? (kind === "basic" ? 20 : kind === "skill" ? 30 : kind === "ult" ? 5 : 0) : 0); if (e) gain(u, e * scale);
    for (let i = boosts.length; i--; ) if (boosts[i]!.unit === "now" && boosts[i]!.from === u) boosts.splice(i, 1); version++;
    const a: Args = { who: u, hits: c.hits, cost: u.kit.energy.max };
    if (top && kind === "skill") u.last = name;
    if (top) { tell(u, name, a); if (name !== kind) tell(u, kind, a); if (kind === "basic" || kind === "skill" || kind === "ult") tell(u, "move", a); if (c.helped === "partner") { tell(partnerOf(u), "targeted", a); tell(u, "aid", a); } else if (c.helped) fire("targeted", a, u);
      if (u === lead) for (const v of units) if (v !== u) tell(v, `partner-${kind}`, a); fire(`ally-${kind}`, a, u); if (kind !== "elation") fire("ally-move", a); if (kind === "ult") fire("any-ult", a); }
    if (c.attacked) {
      tell(u, "attack", a); fire("ally-attack", a, u); if (u === lead) for (const v of units) if (v !== u) tell(v, "partner-attack", a);
      for (const v of units) if (other(v) === u) tell(v, "other-attack", a);
      fire("any-attack", a); if (c.fua) fire("ally-fua", a, u);
    }
    if (c.tags[0] === "memo" || m.does.some((d) => d.do === "hit" && d.hit.as?.includes("memo"))) fire("ally-memo", a, u);
    if (c.debuff) fire("debuff", { ...a, n: 1, ult: +(kind === "ult") });
    args = keep; ctx = before; depth--;
  }

  const ready = (u: Unit) => { const e = u.kit.energy, need = u.kit.cost && (!u.kit.cost.if || u.kit.cost.if(u.env)) ? u.kit.cost.by(u.env) : e.max; return (e.counter ? u.c[e.counter]! : u.en) >= need - EPS && (!u.held || u.rests) && !(u.kit.lock && u.kit.lock(u.env)) ? need : 0; };
  function settle() {
    for (let round = 0; round < 6; round++) {
      let any = false;
      // Helpers first, so the main fighter's big hit has everything on it.
      for (const u of [...units.filter((x) => x !== lead), lead]) {
        tell(u, "act", {});
        const need = u.kit.moves.has("ult") ? ready(u) : 0; if (!need) continue;
        const e = u.kit.energy; if (e.counter) u.c[e.counter]! -= need; else u.en = Math.max(0, u.en - need);
        version++; u.ults++; any = true; args = { cost: need }; play(u, "ult", 1, undefined, true);
        for (let i = boosts.length; i--; ) { const b = boosts[i]!; if (b.unit === "u" && reaches({ ...b, on: undefined } as Boost, u)) boosts.splice(i, 1); }
        tell(u, "act", {}); args = {};
      }
      if (!any) return;
    }
  }

  function choose(u: Unit): string {
    for (const x of u.kit.use) {
      const m = u.kit.moves.get(x.move)!; if (x.if && !x.if(u.env)) continue;
      // Helpers leave a point for the main fighter unless there are plenty.
      const spare = u === lead || m.cost === 0 || x.must ? 0 : leave ?? (lead.kit.reserve ? 2 : lead.kit.use[0]?.move.startsWith("skill") ? 1 : 0);
      if (sp >= m.cost + Math.max(0, spare) - EPS) return x.move;
    }
    return u.kit.use.map((x) => x.move).find((x) => u.kit.moves.get(x)!.cost === 0 && (x === "basic" || !u.kit.moves.has("basic"))) ?? "basic";
  }
  const expire = (test: (b: Boost) => boolean) => { for (let i = boosts.length; i--; ) { const b = boosts[i]!; if (test(b)) { if (b.fresh) { b.fresh = false; continue; } if (--b.turns! <= 0) boosts.splice(i, 1); } } version++; };

  function turn(u: Unit) {
    u.turns++; for (let i = boosts.length; i--; ) if (boosts[i]!.unit === "c" && boosts[i]!.from === u && --boosts[i]!.turns! <= 0) boosts.splice(i, 1); version++;
    // Boosts already there when the turn starts lose a turn at its end. Those that arrive during it don't.
    for (const b of boosts) if (b.unit === "t" && reaches({ ...b, on: undefined } as Boost, u)) b.fresh = false;
    fire("any-turn", { who: u }); tell(u, "turn", {}); fire("ally-turn", { who: u }, u); if (u === lead) for (const v of units) if (v !== u) tell(v, "partner-turn", {}); for (const v of units) if (other(v) === u) tell(v, "other-turn", {});
    settle(); if (u.held) return;
    u.pace = stat(u, "spd"); u.at = now + game.turn(u.pace);
    let again = 0; do {
      extra = false; const name = choose(u), m = u.kit.moves.get(name)!, times = m.does.find((d) => d.do === "other" && d.what === "repeat") as Extract<Do, { do: "other" }> | undefined;
      play(u, name, 1, undefined, true); if (times) for (let k = 1; k < times.by!(u.env) && sp >= m.cost - EPS; k++) play(u, name, 1, undefined, true);
    } while (extra && ++again < 3);
    expire((b) => b.unit === "t" && reaches({ ...b, on: undefined } as Boost, u) && !(b.to === "all" || b.to === "allies") );
    for (let i = boosts.length; i--; ) { const b = boosts[i]!; if (b.unit === "now2" && b.from === u) boosts.splice(i, 1); else if (b.unit === "t" && (b.to === "all" || b.to === "allies") && u === lead) { if (b.fresh) b.fresh = false; else if (--b.turns! <= 0) boosts.splice(i, 1); } } version++;
    const gone = u.bangs.reduce((n, b) => n + (b[1] <= 1 ? b[0] : 0), 0); u.bangs = u.bangs.map(([n, t]) => [n, t - 1] as [number, number]).filter((b) => b[1] > 0); if (gone > 0) fire("ally-bangend", { n: gone, who: u }, u);
    tell(u, "end", {}); fire("any-turnend", { who: u }); settle();
  }
  function tick(x: Dot, share: number) {
    const p = power(x.from, { of: "atk" }, ["dot"], x.el, x.mult * share, foe[0]!.broken, 0), n = x.wide ? foes : 1; deal(x.from, game.damage("dot", p) * n, 1 / n);
  }
  function foesTurn() {
    foeAt = now + game.turn(game.foes.spd);
    const ticked = dots.reduce((k, x) => k + (x.wide ? 1 : 1 / foes), 0);
    for (const x of [...dots]) { tick(x, 1); if (--x.ticks <= 0) dots.splice(dots.indexOf(x), 1); }
    if (ticked) fire("dot", { count: ticked, reach: 1 }); fire("foe-turn", {});
    for (const f of foe) if (f.broken) { f.broken = false; f.again = false; f.tough = f.max; } version++;
    // Who gets hit is an average over everybody.
    const frac = 0.3 * Math.min(2, foes); fire("teamhit", { frac: frac * 4 });
    for (const u of units) { gain(u, 10 * frac); tell(u, "hit", { frac }); }
    const total = units.reduce((s, u) => s + stat(u, "hp") * 0.25 * frac, 0); for (const u of units) tell(u, "loss", { hp: total, count: frac * 4, pct: 0, mine: frac }); settle();
  }
  const joyful = units.filter((u) => u.kit.moves.has("elation")), ahaTurn = () => game.turn(game.aha(joyful.map((u) => stat(u, "spd")), units.some((u) => u.id === "aha")) + ahaspd);
  let ahaPace = ahaTurn(), ahaAt = joyful.length ? ahaPace : Infinity;
  function instant(fixed?: number) {
    p0 = fixed ?? punch; joyTotal = 0; version++; fire("aha", {});
    for (const u of [...joyful].sort((a, b) => +(a.id === "aha") - +(b.id === "aha"))) { play(u, "elation", 1, p0, false); tell(u, "elation", { who: u }); }
    for (const u of joyful) banged(u, p0); if (fixed === undefined) punch = units.some((u) => u.id === "aha") ? p0 * 0.1 : 0; version++; settle();
  }

  for (const u of units) { u.pace = u.m.base.spd * (1 + ((u.m.base.plus.spd ?? 0) + (u.m.gear.spd ?? 0)) / 100) + (u.m.base.plus.spdf ?? 0) + (u.m.gear.spdf ?? 0); u.at = game.turn(u.pace); if (!u.kit.energy.counter) u.en = u.kit.energy.max / 2; for (const b of [...u.kit.always, ...(u.m.extra ?? [])]) boosts.push({ stat: b.stat, value: b.by, from: u, to: b.to, ...(b.on ? { on: b.on } : {}), ...(b.if ? { if: b.if } : {}), key: b.key, stacks: 1, max: 1, debuff: b.to === "foes" }); }
  for (const u of units) tell(u, "start", {});
  // What they do before the fight. Only one of them can begin it with an attack or a field around them ("tech1"), the main fighter if they have one.
  for (const u of units) tell(u, "tech", {});
  const first = [lead, ...units].find((u) => u.kit.on.has("tech1")); if (first) tell(first, "tech1", {});
  settle();
  while (acts < 6000) {
    for (const u of units) if (!u.held) repace(u);
    if (joyful.length) { const t = ahaTurn(); if (Math.abs(t - ahaPace) > EPS) { ahaAt = now + Math.max(0, ahaAt - now) * t / ahaPace; ahaPace = t; } }
    let next = foeAt, act: () => void = foesTurn;
    if (ahaAt < next - EPS) { next = ahaAt; act = () => { instant(); ahaPace = ahaTurn(); ahaAt = now + ahaPace; }; }
    for (const u of units) {
      if (!u.away) for (const [name, k] of u.clocks) if (k.at < next - EPS) { next = k.at; act = () => { if (k.once) u.clocks.delete(name); else k.at = now + game.turn(k.spd); tell(u, name, {}); settle(); }; }
      if (!u.held && !(u.kit.hold && u.kit.hold(u.env)) && u.at < next - EPS) { next = u.at; act = () => turn(u); }
    }
    if (next > until) break;
    now = next; for (let i = boosts.length; i--; ) if (boosts[i]!.until !== undefined && boosts[i]!.until! <= now) boosts.splice(i, 1); version++;
    args = {}; ctx = undefined; depth = 0; fire("moment", {}); act();
  }
  return { total: units.reduce((s, u) => s + u.dealt, 0), by: units.map((u) => u.dealt), turns: units.map((u) => u.turns), ults: units.map((u) => u.ults), parts: units.map((u) => u.parts) };
}
