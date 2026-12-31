// What sits on the enemy in games where the whole team fights at once and four kinds of Arts and physical states react with each other.
// Knows no names and no team, only what happens when something is put on top of something else.
export interface Marks {
  /** What each state does, in % of attack before the strength for reactions counts. `n` is how many stacks were there. */
  hits: { burst: number; react(n: number): number; burn(n: number): number; shatter(n: number): number; lift: number; crush(n: number): number; breach(n: number): number };
  /** % more damage taken, by level. */
  shock(n: number, strength: number): number; torn(n: number, strength: number): number;
  /** Resistance lost, by level and seconds since it began. */
  rot(n: number, strength: number, since: number): number;
  /** Seconds a state holds, by level. */
  lasts: { arts: number; vuln: number; heat(n: number): number; electric(n: number): number; cryo(n: number): number; nature(n: number): number; breach(n: number): number };
}
export interface Hooks<U> { now(): number; deal(u: U, pct: number, el: string, tag: string): void; stagger(u: U, z: number): void; fire(ev: string, u: U, a: Record<string, number | string>): void; strength(u: U): number; changed(): void }
/** The names of the four reactions, by the element that sets them off. */
const STATE: Record<string, string> = { heat: "burn", electric: "shock", cryo: "freeze", nature: "rot" };

export function foe<U>(m: Marks, h: Hooks<U>) {
  let arts: { el: string; n: number; ends: number } | undefined, vuln = 0, vulnEnds = 0, last: { what: string; el?: string } | undefined;
  const on: Record<string, { n: number; since: number; ends: number; from: U; strength: number } | undefined> = {};
  const has = (k: string) => { const s = on[k]; return s && s.ends > h.now() ? s : undefined; }, stacks = () => (arts && arts.ends > h.now() ? arts.n : 0), open = () => (vulnEnds > h.now() ? vuln : 0);

  function took(u: U, el: string, n: number) { h.changed(); h.fire("took", u, { el, n }); }
  /** One reaction sets in, by force or because two elements met. */
  function react(u: U, el: string, n: number, seconds?: number) {
    const k = STATE[el]!, was = has(k), level = Math.min(4, Math.max(1, n, was?.n ?? 0)), ends = h.now() + (seconds ?? m.lasts[el as "heat"](level));
    on[k] = { n: level, since: was?.since ?? h.now(), ends: Math.max(ends, was?.ends ?? 0), from: u, strength: h.strength(u) }; h.changed();
    h.deal(u, m.hits.react(Math.max(1, n)), el, "react"); h.fire("react", u, { el, n: level });
  }
  function burst(u: U, el: string, by = 1) { h.deal(u, m.hits.burst * by, el, "burst"); h.fire("burst", u, { el }); }
  function inflict(u: U, el: string) {
    last = { what: "inflict", el }; const n = stacks();
    if (n && arts!.el !== el) { const old = arts!.el; arts = undefined; took(u, old, n); react(u, el, n); return; }
    arts = { el, n: Math.min(4, n + 1), ends: h.now() + m.lasts.arts }; h.changed(); if (n) burst(u, el); h.fire("inflict", u, { el, n: arts.n });
  }
  function take(u: U, k: string): number {
    if (k === "arts") { const n = stacks(); if (n) { const el = arts!.el; arts = undefined; took(u, el, n); } return n; }
    const s = has(k); if (!s) return 0; on[k] = undefined; took(u, k, s.n); return s.n;
  }
  /** Anything physical breaks the ice. */
  function shatter(u: U) { const n = take(u, "freeze"); if (n) h.deal(u, m.hits.shatter(n), "physical", "shatter"); }
  function weaken(u: U) { shatter(u); vuln = Math.min(4, open() + 1); vulnEnds = h.now() + m.lasts.vuln; h.changed(); h.fire("vuln", u, { n: vuln }); }
  /** A physical state. The first one only opens the enemy up, unless it is forced. */
  function status(u: U, k: string, forced: boolean, by = 1) {
    const n = open(); last = { what: k }; if (!n && !forced) { weaken(u); return; }
    if (k === "lift" || k === "knock") { h.deal(u, m.hits.lift, "physical", "status"); h.stagger(u, 10); weaken(u); h.fire("status", u, { el: k, n }); return; }
    if (!n) return; vuln = 0; shatter(u); h.deal(u, (k === "crush" ? m.hits.crush(n) : m.hits.breach(n)) * by, "physical", k);
    if (k === "breach") on.torn = { n, since: h.now(), ends: h.now() + m.lasts.breach(n), from: u, strength: h.strength(u) };
    h.changed(); h.fire("status", u, { el: k, n }); h.fire("broken", u, { el: k, n });
  }
  return {
    react, burst, inflict, take, weaken, status,
    again(u: U) { if (last?.el) inflict(u, last.el); else if (last) status(u, last.what, false); },
    read(k: string): number { if (k === "arts") return stacks(); if (k === "vuln") return open(); if (k in STATE) return stacks() && arts!.el === k ? arts!.n : 0; return has(k)?.n ?? 0; },
    /** % more damage it takes from an element, and resistance it lost. */
    taken(el: string) { const s = has(el === "physical" ? "torn" : "shock"); return s ? (el === "physical" ? m.torn : m.shock)(s.n, s.strength) : 0; },
    lost() { const s = has("rot"); return s ? m.rot(s.n, s.strength, h.now() - s.since) : 0; },
    tick() { const s = has("burn"); if (s) h.deal(s.from, m.hits.burn(s.n), "heat", "burn"); h.changed(); },
  };
}
