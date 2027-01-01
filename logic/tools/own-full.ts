// The same as own.ts for Genshin, whose fights are played by a separate program: what every weapon, set, main stat, good roll, level and talent is worth to somebody's strongest teams.
// Usage: node logic/tools/own-full.ts <gcsim> <results file> <weapons file: [id, class, rarity] per weapon> <sets, comma separated> [only these characters, with commas]
// Every fight that was played is kept beside the results file (own-fights.jsonl), so it can be stopped and started again.
import { appendFileSync, existsSync, readFileSync, writeFileSync } from "node:fs";
import { bests, data, key, orderOf, people, write } from "./common.ts";
import { insert, many, sim, type Played, type Rolls } from "./play.ts";
import { ALIVE } from "../genshin/index.ts";
import { simName, stat } from "./build.ts";
import { suited, wear } from "./suit.ts";
import { middle, type Own } from "../core/own.ts";

const [, , gcsim, from, arms, sets, only] = process.argv as string[], some = only ? data.people.filter((p) => only.split(",").includes(p.id)) : data.people, out = new URL("../genshin/own.json", import.meta.url), kept = from!.replace(/[^/]*$/, "own-fights.jsonl");
const weapons = JSON.parse(readFileSync(arms!, "utf8")) as [string, string, number][], stars = new Map(weapons.map((w) => [w[0], w[2]]));
/** Counted with one copy: five stars, and what only comes from wishes or the battle pass. Same list as in gear.ts. */
const ONCE = new Set(["serpentspine", "deathmatch", "wolffang", "theblacksword", "solarpearl", "theviridescenthunt", "sacrificialjade", "scionoftheblazingsun", "talkingstick", "balladofthefjords", "jadevista", "frostbreath", "clashofkings", "hereticsmoltenblade", "forgedbythegoldenmelody", "thealleyflash", "thewidsith"]), GIVEN = new Set(["exaiphanesblade"]);
const once = (w: string) => ONCE.has(w) || (stars.get(w) === 5 && !GIVEN.has(w)), ITER = 8;

type Row = Played & { team: string[]; key: string; order: string[] };
const best = new Map<string, Row>(); for (const r of bests<Row>(from!)) if (r.dps) best.set(key(r.team), r);
const value = (r: Row) => r.dps * ALIVE[Math.min(2, r.team.reduce((a, id) => a + (people.get(id)!.stays ?? 0), 0))]!, rows = [...best.values()].sort((a, b) => value(b) - value(a));
interface Job { id: string; role: "lead" | "help"; row: Row }
const jobs: Job[] = [];
for (const p of some) {
  const mine = rows.filter((r) => r.team.includes(p.id)), lead = mine.filter((r) => r.carry === p.id), help = mine.filter((r) => r.carry !== p.id), first = lead.length * 2 >= mine.length ? lead : help;
  for (const list of [lead, help]) {
    // The role somebody hardly ever has, or where they are much weaker, says nothing about them.
    if (!list.length || list !== first && (list.length < 5 || value(list[0]!) < value(first[0]!) * 0.85)) continue;
    const one = list[0]!, alike = (r: Row) => r.team.filter((q) => one.team.includes(q)).length, other = list.slice(1, 15).sort((a, b) => alike(a) - alike(b) || value(b) - value(a))[0];
    // Two teams, as different as possible, for whoever deals the damage. What a helper wears changes less, there the strongest team is enough.
    for (const row of [one, ...(other && list === lead ? [other] : [])]) jobs.push({ id: p.id, role: list === lead ? "lead" : "help", row });
  }
  if (!mine.length) console.log("no team for", p.id);
}
// The results file keeps the gear of a team and not its timing, so that is worked out once more first.
const timed = new Map(await many([...new Set(jobs.map((j) => j.row))], async (r) => {
  const s = write(r.team).find((x) => x.carry === r.carry); if (!s) return [r, undefined] as const;
  const text = [s.text, ...s.orders].find((t) => orderOf(t).join() === r.order.join()) ?? s.text;
  return [r, await suited(gcsim!, wear({ ...s, text }, r.gear, once), r.rolls, 12, [2])] as const;
}));
console.log(jobs.length, "to measure in", timed.size, "teams");

/** What somebody wears, as it stands in the script. */
interface Worn { weapon: string; refine: number; set: string; count: number; main: string[]; rolls: Rolls; level: [number, number]; arm: [number, number]; talents: [number, number, number] }
const had = new Map<string, number>(); if (existsSync(kept)) for (const l of readFileSync(kept, "utf8").split("\n")) if (l) { const [k, v] = JSON.parse(l) as [string, number]; had.set(k, v); }
const gone = [[90, 90], [80, 90], [60, 70], [30, 40]] as [number, number][], round = (x: number) => Math.round(x * 1000) / 1000;
/** Nobody gets more than twelve good rolls into one stat. */
const moved = (r: Rolls, from: string, to: string, n = r[from] ?? 0): Rolls => { const k = Math.min(n, Math.max(0, 12 - (r[to] ?? 0))); return { ...r, [from]: (r[from] ?? 0) - k, [to]: (r[to] ?? 0) + k }; };

const got = new Map<Job, Own>(); let done = 0; const started = Date.now();
/** One character in one team. Runs on one core, everything one after the other. */
async function measure(j: Job): Promise<Own | undefined> {
  const r = timed.get(j.row); if (!r?.dps) return undefined;
  const n = simName(j.id), g = r.gear[j.id]!, kind = people.get(j.id)!.weapon!, full = insert(r.script, r.rolls), refine = Number(new RegExp(`${n} add weapon="[^"]*" refine=(\\d)`).exec(r.script)![1]);
  const ref: Worn = { weapon: g.weapon, refine, set: g.set, count: 4, main: g.main, rolls: r.rolls[n]!, level: gone[0]!, arm: gone[0]!, talents: [9, 9, 9] };
  const script = (w: Worn, bare = false) => insert(r.script.replace(new RegExp(`(^|\\n)${n} char [^\\n]*`), (x) => x.replace(/lvl=\d+\/\d+/, `lvl=${w.level.join("/")}`).replace(/talent=[\d,]+/, `talent=${w.talents.join(",")}`))
    .replace(new RegExp(`${n} add weapon="[^"]*" refine=\\d lvl=\\d+/\\d+`), `${n} add weapon="${w.weapon}" refine=${w.refine} lvl=${w.arm.join("/")}`)
    .replace(new RegExp(`\\n${n} add set="[^"]*" count=4;`), w.count ? `\n${n} add set="${w.set}" count=${w.count};` : "")
    .replace(new RegExp(`((?:^|\\n)${n} add stats hp=4780 atk=311)[^;\\n]*`), `$1 ${w.main.filter(Boolean).map(stat).join(" ")}`), { ...r.rolls, [n]: bare ? Object.fromEntries(["atk%", "hp%", "def%", "em", "er", "cr", "cd"].map((k) => [k, -2])) : w.rolls });
  const play = async (w: Worn, bare = false) => { const id = `${j.row.key}|${j.id}|${bare ? "bare|" : ""}${JSON.stringify(w)}`; let v = had.get(id); if (v === undefined) { v = (await sim(gcsim!, script(w, bare), ITER).catch(() => undefined))?.dps.mean ?? 0; had.set(id, v!); appendFileSync(kept, JSON.stringify([id, Math.round(v!)]) + "\n"); } return v!; };
  if (script(ref) !== full) throw new Error(`${j.id}: the script came out different`);
  const base = await play(ref); if (!base) return undefined; const share = async (w: Partial<Worn>, bare = false) => (await play({ ...ref, ...w }, bare)) / base;
  const crit = /^c[rd]$/.test(ref.main[2]!), own: Own = { weapons: {}, plain: 1, sets: {}, none: round(await share({ count: 0 })), mains: {}, rolls: {}, good: 0, curve: [], level: [], arm: [], skills: [] };
  const grow = ref.main.find((x) => ["atk", "hp", "def", "em"].includes(x)) ?? "atk", pct = grow === "em" ? "em" : `${grow}%`, less = (ref.rolls.cr ?? 0) <= (ref.rolls.cd ?? 0) ? "cr" : "cd";
  /** The same quality, spread in another way: Crit Rate or CRIT DMG on the circlet, less or more Energy Recharge. Whoever holds another weapon does that as well. */
  const ways = (w: Worn): Worn[] => [
    ...(crit ? [{ ...w, main: [...w.main.slice(0, 2), w.main[2] === "cr" ? "cd" : "cr"], rolls: { ...w.rolls, cr: w.rolls.cd ?? 0, cd: w.rolls.cr ?? 0 } }] : []),
    ...((w.rolls.er ?? 0) >= 2 ? [{ ...w, rolls: moved(w.rolls, "er", crit ? less : pct) }] : []),
    ...((w.rolls.er ?? 0) < 8 ? [{ ...w, rolls: moved(w.rolls, (["em", pct, "cr", "cd"] as const).find((k) => (w.rolls[k] ?? 0) >= 4) ?? "cd", "er", 6) }] : []),
    ...(w.main[0] === "er" ? [{ ...w, main: [grow, ...w.main.slice(1)] }] : []),
  ];
  const top = async (w: Partial<Worn>, over = 0.85): Promise<[number, Worn]> => { let now: [number, Worn] = [await share(w), { ...ref, ...w }]; if (now[0] > over) for (const x of ways(now[1])) { const v = await share(x); if (v > now[0]) now = [v, x]; } return now; };
  for (const [w, type] of weapons) if (type === kind) { const one = once(w), [v, x] = await top({ weapon: w, refine: one ? 1 : 5 }), other = await share({ ...x, refine: one ? 5 : 1 }); if (v) own.weapons[w] = one ? [round(v), round(Math.max(v, other))] : [round(Math.min(v, other)), round(v)]; }
  // The plainest one there is, for those nobody has described.
  own.plain = Math.min(...Object.values(own.weapons).map((x) => x[0]));
  for (const s of sets!.split(",")) { const [v] = await top({ set: s }, own.none + 0.02); if (v) own.sets[s] = round(v); }
  const el = people.get(j.id)!.element!, slots: [string, string[]][] = [["sands", ["atk", "hp", "def", "em", "er"]], ["goblet", [el, "phys", "atk", "hp", "def", "em"]], ["circlet", ["cr", "cd", "atk", "hp", "def", "em", "heal"]]];
  for (const [at, [slot, list]] of slots.entries()) { const l: Record<string, number> = {}; for (const m of list) l[m === el ? "own" : m] = round(await share({ main: ref.main.map((x, i) => (i === at ? m : x)) })); if (slot === "circlet") l.cr = l.cd = Math.max(l.cr!, l.cd!); l.none = round(await share({ main: ref.main.map((x, i) => (i === at ? "" : x)) })); own.mains[slot] = l; }
  const stats = ["cr", "cd", "atk%", "hp%", "def%", "em", "er"], gain: Record<string, number> = {}; for (const k of stats) gain[k] = Math.max(0, Math.log(await share({ rolls: { ...ref.rolls, [k]: (ref.rolls[k] ?? 0) + 5 } })));
  const most = Math.max(1e-3, ...Object.values(gain)); own.rolls = Object.fromEntries(stats.map((k) => [k, Math.round(gain[k]! / most * 100) / 100]).filter(([, x]) => (x as number) >= 0.05)) as Record<string, number>;
  // Where no stat makes a difference by itself, those the standard build is made of count.
  if (Object.keys(own.rolls).length < 2) for (const k of stats) if ((ref.rolls[k] ?? 0) >= 4) own.rolls[k] = Math.max(own.rolls[k] ?? 0, 0.5);
  // Two rolls of everything come with the standard build, and twenty more where they help.
  own.good = Math.round(stats.reduce((a, k) => a + (2 + (ref.rolls[k] ?? 0)) * Math.max(own.rolls[k] ?? 0, (ref.rolls[k] ?? 0) >= 4 ? 0.5 : 0), 0) * 10) / 10;
  const times = (x: number) => Object.fromEntries(stats.map((k) => [k, (2 + (ref.rolls[k] ?? 0)) * x - 2])) as Rolls;
  own.curve = [[0, round(await share({}, true))], [0.5, round(await share({ rolls: times(0.5) }))], [1.4, round(await share({ rolls: times(1.4) }))]];
  for (const l of gone.slice(1)) { own.level.push([l[0], round(await share({ level: l }))]); own.arm.push([l[0], round(await share({ arm: l }))]); }
  // Talents at 6 hit 1.4 times as hard as at 1, at 9 it is 1.7 times.
  const six = async (t: [number, number, number]) => Math.round((1 - (await share({ talents: t }))) / (1 - 1.4 / 1.7) * 1000) / 1000; own.skills = [await six([6, 9, 9]), await six([9, 6, 9]), await six([9, 9, 6])];
  return own;
}
await many(jobs, async (j) => { const o = await measure(j); if (o) got.set(j, o); if (++done % 10 === 0) console.log(done, "of", jobs.length, Math.round((Date.now() - started) / 1000), "s"); });
const fresh: Record<string, Own> = {};
for (const p of some) { const has = (["lead", "help"] as const).filter((role) => jobs.some((j) => j.id === p.id && j.role === role && got.has(j))); for (const role of has) fresh[has.length > 1 ? `${p.id}/${role}` : p.id] = middle(jobs.filter((j) => j.id === p.id && j.role === role && got.has(j)).map((j) => got.get(j)!)); }
const before = only && existsSync(out) ? Object.fromEntries(Object.entries(JSON.parse(readFileSync(out, "utf8")) as Record<string, Own>).filter(([k]) => !some.some((p) => p.id === k.split("/")[0]))) : {};
writeFileSync(out, `{\n${Object.entries({ ...before, ...fresh }).sort(([x], [y]) => (x < y ? -1 : 1)).map(([k, x]) => `${JSON.stringify(k)}:${JSON.stringify(x)}`).join(",\n")}\n}\n`);
console.log(Object.keys(fresh).length, "characters measured in", Math.round((Date.now() - started) / 1000), "s");
