// Measures what somebody's own gear is worth: every weapon, every set, every main stat, good rolls, levels and abilities, one thing at a time in their strongest teams.
// With that the app can judge a real account at once, without playing a fight for it. The numbers go into <game>/own.json, what they mean is in core/own.ts.
// Usage: node logic/tools/own.ts <game> [only these characters, with commas]. Genshin has own-full.ts, because its fights are played by another program.
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { availableParallelism } from "node:os";
import { isMainThread, parentPort, Worker, workerData } from "node:worker_threads";
import { spread } from "../core/dress.ts";
import type { Own } from "../core/own.ts";
import { GAMES, wearing, type Build } from "./wear.ts";

const game = GAMES.find((g) => g === process.argv[2]); if (!game) throw new Error(`Which game? ${GAMES.join(" or ")}`);
const { all, d, b, team, index, F, less, arm, weapons, stars, sets } = await wearing(game), people = new Map(d.people.map((p) => [p.id, p])), out = new URL(`../${game}/own.json`, import.meta.url);
type Book = typeof b;
const dressed = index.wears as (...x: Parameters<typeof index.wears>) => (id: string, main?: boolean) => Build, options = team.tries as (...x: [...Parameters<typeof team.tries>, main?: boolean]) => Record<string, unknown[]>;

interface Job { id: string; role?: "lead" | "help"; team: string[]; lead: string }
const round = (x: number) => Math.round(x * 1000) / 1000;
function measure({ id, team: t, lead }: Job): Own {
  const wear = dressed(b, all.builds), main = id === lead, at = t.indexOf(lead), as = spread(b.gear, t, (q) => wear(q, q === lead), id, !!team.suited), like = team.play(b, t, at, as), worn = new Map(t.map((q, i) => [q, (like as { worn?: Build[] }).worn?.[i] ?? as(q)]));
  const ref: Build = { ...worn.get(id)! }; delete ref.others;
  // The best way to play the team is looked for once. With another weapon or set it is nearly always the same one, and repeating it takes a tenth of the time.
  const go = (w: Build, bk: Book = b) => team.worth(team.again(bk, t, (q) => (q === id ? w : worn.get(q)!), at, like));
  /** Some gear speaks of things only certain characters have (Punchline, for example). On everybody else it does nothing. */
  const base = go(ref), share = (w: Build, bk?: Book, or = 0) => { try { return go(w, bk) / base; } catch (e) { if (!or) throw e; return or; } };
  // The same number of good rolls can be spread in other ways, and crit can sit on the big piece in two. Whoever holds another weapon would do that as well.
  const crit = (["body", "four"] as const).find((k) => /^c[rd]$/.test((ref as unknown as Record<string, string>)[k] ?? "")), list = options(b, id, main), rolls = (list.rolls ?? []) as Build["rolls"][];
  const ways = (w: Build): Build[] => [...(crit ? [{ ...w, [crit]: (w as unknown as Record<string, string>)[crit] === "cr" ? "cd" : "cr" }] : []), ...rolls.filter((r) => JSON.stringify(r) !== JSON.stringify(w.rolls)).flatMap((r) => [{ ...w, rolls: r }, ...(crit ? [{ ...w, rolls: r, [crit]: (w as unknown as Record<string, string>)[crit] === "cr" ? "cd" : "cr" }] : [])])];
  const best = (w: Build, or: number, over = 0.85): [number, Build] => { let now: [number, Build] = [share(w, b, or), w]; if (now[0] > over && now[0] !== or) for (const x of ways(w).slice(0, 6)) { const v = share(x); if (v > now[0]) now = [v, x]; } return now; };
  const plain = share({ ...ref, cone: "" }), none = share({ ...ref, set: "" });
  const own: Own = { weapons: {}, plain: round(plain), sets: {}, none: round(none), mains: {}, rolls: {}, good: 0, curve: [], level: [], arm: [], skills: 0 };
  // Spread in another way, the rolls may do more for the standard build as well. That must not count as something the weapon or the set does.
  const lift = Math.max(1, best(ref, plain)[0]), by = (x: number) => round(x / lift);
  for (const x of weapons(id)) { const [v, w] = best({ ...ref, cone: x }, plain), many = stars(x) === 5, other = share(w, arm(x, 1, 1, many ? 1 / F.once : F.once), plain); own.weapons[x] = many ? [by(v), by(Math.max(v, other))] : [by(Math.min(v, other)), by(v), 1]; }
  if (team.refine) {
    for (const x of sets("set")) own.sets[x] = x === ref.set ? 1 : round(share(team.refine(b, id, { ...ref, set: x, wear: "" }, go, go)));
    // What one more of everything is worth, in parts of a thousand: every piece of gear has its own stats here.
    const info = b.base[id]! as unknown as { main: string; sub: string; element: string; also?: Record<string, number> };
    for (const k of new Set([...F.more!, info.element === "physical" ? "phys" : info.element, info.main, info.sub, ...Object.keys(info.also ?? {})])) own.rolls[k] = Math.round(Math.log(share({ ...ref, more: { [k]: 30 } })) / 30 * 1e5) / 1e5;
    own.curve = [[0, round(share({ ...ref, set: "", wear: "" }))]];
  } else {
    for (const x of sets("set")) own.sets[x] = by(best({ ...ref, set: x }, none, none + 0.01)[0]);
  }
  const extra = game === "star-rail" ? "ring" : game === "silver-palace" ? "epi" : "";
  if (extra) { const slot = extra === "ring" ? "ring" : "two", list: Record<string, number> = {}, bare = share({ ...ref, [slot]: "" }); for (const x of sets(extra)) list[x] = by(best({ ...ref, [slot]: x }, bare, bare + 0.01)[0]); own.extra = list; own.bare = round(bare); }
  for (const [slot, which] of Object.entries(F.slots)) {
    const l: Record<string, number> = {}; for (const x of which) l[x] = round(share({ ...ref, [slot]: x }));
    // Crit Rate or CRIT DMG on the big piece: whoever has one of them gets the other from good rolls.
    if (l.cr && l.cd) l.cr = l.cd = Math.max(l.cr, l.cd);
    own.mains[slot] = l;
  }
  if (F.rolls.length) {
    const gain = Object.fromEntries(F.rolls.map((k) => [k, Math.max(0, Math.log(share({ ...ref, rolls: { ...ref.rolls, [k]: (ref.rolls[k] ?? 0) + 5 } })))])), top = Math.max(1e-4, ...Object.values(gain));
    // Whatever the standard build has is right for something, even if the damage doesn't show it: energy, or a limit that has been reached.
    own.rolls = Object.fromEntries(Object.entries(gain).map(([k, x]) => [k, Math.max(ref.rolls[k] ? 0.5 : 0, Math.round(x / top * 100) / 100)]).filter(([, x]) => (x as number) >= 0.05)) as Record<string, number>;
    own.good = Math.round(Object.entries(ref.rolls).reduce((n, [k, x]) => n + x * (own.rolls[k] ?? 0), 0) * 10) / 10;
    // More speed than planned only upsets who acts when, so that part doesn't grow any further.
    own.curve = [0, 0.5, 1.4].map((x) => [x, round(share({ ...ref, rolls: Object.fromEntries(Object.entries(ref.rolls).map(([k, n]) => [k, x > 1 && k === "spdf" ? n : n * x])) }))] as [number, number]);
  }
  own.level = F.level.map(([l, stats, hits]) => [l, round(share(ref, less(id, stats, hits, 1)))]); own.arm = F.arm.map(([l, atk, second]) => [l, round(share(ref, arm(ref.cone, atk, second, 1)))]);
  // Abilities a quarter weaker. What they give to others grows about half as fast as their damage.
  own.skills = Math.max(0, round((1 - share(ref, less(id, 1, 0.75, 0.875))) / 0.25));
  return own;
}

if (!isMainThread) parentPort!.on("message", (j: Job) => parentPort!.postMessage(measure(j)));
else if (workerData !== "work") {
  const some = process.argv[3]?.split(","), started = Date.now(), alive = (t: string[]) => (d.rules.alive ?? index.ALIVE)[Math.min(2, t.reduce((a, id) => a + b.kits.get(id)!.stays, 0))]!;
  const strong = d.strengths.map((s) => ({ ...s, dps: s.dps * alive(s.team) })).sort((x, y) => y.dps - x.dps), jobs: Job[] = [];
  const played = ({ team: t, lead }: { team: string[]; lead: string }) => { const wear = dressed(b, all.builds); try { return team.worth(team.play(b, t, t.indexOf(lead), spread(b.gear, t, (q) => wear(q, q === lead), lead, !!team.suited))) * alive(t); } catch { return 0; } };
  for (const p of d.people) {
    if (some && !some.includes(p.id)) continue;
    // Who can be the main fighter as well as a helper is measured in both roles, if there is a strong team for it.
    const as = (main: boolean) => strong.filter((s) => s.team.includes(p.id) && (s.lead === p.id) === main), flag = (x: string) => b.kits.get(p.id)!.flags.has(x), first = flag("lead") || flag("both") && as(true).length > 0, teams = [first, !first].map((main) => [main, as(main)] as const), best = Math.max(0, ...strong.filter((s) => s.team.includes(p.id)).map((s) => s.dps));
    for (const [main, list] of teams) {
      if (!list.length || main !== first && !(flag("both") || list[0]!.dps > best * 0.8)) continue;
      // Two teams, as different as possible, so that not everything depends on the same partners.
      const one = list[0]!, other = list.slice(1, 12).sort((x, y) => x.team.filter((q) => one.team.includes(q)).length - y.team.filter((q) => one.team.includes(q)).length || y.dps - x.dps)[0];
      for (const s of [one, ...(other ? [other] : [])]) jobs.push({ id: p.id, role: main ? "lead" : "help", team: s.team, lead: s.lead });
    }
    if (teams.some(([, l]) => l.length)) continue;
    // Somebody who isn't in any of the teams that were played takes somebody else's place in strong ones, and is measured where that goes best.
    const places = strong.slice(0, 40).flatMap((s) => s.team.filter((q) => (q === s.lead) === flag("lead") || flag("both")).map((q) => ({ team: s.team.map((x) => (x === q ? p.id : x)), lead: q === s.lead ? p.id : s.lead })))
      // A main fighter needs a team in which nobody else does the work.
      .filter((s) => s.lead !== p.id || s.team.every((q) => q === p.id || !["lead", "both"].some((x) => b.kits.get(q)!.flags.has(x)))).map((s) => ({ ...s, value: played(s) })).sort((x, y) => y.value - x.value);
    for (const s of places.filter((x) => x.value > 0).slice(0, 1)) { console.log(p.id, "is measured in", s.team.join("+")); jobs.push({ id: p.id, role: s.lead === p.id ? "lead" : "help", team: s.team, lead: s.lead }); }
  }
  // The slowest teams first would be best, but nobody knows them, so simply one after the other.
  const got: Own[] = Array(jobs.length); let next = 0, done = 0;
  await Promise.all(Array.from({ length: Math.min(availableParallelism(), jobs.length) }, () => new Promise<void>((end, fail) => {
    const w = new Worker(new URL(import.meta.url), { workerData: "work", argv: process.argv.slice(2) }); let at = -1;
    const give = () => { if (next >= jobs.length) { void w.terminate(); end(); return; } at = next++; w.postMessage(jobs[at]); };
    w.on("message", (x: Own) => { got[at] = x; if (++done % 20 === 0) console.log(done, "of", jobs.length, Math.round((Date.now() - started) / 1000), "s"); give(); }).on("error", (e) => { console.log("failed:", JSON.stringify(jobs[at])); fail(e); }); give();
  })));
  const { middle } = await import("../core/own.ts"), fresh: Record<string, Own> = {};
  for (const p of d.people) for (const role of ["lead", "help"] as const) { const mine = got.filter((_, i) => jobs[i]!.id === p.id && jobs[i]!.role === role); if (mine.length) fresh[`${p.id}/${role}`] = middle(mine); }
  // Whoever only has one role is found under their plain name.
  const named = Object.fromEntries(Object.entries(fresh).map(([k, x]) => { const [id, role] = k.split("/") as [string, string]; return [fresh[`${id}/${role === "lead" ? "help" : "lead"}`] ? k : id, x]; }));
  const before = some && existsSync(out) ? Object.fromEntries(Object.entries(JSON.parse(readFileSync(out, "utf8")) as Record<string, Own>).filter(([k]) => !some.includes(k.split("/")[0]!) && people.has(k.split("/")[0]!))) : {};
  writeFileSync(out, `{\n${Object.entries({ ...before, ...named }).sort(([x], [y]) => (x < y ? -1 : 1)).map(([k, x]) => `${JSON.stringify(k)}:${JSON.stringify(x)}`).join(",\n")}\n}\n`);
  console.log(jobs.length, "measured in", Math.round((Date.now() - started) / 1000), "s");
}
