// Plays every known team and the core's own finds out in full. Usage: node logic/tools/run.ts <gcsim> <results file> [only teams with these ids, or "all", or "again", or "again:" and ids] [older results to take the starting stats from]
// Can be stopped and started again. Teams whose script didn't change aren't played twice, except with "again": what suits a team is found by trying, and one search can settle for something much worse.
// So "again" gives every team a second search that starts from the stats of the first, and the next "again" a third one where the two are more than 5% apart. With ids behind it, their teams get one more search every time.
import { appendFileSync, existsSync, readFileSync } from "node:fs";
import { data, finds, hash, orderOf, write } from "./common.ts";
import { simName, type Script } from "./build.ts";
import { many, play, type Played } from "./play.ts";
import { suited } from "./suit.ts";

const [, , gcsim, out, ids, older] = process.argv as string[];
const again = /^again/.test(ids ?? ""), who = (ids ?? "").replace(/^(all|again:?)/, ""), only = who ? who.split(",") : undefined, had = new Map<string, Set<number>>();
if (existsSync(out!)) for (const l of readFileSync(out!, "utf8").split("\n").filter(Boolean)) { const r = JSON.parse(l); had.set(r.key, (had.get(r.key) ?? new Set()).add(Math.round(r.dps))); }
const open = (key: string) => { const [best, next] = [...had.get(key) ?? []].sort((a, b) => b - a), n = had.get(key)?.size ?? 0; return !n || (again && (only || n < 2 || (n < 3 && next! < best! * 0.95))); };
const jobs = [...data.known.toSorted((a, b) => b.from.length - a.from.length).map((k) => k.team), ...finds].filter((t) => !only || t.some((id) => only.includes(id)))
  .map((team) => ({ team, ways: write(team) })).filter((j) => j.ways.length).map((j) => ({ ...j, key: hash(j.ways) })).filter((j) => open(j.key));
console.log(jobs.length, "teams to play");
const prior: Record<string, Record<string, number>> = {}, was = new Map<string, Record<string, Record<string, number>>>();
const from = older ?? (again ? out : undefined);
if (from) for (const l of readFileSync(from, "utf8").split("\n").filter(Boolean)) { const r = JSON.parse(l); if (r.dps) was.set(`${[...r.team].sort().join("+")}|${r.carry}`, r.rolls); }
let n = 0;
await many(jobs, async ({ team, ways, key }) => {
  const mark = (id: string, s: { carry: string }) => id + (s.carry === id ? "*" : "");
  const before = (s: Script) => was.get(`${[...team].sort().join("+")}|${s.carry}`);
  const start = (s: Script) => before(s) ?? Object.fromEntries(team.filter((id) => prior[mark(id, s)]).map((id) => [simName(id), prior[mark(id, s)]!]));
  let pool = ways;
  if (ways.length > 1) {
    const quick: { s: Script; dps: number }[] = [];
    for (const s of ways) quick.push({ s, dps: (await play(gcsim!, s, 5, 5, true, start(s))).dps });
    quick.sort((a, b) => b.dps - a.dps);
    pool = quick.filter((x) => x.dps > quick[0]!.dps * 0.9).slice(0, 2).map((x) => x.s);
  }
  let best: Played | undefined;
  for (const s of pool.length ? pool : ways) { const p = await suited(gcsim!, s, start(s), 80, before(s) ? [2] : [4, 2]); if (!best || p.dps > best.dps) best = p; }
  if (!best!.error) for (const id of team) prior[mark(id, best!)] = best!.rolls[simName(id)]!;
  const { script, ...rest } = best!;
  appendFileSync(out!, JSON.stringify({ key, team: [...team].sort(), ...rest, order: orderOf(script) }) + "\n");
  if (++n % 100 === 0) console.log(n);
});
