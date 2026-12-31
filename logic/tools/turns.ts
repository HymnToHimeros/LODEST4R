// Lets our own calculator learn a turn-based game: finds gear, tries out teams, learns who makes whom stronger, thinks up its own teams and plays them.
// Usage: node logic/tools/turns.ts gear | sweep <trials file> <per fighter> | own <trials file> <per fighter> | check <trials file> | finish <trials file>
import { appendFileSync, existsSync, readFileSync, writeFileSync } from "node:fs";
import { availableParallelism } from "node:os";
import { isMainThread, parentPort, Worker, workerData } from "node:worker_threads";
import { expect, invent, judge, same } from "../core/learned.ts";
import { files, load } from "../star-rail/data.ts";
import { ALIVE, played, wears, type Strength } from "../star-rail/index.ts";
import { choices, grows, plain, play, strongest, worth, type Build } from "../star-rail/team.ts";
import type { Trial } from "./learn.ts";

const all = files(), d = load(), b = d.book, ids = d.people.map((p) => p.id), leads = ids.filter((id) => b.kits.get(id)!.flags.has("lead"));
const key = (t: string[]) => [...t].sort().join("+"), letter = (id: string) => d.rules.letter(d.people.find((p) => p.id === id)!)!;
const alive = (t: string[]) => ALIVE[Math.min(2, t.reduce((a, id) => a + b.kits.get(id)!.stays, 0))]!, out = (f: string) => new URL(`../star-rail/${f}`, import.meta.url);

type Job = { do: "try"; lead: string; team: string[] } | { do: "team"; team: string[] } | { do: "gear"; id: string; team: string[] };
/** Good rolls worth trying, by what somebody grows with. */
function rollings(main: string, lead: boolean, first: Build): Record<string, number>[] {
  if (!lead) return [first.rolls, { cr: 6, cd: 6, spdf: 12 }, { cr: 11, cd: 9, spdf: 4 }];
  if (first.rolls.be) return [first.rolls, { be: 16, spdf: 8 }, { be: 10, spdf: 12, atk: 2 }];
  if (first.rolls.ehr) return [first.rolls, { atk: 14, spdf: 10 }, { atk: 10, ehr: 10, spdf: 4 }];
  return [{ cr: 11, cd: 9, [main]: 4 }, { cr: 8, cd: 12, [main]: 4 }, { cr: 5, cd: 13, [main]: 6 }, { cr: 13, cd: 9, [main]: 2 }, { cr: 9, cd: 8, spdf: 7 }, { cr: 6, cd: 10, spdf: 8 }, { cr: 6, cd: 6, spdf: 12 }];
}
/** Tries one thing after the other in somebody's strongest team, and keeps what makes the team stronger. */
function outfit(id: string, team: string[]) {
  const k = b.kits.get(id)!, lead = k.flags.has("lead"), wear = wears(b, all.builds), hits = lead || k.flags.has("crit") && !k.stays, who = strongest(b, team, wear).lead, at = team.indexOf(who), first = plain(b, id), main = grows(k);
  const value = (w: Build) => worth(play(b, team, at, (q) => (q === id ? w : wear(q))));
  let best: Build = all.builds[id] ?? first, top = value(best); const seen = { cone: new Map<string, number>(), set: new Map<string, number>() };
  const options: { [K in keyof Build]?: Build[K][] } = {
    cone: choices(b, id, "cone"), set: choices(b, id, "set"), ring: choices(b, id, "ring"),
    ...(!lead && hits ? { body: ["cr", "cd", main, first.body] } : lead ? { body: first.rolls.cr ? ["cr", "cd", main] : [first.body, main], feet: ["spdf", main], sphere: ["own", main], rope: first.rolls.be ? ["be", main] : k.energy.counter || !k.energy.max ? [main] : [main, "err"] } : {}), rolls: hits ? rollings(main, lead, first) : [first.rolls],
  };
  for (let round = 0; round < 2; round++) for (const [part, list] of Object.entries(options) as [keyof Build, never[]][]) {
    if (round === 1 && (part === "cone" || part === "set")) seen[part].clear();
    for (const x of list) { const w = { ...best, [part]: x }, v = value(w); if (part === "cone" || part === "set") seen[part].set(x, v); if (v > top * 1.0005) { top = v; best = w; } }
  }
  const list = (m: Map<string, number>, now: string) => { const base = m.get(now) ?? top; return [...m].filter(([x]) => x !== now).map(([x, v]) => [all.names[x]!, Math.round((v / base - 1) * 1000) / 10] as [string, number]).sort((a, c) => c[1] - a[1]); };
  return { id, build: best, cones: list(seen.cone, best.cone), sets: list(seen.set, best.set) };
}
function work(j: Job): unknown {
  if (j.do === "gear") return outfit(j.id, j.team);
  if (j.do === "team") return played(b, all.builds, all.names, j.team);
  const r = play(b, j.team, j.team.indexOf(j.lead), wears(b, all.builds)); return { lead: j.lead, team: [...j.team].sort(), dps: Math.round(worth(r)) };
}

/** Hands the jobs out to every core of the machine. */
function many<T>(jobs: Job[]): Promise<T[]> {
  const res: T[] = Array(jobs.length); let next = 0;
  const lanes = Math.min(availableParallelism(), jobs.length), pack = Math.max(1, Math.min(50, Math.floor(jobs.length / lanes / 4)));
  return Promise.all(Array.from({ length: lanes }, () => new Promise<void>((done, fail) => {
    const w = new Worker(new URL(import.meta.url), { workerData: "work" });
    const give = () => { if (next >= jobs.length) { void w.terminate(); done(); return; } const at = next; next += pack; w.postMessage({ at, jobs: jobs.slice(at, next) }); };
    w.on("message", (m: { at: number; got: T[] }) => { m.got.forEach((x, i) => { res[m.at + i] = x; }); give(); }).on("error", fail); give();
  }))).then(() => res);
}

if (!isMainThread) parentPort!.on("message", (m: { at: number; jobs: Job[] }) => parentPort!.postMessage({ at: m.at, got: m.jobs.map(work) }));
else if (workerData !== "work") {
  const [, , mode, file, amount] = process.argv as string[], started = Date.now(), took = () => `${Math.round((Date.now() - started) / 1000)} s`;
  const trials = (): Trial[] => (existsSync(file!) ? [...new Map(readFileSync(file!, "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l) as Trial).filter((t) => t.dps > 0).map((t) => [`${t.lead}|${key(t.team)}`, t])).values()] : []);
  const attempt = async (jobs: Job[]) => { const got = await many<Trial>(jobs); appendFileSync(file!, got.map((t) => JSON.stringify(t)).join("\n") + "\n"); return got; };
  const known = d.known.map((k) => k.team);
  if (mode === "gear") {
    // Everybody is dressed for the strongest team that is known with them.
    const strong = (await many<Strength>(known.map((team) => ({ do: "team", team })))).map((s) => ({ ...s, dps: s.dps * alive(s.team) })).sort((x, y) => y.dps - x.dps);
    const jobs: Job[] = ids.map((id) => ({ do: "gear", id, team: (strong.find((s) => s.lead === id) ?? strong.find((s) => s.team.includes(id)))?.team ?? [id, ...["robin", "ruan-mei", "huohuo", "sunday"].filter((x) => x !== id).slice(0, 3)] }));
    const got = await many<ReturnType<typeof outfit>>(jobs);
    writeFileSync(out("builds.json"), `{\n${got.map((g) => `${JSON.stringify(g.id)}:${JSON.stringify(g.build)}`).join(",\n")}\n}\n`);
    writeFileSync(out("better.json"), `{\n${got.map((g) => `${JSON.stringify(g.id)}:${JSON.stringify({ weapons: g.cones.slice(0, 3).map(([n, x]) => [n, x, 4]), sets: g.sets.slice(0, 3) })}`).join(",\n")}\n}\n`);
    console.log(got.length, "characters dressed in", took());
  } else if (mode === "sweep") {
    const jobs = leads.flatMap((lead) => Array.from({ length: Number(amount) }, (): Job => { let team: string[]; do team = [lead, ...Array.from({ length: 3 }, () => ids[Math.floor(Math.random() * ids.length)]!)]; while (new Set(team.map(same)).size < 4); return { do: "try", lead, team }; }));
    jobs.push(...known.flatMap((team) => team.filter((x) => leads.includes(x)).map((lead): Job => ({ do: "try", lead, team }))));
    await attempt(jobs); console.log(jobs.length, "teams tried in", took());
  } else {
    const { learn } = await import("./learn.ts"), had = trials(), others = (t: Trial) => t.team.filter((x) => x !== t.lead);
    if (mode === "check") {
      const kept = had.filter((_, i) => i % 10 === 0), l = learn(had.filter((_, i) => i % 10), 60, letter), hope = kept.map((t) => expect(l, t.lead, others(t), letter)); let good = 0, of = 0;
      kept.forEach((x, i) => kept.forEach((y, j) => { if (j < i && x.lead === y.lead && Math.abs(Math.log(x.dps / y.dps)) > 0.1) { of++; good += Number(hope[i]! > hope[j]! === x.dps > y.dps); } }));
      const off = kept.map((t, i) => Math.abs(hope[i]! / t.dps - 1)).sort((x, y) => x - y); console.log(`${had.length} teams, ${kept.length} held back: half off by less than ${(off[off.length >> 1]! * 100).toFixed(1)}%, the better of two named right ${(good / of * 100).toFixed(1)}%`);
    } else if (mode === "own") {
      const j = judge(learn(had, 60, letter), ids, letter), done = new Set(had.map((t) => `${t.lead}|${key(t.team)}`)), best = new Map<string, number>(); for (const t of had) best.set(t.lead, Math.max(best.get(t.lead) ?? 0, t.dps * alive(t.team)));
      const jobs = leads.flatMap((lead) => invent(j, [lead], ids, alive).filter((t) => !done.has(`${lead}|${key(t.team)}`)).slice(0, Number(amount)).map((t): Job => ({ do: "try", lead, team: t.team })));
      const got = await attempt(jobs), better = new Set(got.filter((t) => t.dps * alive(t.team) > best.get(t.lead)! * 1.01).map((t) => t.lead)); console.log(got.length, "own ideas played in", took(), "a new best for", better.size, "of", leads.length);
    } else if (mode === "finish") {
      const l = learn(had, 60, letter); l.weights = Object.fromEntries(Object.entries(l.weights).filter(([k, x]) => k[0] === "l" || Math.abs(x) > 8));
      writeFileSync(out("learned.json"), JSON.stringify({ teams: had.length, ...l }) + "\n");
      // For every main fighter the best of its own teams in which they really are the main fighter, not all nearly the same.
      const listed = new Set(known.map(key)), hopes = leads.flatMap((lead) => had.filter((x) => x.lead === lead && !listed.has(key(x.team)) && x.team.every((y) => y === lead || !leads.includes(y) || expect(l, y, x.team.filter((z) => z !== y), letter) <= x.dps)).sort((x, y) => y.dps * alive(y.team) - x.dps * alive(x.team)).slice(0, 24).map((t) => ({ lead, team: [lead, ...others(t)] })));
      const got = await many<Strength>([...known, ...hopes.map((h) => h.team)].map((team) => ({ do: "team", team }))), keep = new Map(got.slice(0, known.length).map((s) => [key(s.team), s]));
      for (const lead of leads) {
        const mine: string[][] = [];
        hopes.forEach((h, i) => { const s = got[known.length + i]!; if (h.lead !== lead || mine.length >= 8 || s.lead !== lead || s.share[0]! < 0.35 || keep.has(key(s.team)) || mine.filter((m) => m.filter((x) => s.team.includes(x)).length === 3).length > 1) return; mine.push(s.team); keep.set(key(s.team), s); });
      }
      writeFileSync(out("strengths.json"), `[\n${[...keep.values()].map((s) => JSON.stringify(s)).join(",\n")}\n]\n`); console.log(keep.size, "teams kept,", keep.size - known.length, "of them its own, in", took(), Object.keys(l.weights).length, "weights");
    }
  }
}
