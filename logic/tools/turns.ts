// Lets our own calculator learn a game: finds gear, tries out teams, learns who makes whom stronger, thinks up its own teams and plays them.
// Usage: node logic/tools/turns.ts <game> gear [only these characters, with commas] | sweep <trials file> <per fighter> [only teams with these characters] | own <trials file> <per fighter> | check <trials file> | finish <trials file> | lift <trials file>
import { appendFileSync, existsSync, readFileSync, writeFileSync } from "node:fs";
import { availableParallelism } from "node:os";
import { isMainThread, parentPort, Worker, workerData } from "node:worker_threads";
import { helps, spread } from "../core/dress.ts";
import { expect, invent, judge, same, type Learned } from "../core/learned.ts";
import { backed, BIG, fits, gain, reason, type Strength } from "../core/teams.ts";
import type { Trial } from "./learn.ts";

// Every game that is played on our own calculator offers the same few things under the same names.
const GAMES = ["star-rail", "zenless", "wuthering-waves", "endfield", "silver-palace"] as const, game = GAMES.find((g) => g === process.argv[2]); if (!game) throw new Error(`Which game? ${GAMES.join(" or ")}`);
const { files, load } = await import(`../${game}/data.ts`) as typeof import("../star-rail/data.ts"), { ALIVE, SIZE, HELP, played, wears } = await import(`../${game}/index.ts`) as typeof import("../star-rail/index.ts"), { tries, plain, play, strongest, worth } = await import(`../${game}/team.ts`) as typeof import("../star-rail/team.ts");
type Build = import("../star-rail/team.ts").Build;
/** Where the clothes depend on the team, and where somebody can be a main fighter as well as a helper. */
const { suited, refine } = await import(`../${game}/team.ts`) as { suited?: typeof play; /** Where every piece of gear is its own thing: the best pieces of a set. */ refine?: (x: typeof b, id: string, w: Build, value: (w: Build) => number, quick: (w: Build) => number) => Build & { wear?: string } }, dressed = wears as (...x: Parameters<typeof wears>) => (id: string, main?: boolean) => Build, ordinary = plain as (...x: [...Parameters<typeof plain>, main?: boolean]) => Build, options = tries as (...x: [...Parameters<typeof tries>, main?: boolean]) => ReturnType<typeof tries>;

const all = files(), d = load(), b = d.book, ids = d.people.map((p) => p.id), leads = ids.filter((id) => ["lead", "both"].some((x) => b.kits.get(id)!.flags.has(x)));
const key = (t: string[]) => [...t].sort().join("+"), letter = (id: string) => d.rules.letter(d.people.find((p) => p.id === id)!)!;
const alive = (t: string[]) => (d.rules.alive ?? ALIVE)[Math.min(2, t.reduce((a, id) => a + b.kits.get(id)!.stays, 0))]!, out = (f: string) => new URL(`../${game}/${f}`, import.meta.url);

type Job = { do: "try"; lead: string; team: string[] } | { do: "team"; team: string[]; swap?: Record<string, Build> } | { do: "gear"; id: string; team: string[]; lead?: string; more?: [lead: string, team: string[]][] };
/** What belongs to one character has five stars, everything else four unless it says so. */
const stars = (x: string) => { const f = [...b.gear.get(x)!.flags]; return Number(f.find((k) => k.startsWith("stars="))?.slice(6) ?? (f.some((k) => k.startsWith("only=")) ? 5 : 4)); };
/** Tries one thing after the other in somebody's strongest team, and keeps what makes the team stronger. In `more` strong teams it looks which other set would suit them better. */
function outfit(id: string, team: string[], lead?: string, more: [lead: string, team: string[]][] = []) {
  const wear = dressed(b, all.builds), who = lead ?? strongest(b, team, wear).lead, main = lead ? id === lead : undefined, list = options(b, id, main);
  const value = (w: Build, t = team, l = who) => worth(play(b, t, t.indexOf(l), spread(b.gear, t, (q) => (q === id ? w : wear(q, q === l)), id, !!suited)));
  let best: Build = lead ? wear(id, main) : all.builds[id] ?? plain(b, id), top = value(best); const seen = { cone: new Map<string, number>(), set: new Map<string, number>() }, worn = new Map<string, Build>();
  /** Only the way to play that was best so far. */
  const same = (way: unknown) => (w: Build) => worth((play as (...x: unknown[]) => ReturnType<typeof play>)(b, team, team.indexOf(who), spread(b.gear, team, (q) => (q === id ? w : wear(q, q === who)), id, !!suited), way)), usual = () => (play(b, team, team.indexOf(who), spread(b.gear, team, (q) => (q === id ? best : wear(q, q === who)), id, !!suited)) as { way?: unknown }).way;
  // Who never had clothes for this role starts out with ordinary ones, if those are better.
  if (lead) { const w = ordinary(b, id, main), v = value(w); if (v > top) { top = v; best = w; } }
  for (let round = 0; round < 2; round++) for (const [part, choices] of Object.entries(list) as [keyof Build, never[]][]) {
    const before = part === "set" ? new Map(seen.set) : undefined; if (round === 1 && (part === "cone" || part === "set")) seen[part].clear();
    const quick = part === "set" && refine ? same(usual()) : value;
    for (const x of choices) {
      // Finding the pieces takes a while, so a set that was far behind doesn't get a second look.
      if (refine && round === 1 && part === "set" && x !== best.set && before!.get(x)! < top * 0.94) { seen.set.set(x, before!.get(x)!); continue; }
      let w: Build = { ...best, [part]: x }; if (part === "set" && refine) { w = refine(b, id, worn.has(x) ? { ...worn.get(x)!, cone: best.cone } : w, value, quick); worn.set(x, w); } const v = value(w); if (part === "cone" || part === "set") seen[part].set(x, v); if (v > top * 1.0005) { top = v; best = w; }
    }
  }
  const named = (m: Map<string, number>, now: string) => { const base = m.get(now) ?? top; return [...m].filter(([x]) => x !== now).map(([x, v]) => [all.names[x]!, Math.round((v / base - 1) * 1000) / 10, x] as [string, number, string]).sort((a, c) => c[1] - a[1]); };
  const less = (x: string) => Math.round((1 - seen.set.get(x)! / top) * 1000) / 10, next = [...seen.set].filter(([x]) => x !== best.set).sort((x, y) => y[1] - x[1]).map(([x]) => x), wins = new Map<string, number>();
  for (const [l, t] of more) {
    const base = value(best, t, l), [x, v] = next.map((x) => [x, value(worn.get(x) ?? { ...best, set: x }, t, l)] as const).reduce((a, c) => (c[1] > a[1] ? c : a), ["", base] as readonly [string, number]);
    if (v > base * 1.005) wins.set(x, (wins.get(x) ?? 0) + v / base - 1);
  }
  const others = [...new Set([...[...wins].sort((x, y) => y[1] - x[1]).slice(0, 4).map(([x]) => x), ...(helps(b.gear.get(best.set), !!suited) ? next.slice(0, suited ? 2 : 3) : [])])].map((x) => [x, less(x), ...(refine ? [(worn.get(x) as { wear?: string }).wear!] : [])] as [string, number, string?]);
  if (others.length) best = { ...best, others }; else delete best.others;
  return { id: main === undefined ? id : `${id}/${main ? "lead" : "help"}`, build: best, cones: named(seen.cone, best.cone).map(([n, x, k]): [string, number, number] => [n, x, stars(k)]), sets: named(seen.set, best.set).map(([n, x]) => [n, x]) };
}
function work(j: Job): unknown {
  if (j.do === "gear") return outfit(j.id, j.team, j.lead, j.more);
  // The teams that are listed are searched more thoroughly than the many that are only tried, in games that can do that.
  if (j.do === "team") return (played as (...x: unknown[]) => Strength)(b, j.swap ? { ...all.builds, ...j.swap } : all.builds, all.names, j.team, !j.swap);
  const at = j.team.indexOf(j.lead), wear = wears(b, all.builds), r = suited ? suited(b, j.team, at, wear) : play(b, j.team, at, spread(b.gear, j.team, wear)); return { lead: j.lead, team: [...j.team].sort(), dps: Math.round(worth(r)) };
}

/** Listed teams are searched thoroughly, the many that are only tried aren't. So that both can be compared: what listed teams come to as a share of what was expected, for every main fighter with enough of them, and as a share of the quick fight. */
function scaled(l: Learned, strong: Strength[], had: Trial[]) {
  const middle = (x: number[]) => Math.round([...x].sort((a, c) => a - c)[x.length >> 1]! * 1000) / 1000, quick = new Map(had.map((t) => [`${t.lead}|${key(t.team)}`, t.dps]));
  const of = (x: Strength[]) => x.map((s) => s.dps / expect(l, s.lead!, s.team.filter((y) => y !== s.lead), letter)), fair = strong.filter((s) => leads.includes(s.lead!)), all = middle(of(fair));
  return { lift: Object.fromEntries(leads.map((lead) => { const mine = fair.filter((s) => s.lead === lead); return [lead, mine.length < 5 ? all : middle(of(mine))]; })), more: middle(fair.flatMap((s) => { const q = quick.get(`${s.lead}|${key(s.team)}`); return q ? [s.dps / q] : []; })) };
}

/** Hands the jobs out to every core of the machine. */
function many<T>(jobs: Job[]): Promise<T[]> {
  const res: T[] = Array(jobs.length); let next = 0;
  const lanes = Math.min(availableParallelism(), jobs.length), pack = Math.max(1, Math.min(50, Math.floor(jobs.length / lanes / 4)));
  return Promise.all(Array.from({ length: lanes }, () => new Promise<void>((done, fail) => {
    const w = new Worker(new URL(import.meta.url), { workerData: "work", argv: process.argv.slice(2) });
    const give = () => { if (next >= jobs.length) { void w.terminate(); done(); return; } const at = next; next += pack; w.postMessage({ at, jobs: jobs.slice(at, next) }); };
    w.on("message", (m: { at: number; got: T[] }) => { m.got.forEach((x, i) => { res[m.at + i] = x; }); give(); }).on("error", fail); give();
  }))).then(() => res);
}

/** Everybody chose while the partners still wore their old things, so not all of it fits together. Something new only stays if it makes the eight strongest known teams of that character better on average, together with everything else that stays. */
async function settle(fresh: Record<string, Build>, strong: Strength[]): Promise<Record<string, Build>> {
  const was = all.builds as Record<string, Build>, open = Object.keys(fresh).filter((k) => was[k] && JSON.stringify(was[k]) !== JSON.stringify(fresh[k])), first = Object.keys(fresh).filter((k) => !was[k]);
  const mine = new Map(open.map((k) => { const [id, role] = k.split("/") as [string, string?]; return [k, strong.filter((s) => s.team.includes(id) && (!role || (s.lead === id) === (role === "lead"))).slice(0, 8).map((s) => s.team)]; })), every = [...new Map([...mine.values()].flat().map((t) => [key(t), t])).values()];
  const swap = (on: Set<string>) => Object.fromEntries([...first, ...on].map((k) => [k, fresh[k]!])), turned = (on: Set<string>, ks: string[]) => { const n = new Set(on); for (const k of ks) if (!n.delete(k)) n.add(k); return n; };
  const strength = async (asks: { team: string[]; on: Set<string> }[]) => (await many<Strength>(asks.map((x) => ({ do: "team", team: x.team, swap: swap(x.on) })))).map((s) => Math.log(s.dps)), sum = (x: number[]) => x.reduce((m, y) => m + y, 0);
  let on = new Set<string>(), now = await strength(every.map((team) => ({ team, on })));
  for (let round = 0; round < 4; round++) {
    const asks = open.flatMap((k) => mine.get(k)!.map((team) => ({ k, team, on: turned(on, [k]) }))), got = await strength(asks), at = new Map(every.map((t, i) => [key(t), now[i]!])), gain = new Map<string, number>();
    asks.forEach((x, i) => gain.set(x.k, (gain.get(x.k) ?? 0) + (got[i]! - at.get(key(x.team))!) / mine.get(x.k)!.length));
    // All that help at once. When that is worse than before, only the better half of them.
    let turn = [...gain].filter(([, g]) => g > 0.0005).sort((x, y) => y[1] - x[1]).map(([k]) => k), better = false;
    while (turn.length && !better) { const next = turned(on, turn), v = await strength(every.map((team) => ({ team, on: next }))); if (sum(v) > sum(now)) { on = next; now = v; better = true; } else turn = turn.slice(0, turn.length >> 1); }
    if (!better) break;
  }
  console.log(on.size, "of", open.length, "changes stay, and", first.length, "new ones"); return Object.fromEntries(Object.keys(fresh).map((k) => [k, on.has(k) || !was[k] ? fresh[k]! : was[k]!]));
}

if (!isMainThread) parentPort!.on("message", (m: { at: number; jobs: Job[] }) => parentPort!.postMessage({ at: m.at, got: m.jobs.map(work) }));
else if (workerData !== "work") {
  const [, , mode, file, amount, those] = process.argv.slice(1) as string[], started = Date.now(), took = () => `${Math.round((Date.now() - started) / 1000)} s`;
  const trials = (): Trial[] => (existsSync(file!) ? [...new Map(readFileSync(file!, "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l) as Trial).filter((t) => t.dps > 0).map((t) => [`${t.lead}|${key(t.team)}`, t])).values()] : []);
  const attempt = async (jobs: Job[]) => { const got = await many<Trial>(jobs); appendFileSync(file!, got.map((t) => JSON.stringify(t)).join("\n") + "\n"); return got; };
  const known = d.known.map((k) => k.team);
  if (mode === "gear") {
    // Everybody is dressed for the strongest team that is known with them.
    const strong = (await many<Strength>(known.map((team) => ({ do: "team", team })))).map((s) => ({ ...s, dps: s.dps * alive(s.team) })).sort((x, y) => y.dps - x.dps);
    const flag = (id: string, x: string) => b.kits.get(id)!.flags.has(x), some = file ? file.split(",") : ids, jobs: Job[] = some.map((id) => ({ do: "gear", id, team: (strong.find((s) => s.lead === id) ?? strong.find((s) => s.team.includes(id)))?.team ?? [id, ...HELP.filter((x) => x !== id).slice(0, SIZE - 1)] }));
    if (suited) {
      // The other strong teams in the same role, each with another main fighter if there are enough.
      const more = (id: string, main: boolean, but: string[]) => { const all = strong.filter((s) => s.team.includes(id) && (s.lead === id) === main && s.team !== but), first = all.filter((s, i) => all.findIndex((x) => (main ? x.team.some((y) => y !== id && s.team.includes(y)) : x.lead === s.lead)) === i); return [...new Set([...first, ...all])].slice(0, 6).map((s) => [s.lead!, s.team] as [string, string[]]); };
      for (const j of [...jobs]) {
        if (j.do !== "gear") continue; const main = flag(j.id, "lead"); j.more = more(j.id, main, j.team);
        // Who can do both gets clothes for the other role as well, and so does a main fighter who helps in a strong team.
        const other = main ? strong.find((s) => s.team.includes(j.id) && s.lead !== j.id) : flag(j.id, "both") ? strong.find((s) => s.lead === j.id) : undefined;
        if (!main && flag(j.id, "both")) { const t = strong.find((s) => s.team.includes(j.id) && s.lead !== j.id); if (t) { j.team = t.team; j.more = more(j.id, false, t.team); } }
        if (other) jobs.push({ do: "gear", id: j.id, team: other.team, lead: other.lead!, more: more(j.id, !main, other.team) });
      }
    }
    const got = await many<ReturnType<typeof outfit>>(jobs);
    const stay = { ...(file ? all.builds : {}), ...await settle(Object.fromEntries(got.map((g) => [g.id, g.build])), strong) }, better = { ...(file ? JSON.parse(readFileSync(out("better.json"), "utf8")) as object : {}), ...Object.fromEntries(got.filter((g) => !g.id.includes("/")).map((g) => [g.id, { weapons: g.cones.slice(0, 3), sets: g.sets.slice(0, 3) }])) };
    writeFileSync(out("builds.json"), `{\n${Object.entries(stay).map(([id, x]) => `${JSON.stringify(id)}:${JSON.stringify(x)}`).join(",\n")}\n}\n`);
    writeFileSync(out("better.json"), `{\n${Object.entries(better).map(([id, x]) => `${JSON.stringify(id)}:${JSON.stringify(x)}`).join(",\n")}\n}\n`);
    console.log(got.length, "characters dressed in", took());
  } else if (mode === "sweep") {
    // Every team there is, when that isn't more than was asked for. Otherwise some of them by chance.
    const pick = (from: string[], n: number): string[][] => (n ? from.flatMap((x, i) => pick(from.slice(i + 1), n - 1).map((t) => [x, ...t])) : [[]]);
    let every = 1; for (let i = 0; i < SIZE - 1; i++) every *= (ids.length - 1 - i) / (i + 1);
    const some = those?.split(","), has = (t: string[]) => !some || t.some((x) => some.includes(x)), all = every <= Number(amount);
    const chance = (lead: string, n: number, and: string[] = []): Job[] => Array.from({ length: n }, () => { let team: string[]; do team = [lead, ...and, ...Array.from({ length: SIZE - 1 - and.length }, () => ids[Math.floor(Math.random() * ids.length)]!)]; while (new Set(team.map(same)).size < SIZE); return { do: "try", lead, team }; });
    const jobs = leads.flatMap((lead): Job[] => (all ? pick(ids.filter((x) => same(x) !== same(lead)), SIZE - 1).filter((t) => has([lead, ...t])).map((t) => ({ do: "try", lead, team: [lead, ...t] })) : !some ? chance(lead, Number(amount)) : some.flatMap((x) => (x === lead ? chance(lead, Number(amount) * 5) : same(x) === same(lead) ? [] : chance(lead, Number(amount), [x])))));
    jobs.push(...known.filter(has).flatMap((team) => team.filter((x) => leads.includes(x)).map((lead): Job => ({ do: "try", lead, team }))));
    await attempt(jobs); console.log(jobs.length, "teams tried in", took());
  } else {
    const { learn } = await import("./learn.ts"), had = trials(), others = (t: Trial) => t.team.filter((x) => x !== t.lead);
    if (mode === "check") {
      const kept = had.filter((_, i) => i % 10 === 0), l = learn(had.filter((_, i) => i % 10), 60, letter), hope = kept.map((t) => expect(l, t.lead, others(t), letter)); let good = 0, of = 0;
      kept.forEach((x, i) => kept.forEach((y, j) => { if (j < i && x.lead === y.lead && Math.abs(Math.log(x.dps / y.dps)) > 0.1) { of++; good += Number(hope[i]! > hope[j]! === x.dps > y.dps); } }));
      const off = kept.map((t, i) => Math.abs(hope[i]! / t.dps - 1)).sort((x, y) => x - y); console.log(`${had.length} teams, ${kept.length} held back: half off by less than ${(off[off.length >> 1]! * 100).toFixed(1)}%, the better of two named right ${(good / of * 100).toFixed(1)}%`);
    } else if (mode === "own") {
      const j = judge({ ...learn(had, 60, letter), partners: SIZE - 1 }, ids, letter), done = new Set(had.map((t) => `${t.lead}|${key(t.team)}`)), best = new Map<string, number>(); for (const t of had) best.set(t.lead, Math.max(best.get(t.lead) ?? 0, t.dps * alive(t.team)));
      const jobs = leads.flatMap((lead) => invent(j, [lead], ids, alive, 40).filter((t) => !done.has(`${lead}|${key(t.team)}`) && backed(d, lead, t.team)).slice(0, Number(amount)).map((t): Job => ({ do: "try", lead, team: t.team })));
      const got = await attempt(jobs), better = new Set(got.filter((t) => t.dps * alive(t.team) > best.get(t.lead)! * 1.01).map((t) => t.lead)); console.log(got.length, "own ideas played in", took(), "a new best for", better.size, "of", leads.length);
    } else if (mode === "lift") {
      // Only compares the listed teams with the tried ones again, which takes a moment.
      const l = d.learned!, listed = new Set(known.map(key)), { lift, more } = scaled(l, d.strengths.filter((s) => listed.has(key(s.team))), had); writeFileSync(out("learned.json"), JSON.stringify({ ...l, lift, more }) + "\n"); console.log("a thorough search adds", `${Math.round((more - 1) * 1000) / 10}%`);
    } else if (mode === "finish") {
      const l = learn(had, 60, letter); l.weights = Object.fromEntries(Object.entries(l.weights).filter(([k, x]) => k[0] === "l" || Math.abs(x) > 8)); for (const lead of leads) l.weights[`l:${lead}`] ??= 0; if (SIZE !== 4) Object.assign(l, { partners: SIZE - 1 });
      // For every main fighter the best of its own teams in which they really are the main fighter, not all nearly the same.
      const base = await many<Strength>(known.map((team) => ({ do: "team", team }))); Object.assign(l, scaled(l, base, had)); const now = { ...d, strengths: base, learned: { teams: had.length, ...l } };
      const listed = new Set(known.map(key)), hopes = leads.flatMap((lead) => had.filter((x) => x.lead === lead && !listed.has(key(x.team)) && backed(now, lead, x.team) && x.team.every((y) => y === lead || !leads.includes(y) || expect(l, y, x.team.filter((z) => z !== y), letter) <= x.dps)).sort((x, y) => y.dps * alive(y.team) - x.dps * alive(x.team)).slice(0, 40).map((t) => ({ lead, team: [lead, ...others(t)] })));
      const got = await many<Strength>(hopes.map((h) => ({ do: "team", team: h.team }))), keep = new Map(base.map((s) => [key(s.team), s]));
      for (const lead of leads) {
        const mine: string[][] = [];
        hopes.forEach((h, i) => { const s = got[i]!; if (h.lead !== lead || mine.length >= 8 || s.lead !== lead || s.share[0]! < 0.35 || !fits(now, s) || keep.has(key(s.team)) || mine.filter((m) => m.filter((x) => s.team.includes(x)).length === SIZE - 1).length > 1) return; mine.push(s.team); keep.set(key(s.team), s); });
      }
      const odd = hopes.map((h, i) => ({ h, s: got[i]! })).filter(({ h, s }) => s.lead === h.lead && !listed.has(key(s.team)) && gain(now, s) > BIG && !reason(now, s) && fits(now, s, undefined, true));
      if (odd.length) console.log(`too good to believe, held back:\n${odd.map(({ s }) => `  ${s.team.join("+")} +${Math.round(gain(now, s) * 100)}%`).join("\n")}`);
      writeFileSync(out("learned.json"), JSON.stringify({ teams: had.length, ...l }) + "\n");
      writeFileSync(out("strengths.json"), `[\n${[...keep.values()].map((s) => JSON.stringify(s)).join(",\n")}\n]\n`); console.log(keep.size, "teams kept,", keep.size - known.length, "of them its own, in", took(), Object.keys(l.weights).length, "weights");
    }
  }
}
