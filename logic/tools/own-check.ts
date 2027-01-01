// How far the quick estimate of somebody's own gear (core/own.ts) is from a fight really played with that gear.
// Draws whole teams with weapons, sets, main stats, rolls, levels and abilities by chance, plays them, and compares. Changes no file.
// Usage: node logic/tools/own-check.ts <game> [how many teams, 60] [only this part: level, weapon, set, mains, rolls, skills]
import { spread } from "../core/dress.ts";
import { fit, stands, type Mine } from "../core/own.ts";
import { account, open, pick, rnd, reseed } from "./accounts.ts";
import { GAMES, wearing, type Build } from "./wear.ts";

const game = GAMES.find((g) => g === process.argv[2]); if (!game) throw new Error(`Which game? ${GAMES.join(" or ")}`);
const many = Number(process.argv[3] ?? 60), only = process.argv[4], { all, d, b, team, index, F, less, arm, weapons, stars, sets } = await wearing(game), { table: t, data } = await open(game); void account;
type Book = typeof b; type Free = Build & Record<string, unknown>;
const dressed = index.wears as (...x: Parameters<typeof index.wears>) => (id: string, main?: boolean) => Build, f = t.facts, [top, highest] = f.top, name = (id?: string) => (id ? t.names[id] ?? id : ""), chance = (x: number) => rnd() < x;
const may = (part: string) => !only || only.split("+").includes(part), back = (list: Record<string, [string, unknown]>, id: string): [string, unknown] => { const at = Object.entries(list).find(([, x]) => x[0] === id)!; return [at[0], at[1][1]]; };
/** "ATK%" and 12 as the app writes them. */
const write = (k: string, v: number): [string, string] => (k.endsWith("%") ? [k.slice(0, -1).replace(/^\* /, "@ "), `${v}%`] : [k, `${v}`]);
const places = Object.entries(f.places), pieces = [...b.gear.values()].filter((g) => g.base === "piece").map((g) => ({ id: g.id, set: / set=(\S+)/.exec(g.text)?.[1]?.replace(/^none$/, "") ?? "", slot: / slot=(\S+)/.exec(g.text)?.[1] ?? "" }));

/** Somebody with gear drawn by chance: as a calculator wants it, and as the app writes it down. */
function draw(id: string, ref: Build, bk: Book): { build: Build; book: Book; mine: Mine; stood: number } {
  const w = { ...ref } as Free; delete w.others; let book = bk; const good = 0.3 + 0.7 * rnd(), person = data.people.find((p) => p.id === id)!;
  // Level and abilities.
  const [level, stats, hits] = may("level") && chance(0.4) ? pick(F.level) : [top, 1, 1] as [number, number, number], names = game === "zenless" ? ["Basic Attack", "Dodge", "Assist", "Special Attack", "Chain Attack"] : ["Skill"], most = Math.max(...Array.from({ length: 20 }, (_, i) => i + 1).filter((l) => (f.skill(l, names[0]!) ?? 1) <= 1)), skill = may("skills") ? Math.max(1, Math.round(most * (0.3 + 0.7 * good))) : most, r = f.skill(skill, names[0]!)!;
  book = less(id, stats, hits * r, (1 + r) / 2, book);
  // The weapon.
  if (may("weapon") && chance(0.5)) w.cone = pick(weapons(id));
  const five = stars(w.cone) === 5, copies = may("weapon") ? five ? (chance(0.8) ? 1 : 1 + Math.floor(rnd() * 5)) : 1 + Math.floor(rnd() * 5) : five ? 1 : 5, [wl, atk, second] = may("weapon") && chance(0.4) ? pick(F.arm) : [highest, 1, 1] as [number, number, number];
  book = arm(w.cone, atk, second, five ? 1 + (1 / F.once - 1) * (copies - 1) / 4 : F.once + (1 - F.once) * (copies - 1) / 4, book);
  // Sets, main stats and rolls.
  const own = t.own[`${id}/lead`] ?? t.own[id]!; let worn: Mine["pieces"] = [];
  const piece = (slot: string, set: string, main: [string, string] = ["", ""], what = set) => ({ slot, name: name(what), set: name(set), rarity: 5, level: f.top[2], main, subs: [] as [string, string, number][] });
  if (may("set") && !chance(0.5)) w.set = chance(0.35) ? "" : pick(Object.keys(own.sets).filter((x) => sets("set").includes(x)));
  const kind = game === "star-rail" ? "ring" : "two"; if (own.extra && may("set") && !chance(0.6)) w[kind] = chance(0.3) ? "" : pick(Object.keys(own.extra));
  if (game === "endfield") {
    if (may("set") || may("rolls")) { if (chance(0.5)) { const slots = [...new Set(pieces.map((p) => p.slot))].flatMap((s) => (/glove|armor|armour|hand|body/.test(s) ? [s] : [s, s])).slice(0, 4), mine = slots.map((s) => pick(pieces.filter((p) => p.slot === s && (!w.set || p.set === w.set || chance(0.3))) .concat(pieces.filter((p) => p.slot === s)).slice(0, 12))); w.wear = mine.map((p) => p.id).join("+"); const n = (s: string) => mine.filter((p) => p.set === s).length; w.set = mine.find((p) => n(p.set) >= 3)?.set ?? ""; } else { w.set = ref.set; } }
    worn = (w.wear ?? "").split("+").map((x, i) => piece(`${i}`, pieces.find((p) => p.id === x)?.set ?? "", ["", ""], x));
  } else if (game === "silver-palace") worn = [...(w.set ? [0, 1, 2, 3].map((i) => piece(`${i}`, w.set)) : []), ...(w.two ? [piece("Epiphany", w.two as string)] : [])];
  else {
    for (const slot of Object.keys(own.mains)) if (may("mains") && !chance(0.65)) w[slot] = pick(Object.keys(own.mains[slot]!));
    const sum = Object.values(ref.rolls).reduce((n, x) => n + x, 0), rolls: Record<string, number> = {}, liked = Object.entries(ref.rolls).flatMap(([k, n]) => Array<string>(Math.round(n)).fill(k));
    if (may("rolls")) { for (let i = 0; i < sum * (0.35 + good); i++) { const k = chance(0.35 + 0.5 * good) ? pick(liked) : pick([...F.rolls, "", "", ""]); if (k) rolls[k] = (rolls[k] ?? 0) + 1; } w.rolls = rolls as Build["rolls"]; }
    const main = (slot: string, k: string): [string, string] => { const [n, v] = back(f.mains, k), [x, y] = write(n, typeof v === "number" ? v : (v as Record<string, number>)[slot]!); return [x.replace("@", person.element ?? "x"), y]; };
    const slots = game === "wuthering-waves" ? ["Cost 4", "Cost 3", "Cost 3", "Cost 1", "Cost 1"] : game === "zenless" ? ["Slot 1", "Slot 2", "Slot 3", "Slot 4", "Slot 5", "Slot 6"] : ["Head", "Hands", "Body", "Feet", "Planar Sphere", "Link Rope"], seen: Record<string, number> = {};
    const full = w.set ? f.full(w.set) : 0;
    worn = slots.map((slot, i) => { const at = places.find(([x]) => x === slot)?.[1], n = (seen[slot] = (seen[slot] ?? 0) + 1) - 1, k = at ? String(w[at]).split("+") : []; const set = game === "star-rail" ? (i < 4 ? w.set : w.ring as string) : i < full ? w.set : i - full < 2 && i >= (w.set ? full : slots.length - 2) ? w.two as string ?? "" : ""; return piece(slot, set, at ? main(at, k[Math.min(n, k.length - 1)]!) : ["", ""]); });
    for (const [k, n] of Object.entries(w.rolls)) { const [x, size] = back(f.stats, k); worn[0]!.subs.push([write(x, 1)[0], write(x, Math.round(n * (size as number) * 100) / 100)[1], 0]); }
  }
  const mine: Mine = { id, name: person.name, rarity: person.rarity ?? 5, level, rank: 0, ...(person.element ? { element: person.element } : {}), skills: names.map((n) => ({ name: n, level: skill })), gear: { name: name(w.cone), rarity: stars(w.cone), level: wl, rank: copies }, pieces: worn };
  return { build: w, book, mine, stood: stands(level, top) };
}

/** In Star Rail somebody who wears other gear spends the skill points in another way as well. */
const ways = (like: ReturnType<typeof team.play>) => (game === "star-rail" ? [[0, 0], [1, 1], [2, 2], [3, 3]].map((left) => ({ ...like, left })) : [like]) as ReturnType<typeof team.play>[];
reseed(11);
const single: Record<string, number[]> = {};
// Whoever wears exactly the standard build must come out at 100%.
if (only === "none") for (const s of [...d.strengths].sort((x, y) => y.dps - x.dps).slice(0, 400)) for (const q of s.team) { if (!t.own[q] && !t.own[`${q}/lead`]) continue; const x = draw(q, dressed(b, all.builds)(q, q === s.lead), b), g = fit(t, q, x.mine, q === s.lead, true); if (Math.abs(g.left - 1) > 0.02) single[`${q}/${q === s.lead}`] = [g.left, ...Object.values(g.parts)]; }
/** Only teams in which everybody does what they are measured for. */
const flag = (q: string, ...x: string[]) => x.some((k) => b.kits.get(q)!.flags.has(k)), fitting = (team: string[], lead: string) => team.every((q) => (q === lead ? t.own[`${q}/lead`] || flag(q, "lead", "both") : t.own[`${q}/help`] || !flag(q, "lead", "both")));
const strong = [...d.strengths].filter((s) => fitting(s.team, s.lead)).sort((x, y) => y.dps - x.dps), leads = [...new Map(strong.map((s) => [s.lead, s] as const).reverse()).values()].slice(0, 60), off: number[] = [], shown: number[] = [], rows: string[] = [], started = Date.now(), power = data.rules.curve ?? 0.4;
for (let n = 0; n < many && Date.now() - started < 55000; n++) {
  const s = pick(leads), at = s.team.indexOf(s.lead); if (at < 0 || s.team.some((q) => !t.own[q] && !t.own[`${q}/lead`])) continue;
  const wear = dressed(b, all.builds), as = spread(b.gear, s.team, (q) => wear(q, q === s.lead), s.lead, !!team.suited), like = team.play(b, s.team, at, as), worn = new Map(s.team.map((q, i) => [q, (like as { worn?: Build[] }).worn?.[i] ?? as(q)])), base = team.worth(team.again(b, s.team, (q) => worn.get(q)!, at, like));
  let book = b, guess = 1; const drawn = new Map<string, Build>();
  for (const q of s.team) { const x = draw(q, worn.get(q)!, book), g = fit(t, q, x.mine, q === s.lead, true); book = x.book; drawn.set(q, x.build); guess *= g.left / x.stood; if (g.strange.length) rows.push(`unknown: ${g.strange.join()}`); }
  // Some gear speaks of what only certain characters have. Nobody else would wear it.
  let real = 0; try { real = Math.max(...ways(like).map((l) => team.worth(team.again(book, s.team, (q) => drawn.get(q)!, at, l)))) / base; } catch { continue; } if (!(real > 0)) { rows.push(`nothing left: ${s.team.join("+")}`); continue; }
  off.push(Math.log(guess / real)); shown.push(guess ** power - real ** power); if (Math.abs(off.at(-1)!) > 0.5) rows.push(`${s.team.join("+")}: guessed ${Math.round(guess * 100)}%, real ${Math.round(real * 100)}%`);
}
for (const [k, l] of Object.entries(single)) console.log(k.padEnd(34), l.map((x) => x.toFixed(2)).join("  "));
const sorted = (l: number[]) => l.map(Math.abs).sort((x, y) => x - y), at = (l: number[], p: number) => sorted(l)[Math.floor(l.length * p)]!, pc = (x: number) => `${Math.round((Math.exp(x) - 1) * 100)}%`, pts = (x: number) => (x * 100).toFixed(1);
console.log(`${game}${only ? `, only ${only}` : ""}: ${off.length} teams in ${Math.round((Date.now() - started) / 1000)} s. Damage: half are within ${pc(at(off, 0.5))}, nine of ten within ${pc(at(off, 0.9))}, on average ${pc(off.reduce((a, x) => a + x, 0) / off.length)} too ${off.reduce((a, x) => a + x, 0) > 0 ? "high" : "low"}. On the page: half within ${pts(at(shown, 0.5))} points, nine of ten within ${pts(at(shown, 0.9))}.`);
if (process.env.ROWS) console.log(rows.slice(0, Number(process.env.ROWS)).join("\n"));
