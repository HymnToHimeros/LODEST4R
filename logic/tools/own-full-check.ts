// The same as own-check.ts for Genshin, whose fights are played by a separate program: how far the quick estimate of somebody's own gear is from a fight really played with it.
// Usage: node logic/tools/own-full-check.ts <gcsim> <results file> <weapons file> [how many teams, 48] [only this part: level, weapon, set, mains, rolls, skills, none]
import { fit, stands, type Gear, type Mine } from "../core/own.ts";
import { open, pick, reseed, rnd } from "./accounts.ts";
import { people } from "./common.ts";
import { many, sim } from "./play.ts";
import { arms, dressed, LEVELS, standard, strongest, timedOf, type Worn } from "./wear-full.ts";

const [, , gcsim, from, list, count, only] = process.argv as string[], { weapons, stars, once } = arms(list!), { table: t, data } = await open("genshin"), f = t.facts, chance = (x: number) => rnd() < x, may = (part: string) => !only || only.split("+").includes(part);
const name = (id: string) => t.names[id] ?? id, back = (l: Record<string, [string, unknown]>, id: string): [string, number] => { const [k, [, v]] = Object.entries(l).find(([, x]) => x[0] === id)!; return [k, v as number]; };
const write = (k: string, v: number): [string, string] => (k.endsWith("%") ? [k.slice(0, -1), `${Math.round(v * 100) / 100}%`] : [k, `${Math.round(v * 100) / 100}`]);

/** Somebody with gear drawn by chance: as the simulator wants it, and as the app writes it down. */
function draw(id: string, ref: Worn): { worn: Worn; mine: Mine } {
  const person = people.get(id)!, own = t.own[id] ?? t.own[`${id}/lead`]!, good = 0.3 + 0.7 * rnd(), w = { ...ref };
  if (may("level") && chance(0.4)) w.level = pick(LEVELS.slice(1));
  const skill = may("skills") ? Math.max(1, Math.round(9 * (0.3 + 0.7 * good))) : 9; w.talents = [skill, skill, skill];
  if (may("weapon")) { if (chance(0.5)) w.weapon = pick(weapons.filter((x) => x[1] === person.weapon && own.weapons[x[0]]))[0]; w.refine = once(w.weapon) ? (chance(0.8) ? 1 : 1 + Math.floor(rnd() * 5)) : 1 + Math.floor(rnd() * 5); if (chance(0.4)) w.arm = pick(LEVELS.slice(1)); }
  if (may("set") && chance(0.5)) { if (chance(0.35)) { w.set = ""; w.count = 0; } else w.set = pick(Object.keys(own.sets)); }
  const slots = Object.keys(own.mains); if (may("mains")) w.main = w.main.map((m, i) => (chance(0.35) ? pick(Object.keys(own.mains[slots[i]!]!).filter((x) => x !== "none").map((x) => (x === "own" ? person.element! : x))) : m));
  const stats = ["cr", "cd", "atk%", "hp%", "def%", "em", "er"], has = Object.fromEntries(stats.map((k) => [k, 2 + (ref.rolls[k] ?? 0)])), liked = stats.flatMap((k) => Array<string>(ref.rolls[k] ?? 0).fill(k));
  if (may("rolls")) { for (const k of stats) has[k] = 0; for (let i = 0; i < 34 * (0.35 + 0.65 * good); i++) { const k = chance(0.35 + 0.5 * good) && liked.length ? pick(liked) : pick(stats); has[k] = Math.min(14, has[k]! + 1); } }
  w.rolls = Object.fromEntries(stats.map((k) => [k, has[k]! - 2]));
  const main = (m: string): [string, string] => { const el = /^(pyro|hydro|electro|cryo|anemo|geo|dendro)$/.test(m), [k, v] = back(f.mains, el ? "own" : m), [x, y] = write(k, v); return [x.replace("*", m.replace(/^./, (c) => c.toUpperCase())), y]; };
  const piece = (slot: string, i: number): NonNullable<Mine["pieces"]>[number] => ({ slot, name: "", set: w.count && i < 4 ? name(w.set) : "", rarity: 5, level: 20, main: i < 2 ? ["HP", "4780"] : main(w.main[i - 2]!), subs: i ? [] : stats.filter((k) => has[k]).map((k): [string, string, number] => { const [x, one] = back(f.stats, k), [a, b] = write(x, one * has[k]!); return [a, b, 0]; }) });
  return { worn: w, mine: { id, name: person.name, rarity: person.rarity ?? 5, level: w.level[0], rank: 0, element: person.element!, skills: ["Normal Attack", "Skill", "Burst"].map((n) => ({ name: n, level: skill })), gear: { name: name(w.weapon), rarity: stars.get(w.weapon) ?? 4, level: w.arm[0], rank: w.refine }, pieces: [...Object.keys(f.places)].reduce((l, s) => [...l, s], ["Flower of Life", "Plume of Death"]).map(piece) } };
}

/** What the strengths say about a team's gear. */
const gearOf = (x: Worn): Gear => [name(x.weapon), name(x.set), x.main];

reseed(11);
const known = (r: { team: string[]; carry: string }) => r.team.every((q) => (q === r.carry ? t.own[`${q}/lead`] ?? t.own[q] : t.own[`${q}/help`] ?? t.own[q])), leads = [...new Map(strongest(from!).filter(known).reverse().map((r) => [r.carry, r])).values()].reverse().slice(0, Number(count ?? 48));
const timed = await timedOf(gcsim!, from!, leads, once), power = data.rules.curve ?? 0.4, off: number[] = [], shown: number[] = [], rows: string[] = [], started = Date.now();
const jobs = leads.flatMap((r) => { const p = timed.get(r); if (!p?.dps) return []; const drawn = r.team.map((q) => ({ q, ...draw(q, standard(p, q)) })); return [{ r, p, drawn }]; });
await many(jobs, async ({ r, p, drawn }) => {
  const play = (o: Record<string, Worn>) => sim(gcsim!, dressed(p, o), 12).then((x) => x.dps.mean as number).catch(() => 0);
  if (only === "none") { for (const { q } of drawn) { const ref = standard(p, q), m = draw(q, ref).mine, g = fit(t, q, m, q === r.carry, true, [], gearOf(ref)); if (Math.abs(g.left - 1) > 0.03) rows.push(`${q}: ${g.left.toFixed(2)} ${JSON.stringify(g.parts)}`); } return; }
  const base = await play({}), real = (await play(Object.fromEntries(drawn.map((x) => [x.q, x.worn])))) / base, fits = drawn.map((x) => ({ g: fit(t, x.q, x.mine, x.q === r.carry, true, [], gearOf(standard(p, x.q))), stood: stands(x.mine.level, f.top[0]) })), guess = fits.reduce((a, x) => a * x.g.left / x.stood, 1);
  for (const { g } of fits) if (g.strange.length) rows.push(`unknown: ${g.strange.join()}`);
  if (!(real > 0)) { rows.push(`nothing left: ${r.key}`); return; }
  off.push(Math.log(guess / real)); shown.push(guess ** power - real ** power); if (Math.abs(off.at(-1)!) > 0.5) rows.push(`${r.key}: guessed ${Math.round(guess * 100)}%, real ${Math.round(real * 100)}%`);
});
const sorted = (l: number[]) => l.map(Math.abs).sort((x, y) => x - y), at = (l: number[], p: number) => sorted(l)[Math.floor(l.length * p)] ?? 0, pc = (x: number) => `${Math.round((Math.exp(x) - 1) * 100)}%`, pts = (x: number) => (x * 100).toFixed(1);
console.log(`genshin${only ? `, only ${only}` : ""}: ${off.length} teams in ${Math.round((Date.now() - started) / 1000)} s. Damage: half are within ${pc(at(off, 0.5))}, nine of ten within ${pc(at(off, 0.9))}, on average ${pc(off.reduce((a, x) => a + x, 0) / off.length)} too high. On the page: half within ${pts(at(shown, 0.5))} points, nine of ten within ${pts(at(shown, 0.9))}.`);
if (process.env.ROWS) console.log(rows.slice(0, Number(process.env.ROWS)).join("\n"));
