// Works out what constellations change, in the three strongest teams of every character.
// Usage: node logic/tools/steps.ts <gcsim> <results file> [only these characters, with commas]
import { readFileSync, writeFileSync } from "node:fs";
import { bests, data, five, hash, orderOf, write } from "./common.ts";
import { many, play, type Played } from "./play.ts";

const [, , gcsim, from, only] = process.argv as string[], some = only ? data.people.filter((p) => only.split(",").includes(p.id)) : data.people, file = new URL("../genshin/steps.json", import.meta.url);
const rows = bests<Played & { key: string; team: string[]; order: string[] }>(from!);
const now = new Map(data.known.map((k) => write(k.team)).filter((w) => w.length).map((w) => [hash(w), true]));
const good = rows.filter((r) => now.has(r.key) && r.dps > 0).sort((a, b) => b.dps - a.dps);
const jobs: { id: string; con: number; r: (typeof rows)[number] }[] = [];
for (const p of some) {
  const mine = good.filter((r) => r.team.includes(p.id));
  // Main fighters are judged in teams built around them.
  const lead = mine.filter((r) => r.carry === p.id), use = (lead.length >= 3 ? lead : mine).slice(0, 3);
  for (const r of use) for (const con of five(p.id) ? [0, 1, 2, 4, 6] : p.id.startsWith("traveler-") ? [] : [0, 1, 2, 4, 6]) jobs.push({ id: p.id, con, r });
}
console.log(jobs.length, "fights");
const got = await many(jobs, async ({ id, con, r }) => {
  const known = data.known.find((k) => [...k.team].sort().join() === r.team.join())!;
  const s = write(known.team, { con: (x) => (x === id ? con : five(x) ? 0 : 6) }).find((x) => x.carry === r.carry);
  if (!s) return 0;
  const text = [s.text, ...s.orders].find((t) => orderOf(t).join() === r.order.filter((x) => x !== "while").join()) ?? s.text;
  return (await play(gcsim!, { ...s, text, orders: [] }, 60, 60, true, r.rolls)).dps;
});
const steps: Record<string, Record<string, number>> = only ? JSON.parse(readFileSync(file, "utf8")) : {};
for (const p of some) {
  const usual = five(p.id) ? 0 : 6, mine = jobs.map((j, i) => ({ ...j, dps: got[i]! })).filter((j) => j.id === p.id && j.dps);
  const own: Record<string, number> = {};
  let last = 0;
  for (const con of [0, 1, 2, 4, 6]) {
    const x = mine.filter((j) => j.con === con).map((j) => j.dps / (mine.find((b) => b.r === j.r && b.con === usual)?.dps ?? Infinity)).sort((a, b) => a - b);
    // The middle one of three, and never less than the constellation before.
    if (x.length) { last = Math.max(last, x[x.length >> 1]!); own[con] = Math.round(last * 1000) / 1000; }
  }
  // Nobody's constellations do nothing at all: those we wrote for the simulator ourselves are just without them. Better to say nothing then.
  if (Object.values(own).some((x) => x !== 1)) { if (usual === 6) for (const c in own) own[c] = Math.min(own[c]!, 1); steps[p.id] = own; }
}
writeFileSync(file, "{\n" + Object.entries(steps).map(([k, v]) => `  ${JSON.stringify(k)}: ${JSON.stringify(v)}`).join(",\n") + "\n}\n");
