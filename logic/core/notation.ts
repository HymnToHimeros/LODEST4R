// Reads the short notation the kits are written in (see KITS.md) and turns it into something a fight can run. Knows no game.
export type Env = { get(name: string): number };
export type Expr = ((e: Env) => number) & { names?: string[]; text?: string };

/** Sums like 0.24*cd+45 or min(80,2*max(0,ehr-40)), comparisons, and & for "and". Nothing else can be written, so a kit file can never run code. */
export function expr(text: string): Expr {
  const t = text.match(/\d+(?:\.\d+)?|[a-z_]\w*(?:\.[a-z][\w-]*)?|>=|<=|==|[-+*/%()<>,&]/gi) ?? [], names: string[] = [];
  if (t.join("") !== text.replace(/\s/g, "")) throw new Error(`can't read "${text}"`);
  // A minus inside a name (who.march-7th, who.silver-wolf-lv-999) only counts behind a dot, and not in front of a plain number (foe.bane-3). Everywhere else it is a sum.
  const s = t.flatMap((x) => { const less = /^([a-z_].*\..*[a-z])-(\d+)$/i.exec(x); return less && !less[1]!.endsWith("-lv") ? [less[1]!, "-", less[2]!] : [x]; });
  let i = 0;
  const level = (ops: string[], next: () => Expr): Expr => {
    let a = next();
    while (ops.includes(s[i]!)) {
      const op = s[i++]!, l = a, r = next();
      a = op === "+" ? (e) => l(e) + r(e) : op === "-" ? (e) => l(e) - r(e) : op === "*" ? (e) => l(e) * r(e) : op === "/" ? (e) => l(e) / r(e) : op === "%" ? (e) => l(e) % r(e)
        : op === "&" ? (e) => (l(e) && r(e) ? 1 : 0) : op === ">=" ? (e) => +(l(e) >= r(e) - 1e-9) : op === "<=" ? (e) => +(l(e) <= r(e) + 1e-9)
        : op === ">" ? (e) => +(l(e) > r(e) + 1e-9) : op === "<" ? (e) => +(l(e) < r(e) - 1e-9) : (e) => +(Math.abs(l(e) - r(e)) < 1e-9);
    }
    return a;
  };
  const atom = (): Expr => {
    const x = s[i++];
    if (x === undefined) throw new Error(`"${text}" ends too early`);
    if (x === "-") { const a = atom(); return (e) => -a(e); }
    if (x === "(") { const a = all(); if (s[i++] !== ")") throw new Error(`"${text}": a bracket is missing`); return a; }
    if (/^\d/.test(x)) { const n = Number(x); return () => n; }
    if (s[i] === "(") {
      i++; const args = [all()]; while (s[i] === ",") { i++; args.push(all()); }
      if (s[i++] !== ")") throw new Error(`"${text}": a bracket is missing`);
      const f = ({ min: Math.min, max: Math.max, floor: (a: number) => Math.floor(a + 1e-9) } as Record<string, (a: number, b?: number) => number>)[x];
      if (!f) throw new Error(`"${text}": unknown ${x}()`);
      return args.length === 1 ? (e) => f(args[0]!(e)) : (e) => f(args[0]!(e), args[1]!(e));
    }
    if (!/^[a-z_]/i.test(x)) throw new Error(`"${text}": didn't expect ${x}`);
    names.push(x); return (e) => e.get(x);
  };
  const all = (): Expr => level(["&"], () => level([">=", "<=", ">", "<", "=="], () => level(["+", "-"], () => level(["*", "/", "%"], atom))));
  const out = all(); if (i < s.length) throw new Error(`"${text}": didn't expect ${s[i]}`);
  out.names = names; out.text = text; return out;
}

export interface Hit { of: string; main: Expr; near?: Expr; far?: Expr; spread: "one" | "all" | "split" | "bounce"; times?: Expr; tough?: Expr; toughNear?: Expr; tags: string[]; as?: string[]; el?: string; fixed?: [cr: number, cd: number]; p?: [string, number]; who?: string; /** Fights in real time: an attack from the game's own list, and which of its hits. */ move?: string; from?: number; to?: number; daze?: Expr; build?: Expr; /** Fills the anomaly's gauge, but doesn't count for how strong the anomaly gets. */ pale?: boolean }
export type Do =
  | { do: "hit"; hit: Hit; if?: Expr }
  | { do: "boost"; stat: string; by: Expr; to: string; lasts?: [number, string]; stacks: number; /** Every stack has its own time. */ each?: boolean; on?: string[]; if?: Expr; key: string; same?: string }
  | { do: "count"; name: string; op: string; by: Expr; to?: string; if?: Expr }
  | { do: "other"; what: string; args: string[]; by?: Expr; if?: Expr };
export interface Move { /** Seconds until it can be used again. */ wait?: number; name: string; does: Do[]; energy?: number; sp?: number; cost: number; /** Seconds, in games that run in real time. */ time?: number; /** Seconds of it for which everything else stands still. */ still?: number; /** Seconds until the last blow of a string lands. What comes after that is only recovery. */ lands?: number; /** Seconds after which somebody else can take over while this one finishes. */ leaves?: number; /** What kinds of attacks from the game's list it uses, besides its own name. */ kinds?: string[] }
/** Every flag that any kit carries: asking somebody for one they don't have is a no, not a mistake. */
export const FLAGS = new Set<string>();
export interface Kit { id: string; base: string; flags: Set<string>; stays: number; energy: { max: number; counter?: string; cap: number }; /** How much charge their ultimate takes, where it isn't a full bar like everybody's. */ ult?: number; moves: Map<string, Move>; on: Map<string, Do[]>; always: Extract<Do, { do: "boost" }>[]; use: { move: string; if?: Expr; /** Comes before leaving skill points to somebody else. */ must?: boolean }[]; lock?: Expr; hold?: Expr; /** What is special about a reaction they set off, by element, however it came about. */ makes?: Record<string, string[]>; /** While this is true they can't attack by themselves. */ idle?: Expr; /** While this is true their basic attacks are something else, so they can't land a finisher. */ changed?: Expr; /** Their abilities ask how long the team wants to wait (`need`). */ patient?: boolean; /** In a relay: while this is true they can hand over with everything that belongs to it, without spending what usually pays for it. */ passes?: Expr; cost?: { by: Expr; if?: Expr }; reserve: number; maxsp: number; /** Skill Points the last blow of a string brings. */ gives: number; /** Seconds a finisher takes. */ fin: number; counters: Set<string>; text: string }

const STATS = new Set("atk atkf hp hpf def spd spdf cr cd dmg res pen vuln be eff true el final sb sbself luster dotkind early err ehr imp impf ap am er daze bu ano dis stun stirs sheer sf mult deff lac abl apg anocr anocd amf shred weak dec amp tbb expl rpen rcr rcd wear".split(" "));
const OF = new Set("atk hp def joy flat lend lendx breakdmg superbreak truedmg imp ap flat ano bloom".split(" "));
const WORDS = new Set("heal do energy adv clock timer stop hold go delay dot burst lose aha aha20 punch force again echo repeat turnon full extend dec ask fill polar quick shield veil tell shut proc mark con pop inflict react take again vulnerable lift knock crush breach link back cue hasten burstof capture flash drop used turn implant ticked sap sooner flick press".split(" "));
/** Splits at "/" outside brackets: main target, its neighbours, everybody else. */
const parts = (s: string) => { const out = [""]; let d = 0; for (const c of s) { if (c === "(") d++; if (c === ")") d--; if (c === "/" && !d) out.push(""); else out[out.length - 1] += c; } return out; };

function one(text: string, n: number, move?: Move): Do | undefined {
  const [body, cond] = text.split(/\s+if\s+/) as [string, string?], w = body.trim().replace(/ x (?=[a-z(\d])/g, " x").split(/\s+/), maybe = cond ? { if: expr(cond.trim()) } : {}, first = w[0]!;
  if (first.startsWith("@")) {
    const m = first.match(/^@([a-z]+\d*)(?:\/(\d+)(?:-(\d+))?)?$/); if (!m) throw new Error(`can't read "${first}"`);
    const hit: Hit = { of: "move", move: m[1]!, main: expr("1"), spread: "one", tags: [], ...(m[2] ? { from: Number(m[2]), to: Number(m[3] ?? m[2]) } : {}) };
    for (const x of w.slice(1)) if (/^x[\d(.a-z]/.test(x)) hit.main = expr(x.slice(1)); else if (x.startsWith("as=")) hit.as = x.slice(3).split(","); else if (x.startsWith("el=")) hit.el = x.slice(3); else if (x === "pale") hit.pale = true; else throw new Error(`"${text}": what is ${x}?`);
    return { do: "hit", hit, ...maybe };
  }
  if (move && w.length === 1 && /^t[\d.]+$/.test(first)) { move.time = Number(first.slice(1)); return; }
  if (move && w.length === 1 && /^still[\d.]+$/.test(first)) { move.still = Number(first.slice(5)); return; }
  if (move && w.length === 1 && /^lands[\d.]+$/.test(first)) { move.lands = Number(first.slice(5)); return; }
  if (move && w.length === 1 && /^s[\d.]+$/.test(first)) { move.leaves = Number(first.slice(1)); return; }
  if (move && first === "cost" && w.length === 2) { move.cost = Number(w[1]); return; }
  // Seconds until it can be used again.
  if (move && first === "wait" && w.length === 2) { move.wait = Number(w[1]); return; }
  if (OF.has(first)) {
    let k = 1, who: string | undefined; if (first === "lendx") who = w[k++];
    const v = parts(w[k++]!), hit: Hit = { of: first === "lendx" ? "lend" : first === "bloom" ? "ano" : first, main: expr(v[0]!), spread: "one", tags: [] };
    if (v[1]) hit.near = expr(v[1]); if (v[2]) hit.far = expr(v[2]); if (who) hit.who = who;
    if (first === "superbreak") hit.tough = expr(w[k++]!);
    for (; k < w.length; k++) {
      const x = w[k]!;
      if (x === "all" || x === "split") hit.spread = x; else if (x === "one") { /* one target after all */ } else if (/^x[\d(]/.test(x)) { hit.times = expr(x.slice(1)); if (hit.spread !== "all" && !w.includes("one")) hit.spread = "bounce"; }
      else if (/^b[\d(]/.test(x)) { const b = parts(x.slice(1)); hit.tough = expr(b[0]!); if (b[1]) hit.toughNear = expr(b[1]); }
      else if (x.startsWith("as=")) hit.as = x.slice(3).split(","); else if (x.startsWith("el=")) hit.el = x.slice(3);
      else if (/^cr\d/.test(x)) hit.fixed = [Number(x.slice(2)), Number(w[++k]!.slice(2))]; else if (/^z[\d(]/.test(x)) hit.daze = expr(x.slice(1)); else if (/^u[\d(]/.test(x)) hit.build = expr(x.slice(1)); else if (/^p(min)?\d/.test(x)) hit.p = [x.startsWith("pmin") ? "min" : "is", Number(x.replace(/\D/g, ""))];
      else if (/^e\d/.test(x) && move) move.energy = Number(x.slice(1)); else if (x === "of") { hit.who = w[++k]; } else throw new Error(`"${text}": what is ${x}?`);
    }
    return { do: "hit", hit, ...maybe };
  }
  if (first.startsWith("+")) {
    const stat = first.slice(1); if (!STATS.has(stat)) throw new Error(`"${text}": unknown boost ${stat}`);
    const out: Do = { do: "boost", stat, by: expr(w[1]!), to: w[2]!, stacks: 1, key: `${stat}#${n}`, same: [stat, w[1], w[2], ...w.slice(3).filter((x) => x.startsWith("on="))].join(" "), ...maybe };
    for (const x of w.slice(3)) if (/^[\d.]+[tcfus]$/.test(x)) out.lasts = [parseFloat(x), x.at(-1)!]; else if (x === "now" || x === "now2") out.lasts = [0, x]; else if (/^x\d+$/.test(x)) out.stacks = Number(x.slice(1)); else if (x === "each") out.each = true; else if (x.startsWith("on=")) out.on = x.slice(3).split(","); else throw new Error(`"${text}": what is ${x}?`);
    return out;
  }
  if (w.length === 1 && /^e\d+$/.test(first)) { if (!move) throw new Error(`"${text}" only belongs in a move`); move.energy = Number(first.slice(1)); return; }
  if (first === "sp0") { move!.sp = 0; return; }
  if (WORDS.has(first)) {
    const out: Do = { do: "other", what: first, args: w.slice(1), ...maybe };
    const at: Record<string, number> = { do: 2, energy: 1, adv: 1, clock: 2, timer: 2, delay: 1, dot: 2, burst: 1, lose: 1, aha: 1, aha20: 1, punch: 1, echo: 1, repeat: 1, force: 2, extend: 1, dec: 1, fill: 1, polar: 1, shut: 1, con: 1, mark: 2, pop: 2, react: 2, vulnerable: 1, lift: 1, knock: 1, crush: 1, breach: 1, back: 1, hasten: 1, burstof: 2, capture: 1, flash: 1, implant: 1, ticked: 1, sap: 1, sooner: 2, flick: 2, press: 1 }, v = w[at[first] ?? 99];
    // "do fua 0.6" plays it at 60%; "do basic3 astra-yao" lets somebody else do it.
    if (v !== undefined && !(first === "do" && /^[a-z][\w-]*$/.test(v) && !/^(frac|scale)$/.test(v))) out.by = expr(v.replace(/%$/, ""));
    return out;
  }
  const c = first.match(/^([a-z][a-z0-9]*)([-+=])(.+)$/); if (!c) throw new Error(`can't read "${text}"`);
  return { do: "count", name: c[1]!, op: c[2]!, by: expr(c[3]!), ...(w[1] ? { to: w[1] } : {}), ...maybe };
}

/** Statement lists are split at ";". */
const list = (text: string, move?: Move): Do[] => text.split(";").map((s) => s.trim()).filter(Boolean)
  // "@n1~3" are three attacks in a row.
  .flatMap((s) => { const m = /^@([a-z]+)(\d+)~(\d+)(.*)$/.exec(s); return m ? Array.from({ length: Number(m[3]) - Number(m[2]) + 1 }, (_, i) => `@${m[1]}${Number(m[2]) + i}${m[4]}`) : [s]; }).map((s, i) => one(s, i, move)).filter((d): d is Do => !!d);

export function kits(text: string): Map<string, Kit> {
  const all = new Map<string, Kit>();
  for (const block of text.split(/^# /m).slice(1)) {
    const [head, ...rows] = block.trim().split("\n"), [id, base, ...flags] = head!.trim().split(/\s+/), e = flags.find((f) => f.startsWith("e="))?.slice(2).split(":") ?? [];
    const named = e.length > 1;
    const val = (k: string, or: number) => Number(flags.find((f) => f.startsWith(k + "="))?.slice(k.length + 1) ?? or);
    for (const f of flags) if (!f.includes("=")) FLAGS.add(f);
    if (base === "set") FLAGS.add(`set-${id}`);
    const kit: Kit = { id: id!, base: base!, flags: new Set(flags.filter((f) => !f.includes("="))), stays: flags.includes("stay2") ? 2 : flags.includes("stay1") ? 1 : 0, energy: named ? { counter: e[0]!, max: Number(e[1]), cap: Number(e[2]) } : { max: Number(e[0] ?? 0), cap: Number(e[0] ?? 0) + val("over", 0) }, ...(val("ult", 0) ? { ult: val("ult", 0) } : {}), moves: new Map(), on: new Map(), always: [], use: [], reserve: val("reserve", 0), maxsp: val("maxsp", 0), gives: val("gives", 0), fin: val("fin", 0), counters: new Set(), text: block };
    if (named) kit.counters.add(e[0]!);
    for (const row of rows) {
      const line = row.trim(); if (!line || line.startsWith("//")) continue;
      const k = line.indexOf(":"), name = line.slice(0, k).trim(), rest = line.slice(k + 1).trim();
      try {
        if (k < 0) throw new Error("no colon");
        if (name === "use" && /\bneed\b/.test(rest)) kit.patient = true;
        if (name === "use") kit.use = rest.split(",").map((u) => { const [m, c] = u.trim().split(/\s+if\s+/) as [string, string?]; return { move: m.replace("!", ""), ...(c ? { if: expr(c) } : {}), ...(m.endsWith("!") ? { must: true } : {}) }; });
        else if (name === "always") kit.always.push(...(list(rest) as Kit["always"]).map((b, i) => { if (b.do !== "boost") throw new Error("only boosts can always be there"); return { ...b, key: `${b.stat}@${kit.always.length + i}` }; }));
        else if (name === "lock") kit.lock = expr(rest.replace(/^ult if /, "")); else if (name === "hold") kit.hold = expr(rest); else if (name === "passes") kit.passes = expr(rest); else if (name === "idle") kit.idle = expr(rest); else if (name === "changed") kit.changed = expr(rest); else if (name === "makes") kit.makes = Object.fromEntries(rest.split(";").map((x) => x.trim().split(/\s+/)).map(([el, ...how]) => [el!, how]));
        else if (name === "cost") { const [n, c] = rest.split(" if ") as [string, string?]; kit.cost = { by: expr(n), ...(c ? { if: expr(c) } : {}) }; }
        else if (name === "start" || name === "tech" || name === "tech1" || name.startsWith("on ")) { const ev = name.replace("on ", ""); kit.on.set(ev, [...(kit.on.get(ev) ?? []), ...list(rest)]); }
        else { const m: Move = { name, does: [], cost: 0 }; if (name === "basic") m.sp = 1; if (name === "skill") m.sp = -1; m.does = list(rest, m); kit.moves.set(name, m); }
      } catch (err) { throw new Error(`${id}, "${name}": ${(err as Error).message}`); }
    }
    for (const m of kit.moves.values()) m.kinds = [...new Set(m.does.flatMap((d) => (d.do === "hit" && d.hit.move ? [d.hit.move.replace(/\d+$/, "")] : [])))].filter((k) => k !== m.name.replace(/\d+$/, ""));
    // The same boost given by two abilities is one boost that starts again, not two that add up.
    for (const does of [...[...kit.moves.values()].map((m) => m.does), ...kit.on.values()]) {
      const seen = new Map<string, number>();
      for (const d of does) if (d.do === "boost" && !d.lasts?.[1].startsWith("now")) { const same = d.same!, k = seen.get(same) ?? 0; seen.set(same, k + 1); d.key = `=${id}/${same}/${k}`; }
    }
    for (const m of kit.moves.values()) { m.cost ||= Math.max(0, -(m.sp ?? 0)); for (const d of m.does) if (d.do === "count" && d.name === "sp" && d.op === "-") { try { m.cost += d.by({ get: () => { throw new Error('moves'); } }); } catch { m.cost += 1; } } }
    for (const d of [...kit.moves.values()].flatMap((m) => m.does).concat([...kit.on.values()].flat())) if (d.do === "count" && !d.to) kit.counters.add(d.name);
    all.set(id!, kit);
  }
  return all;
}
