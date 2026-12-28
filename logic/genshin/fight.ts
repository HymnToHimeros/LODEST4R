import { gearBuffs, type Member } from "./team.ts";
import { read } from "./numbers.ts";
import type { Buff, Element, Hit, Only, Summon } from "./types.ts";

// Plays one team's rounds second by second and writes down every hit: whose it is, which bonuses
// were running and which reaction it set off. No damage yet, so stats can be changed afterwards
// without playing it again.

export type Reaction = "vaporize" | "melt" | "aggravate" | "spread" | "overload" | "superconduct" | "electro-charged" | "swirl" | "bloom" | "hyperbloom" | "burgeon" | "burning" | "crystallize" | "frozen";

export interface Blow {
  who: number;
  hit?: Hit;
  /** For reactions that are damage of their own. */
  burst?: { kind: Reaction; el: Element };
  el: Element;
  amp?: { kind: Reaction; by: number };
  add?: "aggravate" | "spread";
  /** Bonuses running for this hit, as numbers in `Fight.buffs`. */
  buffs: number[];
  /** How often exactly this happened, per round. */
  times: number;
  label: string;
}

export interface Running { buff: Buff; from: number; el?: Element }

export interface Fight {
  seconds: number;
  blows: Blow[];
  buffs: Running[];
  /** Energy each one gets per round before their own recharge, and what comes on top regardless. */
  energy: { particles: number; flat: number }[];
  reactions: Partial<Record<Reaction, number>>;
  /** Share of the round each one spends on the field. */
  onField: number[];
  /** What was done, in order, for people and for comparing with other calculators. */
  order: { who: number; move: string; at: number }[];
}

const ROUNDS = 5;
const SKIP = 2;
const SWAP = 0.2;
/** After switching, the next switch has to wait this long. */
const SWAP_WAIT = 1;
const PICKUP = 1.7;
const SWING = 0.5;

const BRITTLE: Buff = { id: "Superconduct", lasts: 12, to: "enemy", stat: "shred", el: "physical", amount: { is: 0.4 }, single: true };

type Aura = { left: number; rate: number };

export function holds(o: Only, m: Member, facts: Set<string>): boolean {
  if (o.con !== undefined && m.con < o.con) return false;
  if (o.belowCon !== undefined && m.con >= o.belowCon) return false;
  if (o.ifTeam && !facts.has(o.ifTeam)) return false;
  if (o.notTeam && facts.has(o.notTeam)) return false;
  return true;
}

/** What is true of the whole team, for kit entries that depend on it. */
function teamFacts(team: Member[], me: number): Set<string> {
  const f = new Set<string>();
  // "electro" means somebody else brings it.
  team.forEach((m, i) => { if (i !== me) f.add(m.kit.element); });
  f.add(`kinds:${new Set(team.map((m) => m.kit.element)).size}`);
  f.add(`same:${team.filter((m, i) => i !== me && m.kit.element === team[me]!.kit.element).length}`);
  f.add(`natlan:${team.filter((m, i) => i !== me && m.kit.from === "natlan").length}`);
  f.add(`cold:${team.filter((m) => m.kit.element === "cryo" || m.kit.element === "hydro").length}`);
  const c = new Set(team.flatMap((m) => m.kit.comfort ?? []));
  if (c.has("heals team")) f.add("heals team");
  else if (c.has("heals active")) f.add("heals active only");
  if (c.has("heals team") || c.has("heals active")) f.add("heals");
  if (team.some((m) => m.kit.element === "hydro" || m.kit.element === "pyro")) f.add("wetOrBurning");
  return f;
}

export function play(team: Member[]): Fight {
  const facts = team.map((_, i) => teamFacts(team, i));
  const els = new Set(team.map((m) => m.kit.element));
  // Reactions Hydro takes part in, for kits that count them.
  const wet = [els.has("pyro"), els.has("cryo"), els.has("electro"), els.has("dendro"), els.has("anemo") && els.size > 1, els.has("geo")].filter(Boolean).length;
  facts.forEach((f) => f.add(`hydroReactions:${Math.min(3, wet)}`));

  // --- The round: who does what, when ---
  const lead = team.findIndex((m) => m.build.field);
  const order: Fight["order"] = [];
  let clock = 0, on = -1, switched = -SWAP_WAIT;
  const act = (who: number, move: string) => {
    if (on !== who) { if (on >= 0) clock = Math.max(clock, switched + SWAP_WAIT) + SWAP; switched = clock; on = who; }
    order.push({ who, move, at: clock });
    clock += team[who]!.kit.moves[move]!.time;
  };
  const others = team.map((_, i) => i).filter((i) => i !== lead).sort((a, b) => team[a]!.build.order - team[b]!.build.order);
  const everyone = [...others, lead].sort((a, b) => team[a]!.build.order - team[b]!.build.order);
  for (const i of everyone) for (const m of team[i]!.build.early ?? []) act(i, m);
  for (const i of others) for (const m of team[i]!.build.prepare) act(i, m);
  const field = team[lead]!.build.field!;
  for (const m of field.moves) act(lead, m);
  // A round can't be shorter than the longest wait in it.
  const wait = Math.max(18, ...order.map((o) => {
    const m = team[o.who]!.kit.moves[o.move]!;
    return m.cd && m.cd <= 21 ? Math.min(20, m.cd) : 0;
  }));
  while (clock + SWAP < wait) act(lead, field.fill);
  const round = clock + SWAP;
  const swaps = [...order.filter((o, i) => i === 0 || order[i - 1]!.who !== o.who)];
  const whoAt = (t: number) => {
    const x = t % round;
    let w = swaps[0]!.who;
    for (const s of swaps) if (s.at <= x + 1e-9) w = s.who; else break;
    return w;
  };

  // --- The fight ---
  const running: Running[] = [];
  const ids = new Map<string, number>();
  const until: number[] = [];
  const used = new Map<number, number[]>();
  const known = (buff: Buff, from: number, el?: Element) => {
    // A stand-alone bonus such as Noblesse is one entry whoever wears it.
    const key = `${buff.id}|${buff.stat}|${buff.single ? "" : from}|${el ?? ""}`;
    let n = ids.get(key);
    if (n === undefined) { n = running.length; ids.set(key, n); running.push({ buff, from, ...(el && { el }) }); until.push(-1); }
    return n;
  };
  const start = (buff: Buff, from: number, t: number, el?: Element) => {
    const n = known(buff, from, el);
    if (buff.uses !== undefined) used.set(n, team.map(() => 0));
    until[n] = Math.max(until[n]!, buff.lasts === undefined ? Infinity : t + lasting(buff.lasts, from));
  };
  /** Some bonuses run out after a number of hits. */
  const spare = (n: number, who: number) => {
    const u = used.get(n);
    return !u || u[who]!++ < lasting(running[n]!.buff.uses!, running[n]!.from);
  };
  const lasting = (n: number | string, who: number) => { const m = team[who]!; return read(n, m.kit.id, m.level, m.gear); };

  const nexts = new Map<number, number>();
  const affects = (r: Running, who: number, active: number, t: number) => {
    const b = r.buff;
    if (b.to === "enemy" || b.to === "team") return true;
    if (b.to === "self") return who === r.from && !(b.away && active === who);
    if (b.to === "others") return who !== r.from;
    if (b.to === "next") return nexts.get(r.from) === who;
    return who === active;
  };
  const fits = (r: Running, hit: Hit | undefined, who: number, el: Element, kind?: Reaction) => {
    const b = r.buff, m = team[who]!.kit;
    if (b.weapons && !b.weapons.includes(m.weapon)) return false;
    if (b.who && !b.who.includes(m.element)) return false;
    if (b.stat === "em" && b.el === "swirled") return m.element === r.el;
    const wants = b.el === "swirled" ? r.el : b.el;
    if (wants && wants !== el && (b.stat !== "react")) return false;
    // A bonus to one kind of talent does nothing for a reaction's own damage.
    if (b.type && (!hit || !b.type.includes(hit.type))) return false;
    if (b.stat === "react" && !kind) return false;
    if (b.reaction && (!kind || !b.reaction.includes(kind))) return false;
    return true;
  };
  /** Bonuses to stats are fixed when a snapshot is taken, the enemy's weakness never is. */
  const bonuses = (who: number, t: number) => { const a = whoAt(t); return running.flatMap((r, n) => (until[n]! > t && affects(r, who, a, t) ? [n] : [])); };

  const blows = new Map<string, Blow>();
  const reactions: Fight["reactions"] = {};
  const from = SKIP * round, to = ROUNDS * round;
  const inside = (t: number) => t >= from && t < to;
  const note = (b: Omit<Blow, "times">, t: number) => {
    if (!inside(t)) return;
    const key = `${b.who}|${b.label}|${b.el}|${b.burst?.kind ?? ""}|${b.amp?.kind ?? ""}${b.amp?.by ?? ""}|${b.add ?? ""}|${b.buffs.join()}|${b.hit ? hitId(b.hit) : ""}`;
    const had = blows.get(key);
    if (had) had.times++; else blows.set(key, { ...b, times: 1 });
  };
  const hitIds = new Map<Hit, number>();
  const hitId = (h: Hit) => { let n = hitIds.get(h); if (n === undefined) hitIds.set(h, (n = hitIds.size)); return n; };

  // Everything that will happen, soonest first.
  type Event = { t: number; n: number; run: (t: number) => void };
  const heap: Event[] = [];
  let count = 0;
  const later = (t: number, run: (t: number) => void) => {
    if (t >= to) return;
    const e = { t, n: count++, run };
    let i = heap.push(e) - 1;
    while (i > 0) { const p = (i - 1) >> 1; if (heap[p]!.t < e.t || (heap[p]!.t === e.t && heap[p]!.n < e.n)) break; heap[i] = heap[p]!; i = p; }
    heap[i] = e;
  };
  const next = () => {
    const top = heap[0]!, last = heap.pop()!;
    if (heap.length) {
      let i = 0;
      for (;;) {
        let c = 2 * i + 1;
        if (c >= heap.length) break;
        const less = (a: Event, b: Event) => a.t < b.t || (a.t === b.t && a.n < b.n);
        if (c + 1 < heap.length && less(heap[c + 1]!, heap[c]!)) c++;
        if (!less(heap[c]!, last)) break;
        heap[i] = heap[c]!; i = c;
      }
      heap[i] = last;
    }
    return top;
  };

  // --- Elements on the enemy ---
  const auras: Partial<Record<Element | "quicken" | "frozen", Aura>> = {};
  let last = 0;
  const decay = (t: number) => {
    const dt = t - last; last = t;
    for (const k of Object.keys(auras) as (keyof typeof auras)[]) {
      const a = auras[k]!;
      a.left -= a.rate * dt;
      if (a.left <= 1e-6) delete auras[k];
    }
  };
  const leave = (el: Element, u: number) => {
    const left = 0.8 * u, had = auras[el];
    if (had && had.left >= left) return;
    auras[el] = { left, rate: had ? had.rate : left / (7 + 2.5 * u) };
  };
  const spend = (k: keyof typeof auras, n: number) => {
    const a = auras[k]!, used = Math.min(a.left, n);
    a.left -= used;
    if (a.left <= 1e-6) delete auras[k];
    return used;
  };
  // At most two hits of one kind of reaction per half second from one character.
  const recent = new Map<string, { since: number; n: number }>();
  const boom = (who: number, kind: Reaction, el: Element, t: number) => {
    if (inside(t)) reactions[kind] = (reactions[kind] ?? 0) + 1;
    if (kind === "superconduct") start(BRITTLE, who, t);
    const key = `${who}${kind}${el}`, r = recent.get(key);
    if (r && t - r.since < 0.5) { if (r.n >= 2) return; r.n++; } else recent.set(key, { since: t, n: 1 });
    const b = bonuses(who, t).filter((n) => fits(running[n]!, undefined, who, el, kind) && ["em", "react", "shred"].includes(running[n]!.buff.stat));
    note({ who, burst: { kind, el }, el, buffs: b, label: kind }, t);
  };
  const cores: { t: number; who: number }[] = [];
  const bloom = (who: number, t: number) => {
    if (inside(t)) reactions.bloom = (reactions.bloom ?? 0) + 1;
    cores.push({ t, who });
    if (cores.length > 5) boom(cores.shift()!.who, "bloom", "dendro", t);
    const c = cores.at(-1)!;
    later(t + 6, (now) => { const i = cores.indexOf(c); if (i >= 0) { cores.splice(i, 1); boom(c.who, "bloom", "dendro", now); } });
  };
  let shock: { who: number; next: number } | undefined;
  const shocks = (t: number) => {
    if (!shock || shock.next > t + 1e-6) return;
    if (!auras.hydro || !auras.electro) { shock = undefined; return; }
    boom(shock.who, "electro-charged", "electro", t);
    spend("hydro", 0.4); spend("electro", 0.4);
    shock.next = t + 1;
    later(t + 1, (n) => { decay(n); shocks(n); });
  };
  let fire: { who: number; until: number } | undefined;
  const burn = (t: number) => {
    if (!fire) return;
    if (!auras.dendro && !auras.quicken) { fire = undefined; return; }
    boom(fire.who, "burning", "pyro", t);
    if (auras.dendro) spend("dendro", 0.1); else spend("quicken", 0.1);
    auras.pyro = { left: Math.max(auras.pyro?.left ?? 0, 0.8), rate: 0.8 / 9.5 };
    later(t + 0.25, (n) => { decay(n); burn(n); });
  };

  interface Outcome { amp?: Blow["amp"]; add?: Blow["add"]; any: boolean; electro: boolean }
  const apply = (who: number, el: Element, u: number, t: number): Outcome => {
    const out: Outcome = { any: false, electro: false };
    const did = (k: Reaction) => { out.any = true; if (k !== "bloom" && inside(t) && (k === "vaporize" || k === "melt" || k === "aggravate" || k === "spread" || k === "crystallize" || k === "frozen")) reactions[k] = (reactions[k] ?? 0) + 1; };
    let left = u;
    // An element that was used up in a reaction leaves nothing of itself behind.
    const fresh = () => left >= u - 1e-9;
    if (el === "anemo") {
      for (const x of ["electro", "pyro", "hydro", "cryo"] as const) {
        if (!auras[x] && !(x === "cryo" && auras.frozen)) continue;
        if (left <= 0) break;
        const used = spend(auras[x] ? x : "frozen", left * 0.5);
        left -= used * 2;
        out.any = true; if (x === "electro") out.electro = true;
        for (const [m, buffs] of swirlers.entries()) if (m === who) for (const b of buffs) if (!b.onField || whoAt(t) === who) start(b, who, t, x);
        boom(who, "swirl", x, t);
      }
      return out;
    }
    if (el === "geo") {
      for (const x of ["pyro", "hydro", "electro", "cryo"] as const) if (auras[x]) { spend(x, left * 0.5); did("crystallize"); break; }
      return out;
    }
    if (el === "physical") return out;
    if (el === "electro") {
      if (auras.quicken) { out.add = "aggravate"; did("aggravate"); out.electro = true; }
      if (auras.pyro) { left -= spend("pyro", left); out.electro = true; out.any = true; boom(who, "overload", "pyro", t); }
      else if (auras.cryo || auras.frozen) { left -= spend(auras.cryo ? "cryo" : "frozen", left); out.electro = true; out.any = true; boom(who, "superconduct", "cryo", t); }
      if (left > 0 && auras.dendro) { const q = spend("dendro", left); quicken(q); left -= q; out.any = out.electro = true; }
      // Every core near the enemy pops at once.
      if (cores.length) { const all = cores.splice(0); all.forEach(() => boom(who, "hyperbloom", "dendro", t)); out.any = out.electro = true; }
      if (fresh()) leave("electro", left);
    } else if (el === "hydro") {
      if (auras.pyro) { out.amp = { kind: "vaporize", by: 2 }; did("vaporize"); left -= spend("pyro", left * 2) / 2; }
      if (left > 0 && auras.cryo) { const f = spend("cryo", left); left -= f; auras.frozen = { left: 2 * f, rate: 0.4 }; did("frozen"); }
      if (left > 0 && (auras.dendro || auras.quicken)) { const used = spend(auras.dendro ? "dendro" : "quicken", left * 2); left -= used / 2; out.any = true; bloom(who, t); }
      if (fresh()) leave("hydro", left);
    } else if (el === "pyro") {
      if (cores.length) { const all = cores.splice(0); all.forEach(() => boom(who, "burgeon", "dendro", t)); out.any = true; }
      if (auras.hydro) { out.amp = { kind: "vaporize", by: 1.5 }; did("vaporize"); left -= spend("hydro", left * 0.5) * 2; }
      if (left > 0 && (auras.cryo || auras.frozen)) { out.amp = { kind: "melt", by: 2 }; did("melt"); left -= spend(auras.cryo ? "cryo" : "frozen", left * 2) / 2; }
      if (left > 0 && auras.electro) { left -= spend("electro", left); out.electro = out.any = true; boom(who, "overload", "pyro", t); }
      if (fresh()) { leave("pyro", left); if ((auras.dendro || auras.quicken) && !fire) { fire = { who, until: 0 }; out.any = true; burn(t); } else if (fire) fire.who = who; }
    } else if (el === "cryo") {
      if (auras.pyro) { out.amp = { kind: "melt", by: 1.5 }; did("melt"); left -= spend("pyro", left * 0.5) * 2; }
      if (left > 0 && auras.hydro) { const f = spend("hydro", left); left -= f; auras.frozen = { left: 2 * f, rate: 0.4 }; did("frozen"); }
      if (left > 0 && auras.electro) { left -= spend("electro", left); out.electro = out.any = true; boom(who, "superconduct", "cryo", t); }
      if (fresh()) leave("cryo", left);
    } else if (el === "dendro") {
      if (auras.quicken) { out.add = "spread"; did("spread"); }
      if (auras.electro) { const q = spend("electro", left); quicken(q); left -= q; out.any = out.electro = true; }
      if (left > 0 && auras.hydro) { left -= spend("hydro", left * 0.5) * 2; out.any = true; bloom(who, t); }
      if (fresh()) { leave("dendro", left); if (auras.pyro && !fire) { fire = { who, until: 0 }; out.any = true; burn(t); } }
    }
    // Hydro and Electro can sit side by side and keep shocking.
    if (auras.hydro && auras.electro) {
      out.any = out.electro = true;
      if (!shock) { shock = { who, next: t }; shocks(t); } else shock.who = who;
    }
    return out;
  };
  const quicken = (q: number) => { if (q > (auras.quicken?.left ?? 0)) auras.quicken = { left: q, rate: q / (5 * q + 6) }; };

  // --- Hits, and what answers them ---
  const icd = new Map<string, { since: number; n: number }>();
  const lands = (who: number, h: Hit, t: number) => {
    if (h.gauge === 0 || h.el === "physical") return false;
    if (!h.icd) return true;
    const [seconds, every] = h.icdRule ?? [2.5, 3], key = `${who}${h.icd}`, r = icd.get(key);
    if (!r || t - r.since >= seconds) { icd.set(key, { since: t, n: 1 }); return true; }
    return r.n++ % every === 0;
  };
  interface Live { who: number; s: Summon; until: number; ready: number; turn: number; kept?: number[] }
  const live: Live[] = [];
  const energy = team.map(() => ({ particles: 0, flat: 0 }));
  const particles = (who: number | null, n: number, t: number) => later(t + PICKUP, (now) => {
    if (!inside(now)) return;
    const active = whoAt(now);
    team.forEach((m, i) => { energy[i]!.particles += n * (who === null ? 2 : team[who]!.kit.element === m.kit.element ? 3 : 1) * (i === active ? 1 : 0.6); });
  });

  const strike = (who: number, h: Hit, t: number, label: string, kept?: number[]) => {
    let el: Element = h.el;
    if ((el as string) === "swirled") {
      // It takes on whatever is on the enemy, in this order.
      const found = (["cryo", "pyro", "hydro", "electro"] as const).find((x) => auras[x]) ?? (["pyro", "hydro", "electro", "cryo"] as const).find((x) => els.has(x));
      if (!found) return;
      el = found;
    }
    const put = lands(who, { ...h, el }, t);
    // The hit gets bonuses from a swirl it sets off itself only afterwards.
    const now = bonuses(who, t);
    const react = put ? apply(who, el, h.gauge ?? 1, t) : { any: false, electro: false } as Outcome;
    const kind = react.amp?.kind ?? react.add;
    if (h.mv) {
      const mine = kept ? [...kept, ...now.filter((n) => running[n]!.buff.to === "enemy")] : now;
      note({ who, hit: h, el, ...(react.amp && { amp: react.amp }), ...(react.add && { add: react.add }), buffs: mine.filter((n) => fits(running[n]!, h, who, el, kind) && spare(n, who)), label }, t);
      if (whoAt(t) === who) answer("hit", t, who);
    }
    if (react.any) answer("reaction", t, who);
    if (react.electro && whoAt(t) === who) answer("electroReaction", t, who);
  };
  const answer = (what: NonNullable<Summon["on"]>, now: number, by: number) => {
    for (const l of live) {
      let t = now;
      if (l.s.on !== what || l.until <= t) continue;
      if (l.ready > t + 1e-9) {
        // Normal attacks take a moment, so one that is nearly ready still goes off during the swing.
        if (what !== "normal" || l.ready > t + SWING || l.ready >= l.until) continue;
        t = l.ready;
      }
      // A summon doesn't set itself off.
      if (what === "hit" && by === l.who && l.s.hits[0]![0]!.type === "burst") continue;
      l.ready = t + lasting(l.s.every, l.who);
      fire1(l, t);
    }
  };
  const fire1 = (l: Live, t: number) => {
    const turn = l.turn++ % l.s.hits.length;
    for (const h of l.s.hits[turn]!) if (holds(h, team[l.who]!, facts[l.who]!)) later(t + h.at, (n) => { decay(n); strike(l.who, h, n, l.s.id, l.kept); });
    if (l.s.particles) particles(l.who, l.s.particles, t);
    if (l.s.energy && turn === l.s.hits.length - 1 && inside(t)) energy[l.who]!.flat += l.s.energy;
  };

  const swirlers = team.map((m) => [...(m.kit.always ?? []), ...gearBuffs(m)].filter((b) => b.on === "swirl"));
  team.forEach((m, i) => {
    for (const b of [...(m.kit.always ?? []), ...gearBuffs(m), ...m.shared]) if (!b.on && !b.from && holds(b, m, facts[i]!)) start(b, i, 0);
  });

  for (let r = 0; r < ROUNDS; r++) order.forEach((o, k) => {
    const m = team[o.who]!, mv = m.kit.moves[o.move]!, t0 = r * round + o.at;
    later(t0, () => {
      for (const h of mv.hits ?? []) if (holds(h, m, facts[o.who]!)) later(t0 + h.at, (n) => { decay(n); strike(o.who, h, n, o.move); });
      for (const n of mv.normals ?? []) later(t0 + n, (t) => answer("normal", t, o.who));
      for (const b of mv.buffs ?? []) if (holds(b, m, facts[o.who]!)) later(t0 + (b.after ?? 0) - 1e-4, (n) => start(b, o.who, n));
      for (const b of gearBuffs(m)) if (b.from === o.move) start(b, o.who, t0);
      for (const s of mv.summons ?? []) if (holds(s, m, facts[o.who]!)) {
        const lasts = lasting(s.lasts, o.who), begin = t0 + (s.after ?? 0);
        const old = live.findIndex((l) => l.who === o.who && l.s.id === s.id);
        if (old >= 0) { live[old]!.until = Math.min(live[old]!.until, begin); live.splice(old, 1); }
        const l: Live = { who: o.who, s, until: begin + lasts, ready: begin, turn: 0 };
        // The bonuses of the moment it is cast stay with it.
        later(t0 + Math.min(s.after ?? 0, 0.95), (n) => { if (s.snapshot) l.kept = bonuses(o.who, n).filter((x) => running[x]!.buff.to !== "enemy"); });
        live.push(l);
        if (!s.on) {
          const every = lasting(s.every, o.who);
          for (let t = begin; t < begin + lasts - 1e-6; t += every) later(t, (n) => { if (l.until > n) fire1(l, n); });
        }
      }
      if (mv.particles) particles(o.who, mv.particles, t0 + 0.3);
      for (const e of mv.energy ?? []) if (inside(t0)) team.forEach((x, i) => { if (e.to === "team" || i === o.who) energy[i]!.flat += lasting(e.is.is ?? 1, o.who) * (e.is.times ?? 1) * (e.is.of === "er" ? 2 : 1); });
    });
    if (k > 0 && order[k - 1]!.who !== o.who || (k === 0 && r > 0)) {
      const before = k > 0 ? order[k - 1]!.who : order.at(-1)!.who;
      if (before !== o.who) for (const b of gearBuffs(team[before]!)) if (b.on === "swap") later(t0, (n) => {
        const id = known(b, before);
        if (until[id]! + 10 <= n) { nexts.set(before, o.who); start(b, before, n); }
      });
    }
  });
  while (heap.length) { const e = next(); if (e.t > last) decay(e.t); e.run(e.t); }

  const rounds = ROUNDS - SKIP, held = team.map(() => 0);
  swaps.forEach((s, i) => { held[s.who]! += ((swaps[i + 1]?.at ?? round) - s.at) / round; });
  team.forEach((m, i) => { const w = m.weaponGear; energy[i]!.flat += (w.flat ?? 0) * rounds; if (w.energy) team.forEach((_, j) => { energy[j]!.particles += w.energy! * rounds * 2 * (j === i ? 0.8 : 0.65); }); });
  return {
    seconds: round, buffs: running, order, onField: held,
    blows: [...blows.values()].map((b) => ({ ...b, times: b.times / rounds })),
    energy: energy.map((e) => ({ particles: e.particles / rounds, flat: e.flat / rounds })),
    reactions: Object.fromEntries(Object.entries(reactions).map(([k, v]) => [k, v / rounds])),
  };
}
