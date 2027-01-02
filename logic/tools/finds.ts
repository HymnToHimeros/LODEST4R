// Picks the core's own best ideas for every main fighter, so they can be played out in full. Those that passed before stay in.
// Usage: node logic/tools/finds.ts <trials file> <how many per fighter>
import { writeFileSync } from "node:fs";
import { data, finds, key, people } from "./common.ts";
import { trials } from "./learn.ts";
import { ALIVE } from "../genshin/index.ts";
import { fits } from "../core/teams.ts";

const [, , file, amount] = process.argv as string[];
const known = new Set(data.known.map((k) => key(k.team)));
const value = (t: { team: string[]; dps: number }) => t.dps * ALIVE[Math.min(2, t.team.reduce((a, id) => a + (people.get(id)!.stays ?? 0), 0))]!;
// Whether a team is clearly better than the known ones shows only once it was fought out, so that isn't asked here (dps: Infinity).
// The same four can be led by different people. The strongest way counts.
const best = new Map<string, { lead: string; team: string[]; value: number }>();
for (const t of trials(file!)) { const k = key(t.team), v = value(t); if (v > (best.get(k)?.value ?? 0)) best.set(k, { lead: t.lead, team: t.team, value: v }); }
const picked: string[][] = [];
for (const lead of new Set([...best.values()].map((t) => t.lead))) for (const leaked of [false, true]) {
  const pool = [...best.values()].filter((t) => t.lead === lead && !known.has(key(t.team)) && t.team.some((id) => people.get(id)!.unreleased) === leaked && fits(data, { team: t.team, lead: t.lead, dps: Infinity, share: [], by: "thought" }, undefined, true)), mine: typeof pool = [];
  // Teams that are nearly the same as one already picked have to be clearly better, so that small accounts get choices too.
  const worth = (t: (typeof pool)[number]) => t.value * 0.94 ** mine.filter((m) => m.team.filter((x) => t.team.includes(x)).length === 3).length;
  while (mine.length < Number(amount) / (leaked ? 4 : 1) && pool.length) {
    let at = 0; for (let i = 1; i < pool.length; i++) if (worth(pool[i]!) > worth(pool[at]!)) at = i;
    mine.push(pool.splice(at, 1)[0]!);
  }
  picked.push(...mine.map((t) => [lead, ...t.team.filter((x) => x !== lead)]));
}
const now = new Set(picked.map(key)); picked.push(...finds.filter((t) => !now.has(key(t)) && !known.has(key(t))));
writeFileSync(new URL("../genshin/finds.json", import.meta.url), "[\n" + picked.map((t) => "  " + JSON.stringify(t)).join(",\n") + "\n]\n");
console.log(picked.length, "own teams");
