// Learns from every team tried so far who makes whom stronger, and writes logic/genshin/learned.json.
// Usage: node logic/tools/learn.ts <trials file> <results file>|check   With "check", a tenth is held back and the core has to predict it.
import { readFileSync, writeFileSync } from "node:fs";
import { traits } from "../core/learned.ts";
import { LETTER } from "../genshin/index.ts";
import { people } from "./common.ts";

export interface Trial { lead: string; team: string[]; dps: number }
export const element = (id: string) => LETTER[people.get(id)!.element!.toLowerCase()]!;
export const trials = (file: string): Trial[] => [...new Map(readFileSync(file, "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l) as Trial).filter((t) => t.dps > 0).map((t) => [`${t.lead}|${t.team.join()}`, t])).values()];
/** How readily each kind of trait is believed: general ones need little proof, very specific ones a lot. */
const DOUBT: Record<string, number> = { l: 0.1, p: 0.3, q: 1, w: 1.5, e: 2, m: 2, h: 1, d: 2.5, f: 3.5 };

/** Least squares with doubt, solved step by step (conjugate gradients). */
export function learn(rows: Trial[], steps = 60, kind = element) {
  const ids = new Map<string, number>(), names: string[] = [];
  const at = rows.map((r) => traits(r.lead, r.team.filter((x) => x !== r.lead), kind).map((t) => { let i = ids.get(t); if (i === undefined) { i = names.length; ids.set(t, i); names.push(t); } return i; }));
  const y = rows.map((r) => Math.log(r.dps)), base = y.reduce((a, b) => a + b, 0) / y.length, doubt = names.map((n) => DOUBT[n[0]!]!);
  const mul = (v: Float64Array) => {
    const out = v.map((x, i) => x * doubt[i]!);
    for (const row of at) { let s = 0; for (const i of row) s += v[i]!; for (const i of row) out[i]! += s; }
    return out;
  };
  const w = new Float64Array(names.length), r = new Float64Array(names.length);
  at.forEach((row, k) => { for (const i of row) r[i]! += y[k]! - base; });
  let p = r.slice(), rr = r.reduce((a, x) => a + x * x, 0);
  for (let s = 0; s < steps; s++) {
    const q = mul(p), a = rr / q.reduce((t, x, i) => t + x * p[i]!, 0);
    for (let i = 0; i < w.length; i++) { w[i]! += a * p[i]!; r[i]! -= a * q[i]!; }
    const n = r.reduce((t, x) => t + x * x, 0);
    p = p.map((x, i) => r[i]! + (n / rr) * x); rr = n;
  }
  return { base: Math.round(base * 1000), weights: Object.fromEntries(names.map((n, i) => [n, Math.round(w[i]! * 1000)] as const).filter((x) => x[1])) };
}

if (process.argv[1]!.endsWith("learn.ts")) {
  const { expect } = await import("../core/learned.ts");
  const all = trials(process.argv[2]!);
  if (process.argv[3] === "check") {
    const kept = all.filter((_, i) => i % 10 === 0), l = learn(all.filter((_, i) => i % 10));
    const off = kept.map((t) => Math.abs(expect(l, t.lead, t.team.filter((x) => x !== t.lead), element) / t.dps - 1)).sort((a, b) => a - b);
    let good = 0, of = 0;
    for (const lead of new Set(kept.map((t) => t.lead))) for (const list of [kept.filter((t) => t.lead === lead)]) for (let i = 0; i < list.length; i++) for (let j = 0; j < i; j++) {
      const a = list[i]!, b = list[j]!; if (Math.abs(Math.log(a.dps / b.dps)) < 0.1) continue;
      const e = (t: Trial) => expect(l, t.lead, t.team.filter((x) => x !== t.lead), element);
      of++; good += Number(e(a) > e(b) === a.dps > b.dps);
    }
    console.log(`${all.length} teams, ${kept.length} held back: half are off by less than ${(off[off.length >> 1]! * 100).toFixed(1)}%, nine in ten by less than ${(off[Math.floor(off.length * 0.9)]! * 100).toFixed(1)}%; the better of two teams is named right ${(good / of * 100).toFixed(1)}% of the time`);
  } else {
    const l = learn(all), lift: Record<string, number> = {}, by = new Map<string, number[]>();
    l.weights = Object.fromEntries(Object.entries(l.weights).filter(([k, x]) => k[0] === "l" || Math.abs(x) > 4));
    // Quick fights use the same artifact rolls for everybody. This is what full fights came to instead.
    for (const r of readFileSync(process.argv[3]!, "utf8").split("\n").filter(Boolean).map((x) => JSON.parse(x))) if (r.dps && l.weights[`l:${r.carry}`] !== undefined)
      by.set(r.carry, [...(by.get(r.carry) ?? []), r.dps / expect(l, r.carry, r.team.filter((x: string) => x !== r.carry), element)]);
    for (const [lead, x] of by) lift[lead] = Math.round(x.sort((a, b) => a - b)[x.length >> 1]! * 1000) / 1000;
    writeFileSync(new URL("../genshin/learned.json", import.meta.url), JSON.stringify({ teams: all.length, ...l, lift }) + "\n");
    console.log(all.length, "teams,", Object.keys(l.weights).length, "weights; full fights against expected:", Object.values(lift).sort((a, b) => a - b).filter((_, i, a) => i % 12 === 0 || i === a.length - 1).join(" "));
  }
}
