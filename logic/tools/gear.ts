// Tries every weapon and artifact set on every character, in their strongest teams, and notes what does better.
// Usage: node logic/tools/gear.ts <gcsim> <results file> <weapons file: [id, class, rarity] per weapon> <sets, comma separated> [only these characters, with commas]
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { bests, data, key, orderOf, people, write } from "./common.ts";
import { many, play, type Played } from "./play.ts";
import { ALIVE } from "../genshin/index.ts";
import { simName } from "./build.ts";
import { suited, wear } from "./suit.ts";

const [, , gcsim, from, arms, sets, only] = process.argv as string[], some = only ? data.people.filter((p) => only.split(",").includes(p.id)) : data.people, file = new URL("../genshin/better.json", import.meta.url);
const weapons = JSON.parse(readFileSync(arms!, "utf8")) as [string, string, number][];
const names: Record<string, string> = JSON.parse(readFileSync(new URL("../genshin/gear.json", import.meta.url), "utf8"));
/** From the battle pass or wishes only, so nobody is assumed to have them more than once. */
const ONCE = new Set(["serpentspine", "deathmatch", "wolffang", "theblacksword", "solarpearl", "theviridescenthunt", "sacrificialjade", "scionoftheblazingsun", "talkingstick", "balladofthefjords", "jadevista", "frostbreath", "clashofkings", "hereticsmoltenblade", "forgedbythegoldenmelody", "thealleyflash", "thewidsith"]);
for (const w of ONCE) if (!weapons.some((x) => x[0] === w)) throw new Error(`No weapon called ${w}`);
/** Works only while an enemy has more than half of its health, which is all the time here and half the time in the game. */
const EASY = new Set(["braveheart"]);
/** Five stars that a quest gives away, with every copy that refines them. */
const GIVEN = new Set(["exaiphanesblade"]);
const stars = new Map(weapons.map((w) => [w[0], w[2]])), once = (w: string) => ONCE.has(w) || (stars.get(w) === 5 && !GIVEN.has(w));
type Row = Played & { team: string[]; key: string; order: string[] };
const best = new Map<string, Row>();
for (const r of bests<Row>(from!)) if (r.dps) best.set(key(r.team), r);
const rows = [...best.values()].map((r) => ({ r, v: r.dps * ALIVE[Math.min(2, r.team.reduce((a, id) => a + (people.get(id)!.stays ?? 0), 0))]! })).sort((a, b) => b.v - a.v).map((x) => x.r);
/** The two strongest teams of everybody. */
const strong = new Map<string, Row[]>();
for (const p of some) {
  // In the role somebody usually has: Bennett deals the most damage in four of his five hundred teams, and those say nothing about him.
  const mine = rows.filter((r) => r.team.includes(p.id)), lead = mine.filter((r) => r.carry === p.id);
  strong.set(p.id, (lead.length * 2 >= mine.length ? lead : mine.filter((r) => r.carry !== p.id)).slice(0, 2));
}
/** The results file keeps the gear of a team and not its timing. With another timing somebody seems to need a weapon that gives energy, so the timing is worked out once more first. */
const timed = new Map(await many([...new Set([...strong.values()].flat())], async (r) => {
  const s = write(r.team).find((x) => x.carry === r.carry); if (!s) return [r, undefined] as const;
  const text = [s.text, ...s.orders].find((t) => orderOf(t).join() === r.order.join()) ?? s.text;
  return [r, await suited(gcsim!, wear({ ...s, text }, r.gear, once), r.rolls, 12, [2])] as const;
}));
console.log(timed.size, "teams timed");
interface Job { id: string; r: Played; weapon?: [string, number]; set?: string }
const jobs: Job[] = [];
for (const p of some) {
  for (const row of strong.get(p.id)!) {
    const r = timed.get(row); if (!r?.dps) continue;
    jobs.push({ id: p.id, r });
    for (const [w, kind] of weapons) if (kind === p.weapon && w !== r.gear[p.id]!.weapon) jobs.push({ id: p.id, r, weapon: [w, once(w) ? 1 : 5] });
    for (const s of sets!.split(",")) if (!EASY.has(s) && s !== r.gear[p.id]!.set) jobs.push({ id: p.id, r, set: s });
  }
}
console.log(jobs.length, "fights");
const got = await many(jobs, async ({ id, r, weapon, set }) => {
  const n = simName(id); let text = r.script;
  if (weapon) text = text.replace(new RegExp(`${n} add weapon="[^"]*" refine=\\d`), `${n} add weapon="${weapon[0]}" refine=${weapon[1]}`);
  if (set) text = text.replace(new RegExp(`${n} add set="[^"]*"`), `${n} add set="${set}"`);
  return (await play(gcsim!, { text, orders: [], carry: r.carry, gear: r.gear }, 12, 12, true, r.rolls)).dps;
});
const out: Record<string, { weapons: [string, number, number][]; sets: [string, number][] }> = only && existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : {}, missing = new Set<string>();
const name = (x: string) => names[x] ?? (missing.add(x), x);
for (const p of some) {
  const mine = jobs.map((j, i) => ({ ...j, dps: got[i]! })).filter((j) => j.id === p.id && j.dps), base = mine.filter((j) => !j.weapon && !j.set);
  if (!base.length) continue;
  const mean = (l: typeof mine) => l.reduce((a, j) => a + j.dps / base.find((b) => b.r === j.r)!.dps, 0) / l.length;
  const list = (of: (j: Job) => string | undefined) => [...new Set(mine.map(of).filter((x) => x))].map((x) => [x!, Math.round((mean(mine.filter((j) => of(j) === x)) - 1) * 1000) / 1000] as [string, number]).sort((a, b) => b[1] - a[1]);
  out[p.id] = {
    weapons: list((j) => j.weapon?.[0]).filter((x) => x[1] > 0.01).slice(0, 8).map(([w, x]) => [name(w), x, weapons.find((y) => y[0] === w)![2]]),
    sets: list((j) => j.set).filter((x) => x[1] > 0.01).slice(0, 4).map(([s, x]) => [name(s), x]),
  };
}
writeFileSync(file, "{\n" + Object.entries(out).map(([k, v]) => `  ${JSON.stringify(k)}: ${JSON.stringify(v)}`).join(",\n") + "\n}\n");
console.log("no name for", [...missing].join(" ") || "nothing");
