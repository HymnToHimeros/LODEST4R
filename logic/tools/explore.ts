// Tries out teams nobody told us about. First a wide sweep, so the core can learn who makes whom stronger,
// then its own ideas: the teams that should be best by what it learned are played, it learns from them, and thinks again.
// Usage: node logic/tools/explore.ts <gcsim> <results file> <trials file> sweep|own <how many per fighter> [only teams with one of these]
import { appendFileSync, existsSync, readFileSync } from "node:fs";
import { ALIVE, same } from "../genshin/index.ts";
import { simName } from "./build.ts";
import { data, key, people, ways, write } from "./common.ts";
import { element, learn, trials } from "./learn.ts";
import { many, play } from "./play.ts";
import { invent, judge } from "../core/learned.ts";

const [, , gcsim, from, out, mode, amount, only] = process.argv as string[];
const lines = (f: string) => (existsSync(f) ? readFileSync(f, "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l)) : []);
const played = lines(from!), tried = new Map<string, number>(lines(out!).map((r) => [`${r.lead}|${key(r.team)}`, r.dps]));
const leads = [...new Set(ways.filter((w) => w.field && !w.way.startsWith("with-")).map((w) => w.id))];
const everyone = data.people.filter((p) => ways.some((w) => w.id === p.id)).map((p) => p.id);
// Everybody starts from the artifact rolls that suited them in the teams played so far.
const rolls: Record<string, Record<string, number>> = {};
for (const r of played) if (r.dps) for (const [s, x] of Object.entries(r.rolls)) rolls[s + (simName(r.carry || "-") === s ? "*" : "")] = x as Record<string, number>;
const fits = (team: string[]) => new Set(team.map(same)).size === 4;
export const alive = (team: string[]) => ALIVE[Math.min(2, team.reduce((a, id) => a + (people.get(id)!.stays ?? 0), 0))]!;

async function attempt(lead: string, team: string[]): Promise<number> {
  const k = `${lead}|${key(team)}`, old = tried.get(k);
  if (old !== undefined) return old;
  const ways = write(team).filter((x) => x.carry === lead);
  if (!ways.length) return 0;
  const start = Object.fromEntries(team.map((id) => [simName(id), rolls[simName(id) + (id === lead ? "*" : "")]]).filter((x) => x[1]));
  let dps = 0;
  for (const s of ways) dps = Math.max(dps, (await play(gcsim!, { ...s, orders: [] }, 6, 6, true, start)).dps || 0);
  tried.set(k, dps);
  appendFileSync(out!, JSON.stringify({ lead, team: [...team].sort(), dps: Math.round(dps) }) + "\n");
  return dps;
}

const must = only?.split(",");
if (mode === "sweep") {
  const jobs = leads.flatMap((lead) => Array.from({ length: Number(amount) }, () => {
    let team: string[];
    do team = [lead, ...Array.from({ length: 3 }, () => everyone[Math.floor(Math.random() * everyone.length)]!)]; while (!fits(team) || (must && !team.some((id) => must.includes(id))));
    return { lead, team };
  }));
  await many(jobs, (j) => attempt(j.lead, j.team));
} else {
  const learned = judge(learn(trials(out!)), everyone, element), jobs: { lead: string; team: string[]; hoped: number }[] = [];
  for (const lead of leads.filter((l) => !must || must.includes(l))) {
    const ideas = invent(learned, [lead], everyone, alive).filter((t) => !tried.has(`${lead}|${key(t.team)}`)).slice(0, Number(amount));
    jobs.push(...ideas.map((t) => ({ lead, team: t.team, hoped: t.dps })));
  }
  const off: number[] = [], best = new Map<string, number>();
  for (const [k, dps] of tried) { const [lead, t] = k.split("|") as [string, string]; best.set(lead, Math.max(best.get(lead) ?? 0, dps * alive(t.split("+")))); }
  let better = new Set<string>();
  await many(jobs, async (j) => { const d = await attempt(j.lead, j.team); if (d) off.push(Math.abs(j.hoped / d - 1)); if (d * alive(j.team) > best.get(j.lead)! * 1.01) better.add(j.lead); });
  off.sort((a, b) => a - b);
  console.log(jobs.length, "own ideas played; half were off by less than", Math.round(off[off.length >> 1]! * 100) + "%; a new best for", better.size, "of", leads.length);
}
