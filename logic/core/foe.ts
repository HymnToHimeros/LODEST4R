// What sits on the enemy in games where the whole team fights at once and four kinds of Arts and physical states react with each other.
// Knows no names and no team, only what happens when something is put on top of something else.
export interface Marks {
  /** What each state does, in % of attack before the strength for reactions counts. `n` is how many stacks were there. */
  hits: { burst: number; react(n: number): number; burn(n: number): number; shatter(n: number): number; lift: number; crush(n: number): number; breach(n: number): number };
  /** % more damage taken, by level. */
  shock(n: number, strength: number): number; torn(n: number, strength: number): number;
  /** Resistance lost at once, more per second, and at most, by level. */
  rot(n: number, strength: number): [first: number, step: number, most: number];
  /** Stagger that a lift or a knock down adds. */
  push(strength: number): number;
  /** Seconds a state holds, by level. */
  lasts: { arts: number; vuln: number; heat(n: number): number; electric(n: number): number; cryo(n: number): number; nature(n: number): number; breach(n: number): number };
}
/** What an ability may say about a reaction it forces: seconds it holds, whether physical damage counts more as well, and how much further resistance falls. */
export interface Forced { seconds?: number; wide?: boolean; most?: number }
export interface Hooks<U> { now(): number; deal(u: U, pct: number, el: string, tag: string): void; stagger(u: U, z: number): void; fire(ev: string, u: U, a: Record<string, number | string>): void; strength(u: U): number; /** What is special about every reaction of this kind that somebody sets off. */ makes(u: U, el: string): Forced; changed(): void }
/** The names of the four reactions, by the element that sets them off. */
const STATE: Record<string, string> = { heat: "burn", electric: "shock", cryo: "freeze", nature: "rot" };

export function foe<U>(m: Marks, h: Hooks<U>) {
  let arts: { el: string; n: number; ends: number } | undefined, vuln = 0, vulnEnds = 0, last: { what: string; el?: string } | undefined;
  const on: Record<string, { n: number; since: number; ends: number; from: U; strength: number; /** Resistance that was already lost. */ had: number } & Forced | undefined> = {};
  const has = (k: string) => { const s = on[k]; return s && s.ends > h.now() ? s : undefined; }, stacks = () => (arts && arts.ends > h.now() ? arts.n : 0), open = () => (vulnEnds > h.now() ? vuln : 0);

  function took(u: U, el: string, n: number) { h.changed(); h.fire("took", u, { el, n }); }
  /** One reaction sets in because two elements met, or by force: then it does no damage by itself. The newest one of its kind counts, whatever its level. */
  function react(u: U, el: string, n: number, by?: Forced) {
    const k = STATE[el]!, level = Math.min(4, Math.max(1, n)), had = k === "rot" ? lost() : 0, how: Forced = { ...h.makes(u, el), ...by };
    on[k] = { ...how, n: level, since: h.now(), ends: h.now() + (how.seconds ?? m.lasts[el as "heat"](level)), from: u, strength: h.strength(u), had }; h.changed();
    if (!by) h.deal(u, m.hits.react(level), el, "react"); h.fire("react", u, { el, n: level });
  }
  /** Resistance falls at once by a little and then more every second. A new Corrosion goes on from where the last one was. */
  function lost() { const s = has("rot"); if (!s) return 0; const [first, step, most] = m.rot(s.n, s.strength); return Math.max(s.had, Math.min(most * (s.most ?? 1), Math.max(first, s.had) + step * (h.now() - s.since))); }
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
  /** A physical state. The first one only opens the enemy up, unless it is forced. "state" tells about all of them, "status" about those that did more than that. */
  function status(u: U, k: string, forced: boolean, by = 1) {
    const n = open(); last = { what: k };
    if (k === "vulnerable" || !n && !forced) weaken(u);
    else if (k === "lift" || k === "knock") { h.deal(u, m.hits.lift, "physical", "status"); h.stagger(u, m.push(h.strength(u))); weaken(u); h.fire("status", u, { el: k, n }); }
    else if (n) {
      // The state comes before its damage (measured): what somebody gains by using up the stacks already counts for this very blow.
      vuln = 0; h.changed(); shatter(u); h.fire("status", u, { el: k, n }); h.fire("broken", u, { el: k, n });
      h.deal(u, (k === "crush" ? m.hits.crush(n) : m.hits.breach(n)) * by, "physical", k);
      if (k === "breach") on.torn = { n, since: h.now(), ends: h.now() + m.lasts.breach(n), from: u, strength: h.strength(u), had: 0 };
      h.changed();
    } else return;
    h.fire("state", u, { el: k, n });
  }
  return {
    react, burst, inflict, take, status, lost,
    /** Time stands still: everything that sits on the enemy stays that much longer. */
    wait(sec: number) { if (arts) arts.ends += sec; vulnEnds += sec; for (const s of Object.values(on)) if (s) { s.ends += sec; s.since += sec; } },
    again(u: U) { if (last?.el) inflict(u, last.el); else if (last) status(u, last.what, false); },
    read(k: string): number { if (k === "arts") return stacks(); if (k === "vuln") return open(); if (k in STATE) return stacks() && arts!.el === k ? arts!.n : 0; return has(k)?.n ?? 0; },
    /** Seconds until a state ends. */
    left(k: string): number { const s = has(k); return s ? s.ends - h.now() : 0; },
    /** % more damage it takes from an element. */
    taken(el: string) { const s = has("shock"), t = el === "physical" ? has("torn") : undefined; return (s && (el !== "physical" || s.wide) ? m.shock(s.n, s.strength) : 0) + (t ? m.torn(t.n, t.strength) : 0); },
    tick() { const s = has("burn"); if (s) h.deal(s.from, m.hits.burn(s.n), "heat", "burn"); h.changed(); },
  };
}
