// What somebody's own gear does for their team. Every number was measured beforehand, one thing at a time (tools/own.ts), as a share of what the team does with the standard build.
// A real character is the product of these shares, so an account is judged at once, without playing a fight. Knows no game: what stats are called and how levels count comes in through Facts.

/** One character in one role. 1 is the standard build, 0.9 means that the whole team deals a tenth less. */
export interface Own {
  /** By weapon: with one copy, and with all five. A third number says that it comes with all five in the standard build, because it is easy to get. */
  weapons: Record<string, [one: number, all: number, easy?: 1]>;
  /** A weapon without any effect, for those nobody has described. */
  plain: number;
  /** By set, all pieces worn. */
  sets: Record<string, number>;
  /** Without any set. */
  none: number;
  /** The second kind of set, where there is one (Planar Ornaments, Epiphanies), and without it. */
  extra?: Record<string, number>; bare?: number;
  /** By place and main stat. */
  mains: Record<string, Record<string, number>>;
  /** What a good roll of each stat is worth, next to the best one. Where every piece of gear has its own fixed stats: what one point is worth. */
  rolls: Record<string, number>;
  /** Good rolls in the standard build, counted by what they are worth. */
  good: number;
  /** Share of these good rolls, and what is left of the damage. */
  curve: [share: number, left: number][];
  /** Level of the character and of the weapon, and what is left of the damage. The highest level isn't in the list. */
  level: [level: number, left: number][]; arm: [level: number, left: number][];
  /** How much of the damage hangs on the abilities, all together or one by one. */
  skills: number | number[];
}

const mid = (x: number[]) => Math.round(Math.exp(x.reduce((a, v) => a + Math.log(Math.max(v, 1e-3)), 0) / x.length) * 1000) / 1000;
/** Several measurements of the same character as one. */
export function middle(all: Own[]): Own {
  const first = all[0]!; if (all.length === 1) return first;
  const list = (of: (o: Own) => Record<string, number>) => Object.fromEntries(Object.keys(of(first)).map((k) => [k, mid(all.map((o) => of(o)[k]!).filter((x) => x !== undefined))])), line = (of: (o: Own) => [number, number][]) => of(first).map(([x], i) => [x, mid(all.map((o) => of(o)[i]![1]))] as [number, number]), plain = (x: number[]) => Math.round(x.reduce((a, v) => a + v, 0) / x.length * 1e5) / 1e5;
  const stats = [...new Set(all.flatMap((o) => Object.keys(o.rolls)))];
  return {
    weapons: Object.fromEntries(Object.entries(first.weapons).map(([k, [, , easy]]) => [k, [...[0, 1].map((i) => mid(all.map((o) => o.weapons[k]![i]!))), ...(easy ? [1] : [])] as [number, number, 1?]])), plain: mid(all.map((o) => o.plain)), sets: list((o) => o.sets), none: mid(all.map((o) => o.none)),
    ...(first.extra ? { extra: list((o) => o.extra!), bare: mid(all.map((o) => o.bare!)) } : {}), mains: Object.fromEntries(Object.keys(first.mains).map((s) => [s, list((o) => o.mains[s]!)])),
    rolls: Object.fromEntries(stats.map((k) => [k, plain(all.map((o) => o.rolls[k] ?? 0))])), good: Math.round(plain(all.map((o) => o.good)) * 10) / 10, curve: line((o) => o.curve), level: line((o) => o.level), arm: line((o) => o.arm),
    skills: Array.isArray(first.skills) ? first.skills.map((_, i) => plain(all.map((o) => (o.skills as number[])[i]!))) : plain(all.map((o) => o.skills as number)),
  };
}

/** What the app knows about somebody. The same shape as its own list of characters. */
export interface Mine {
  id: string; name: string; rarity: number; level: number; /** Copies on top of the first. */ rank: number; element?: string;
  skills?: { name: string; level: number }[]; gear?: { name: string; rarity: number; level: number; rank: number };
  pieces?: { slot: string; name: string; set: string; rarity: number; level: number; main: [string, string]; subs: [name: string, value: string, rolls: number][] }[]; typed?: boolean;
}
export interface Spare { name: string; level: number; rank: number; who?: string }
/** What differs from game to game. Stats are written as the app writes them, with "%" behind those that are a percentage. */
export interface Facts {
  /** Highest level of a character, of a weapon and of a piece of gear in the standard build. */ top: [person: number, weapon: number, piece: number];
  /** Places where the main stat can be chosen, as the app calls them. */ places: Record<string, string>; /** Where a place is empty, the second piece of another place stands there. */ second?: Record<string, string>;
  /** Main stats, and what each gives at its highest, by place where that differs. "* DMG Bonus%" stands for one with any element before it. */ mains: Record<string, [main: string, most: number | Record<string, number>]>;
  /** What a stat is called here, and how much of it makes one good roll. */ stats: Record<string, [stat: string, roll: number]>;
  /** How many pieces make a full set, and how many somebody can wear that count for sets. */ full: (set: string) => number; worn: number;
  /** How hard an ability hits at a level, compared with the standard build. Nothing for one that doesn't count. */ skill: (level: number, name: string) => number | undefined;
  /** The name the game gives somebody, where ours is another, and who that is here. One name can be several people, by element. */ alias?: Record<string, string | ((c: Mine) => string | undefined)>;
  /** Who else comes with somebody: the game's main character can change element or path. */ along?: (id: string) => string[];
  /** Elements that count as another one on gear. */ like?: Record<string, string>;
  /** Names of gear whose place isn't a place but a kind of its own. */ extra?: (place: string) => boolean; /** How many pieces of that kind make a set. */ few?: number;
  /** Fixed stats of a piece of gear, where every piece has its own. */ gives?: (id: string) => [string, number][]; /** The pieces somebody wears in the standard build. */ wears?: (id: string, lead: boolean) => string[];
  /** Words for the page. "#" in `set` is the number of pieces. */ words: { set: string; extra?: string; skills: string; copies: string; stats: Record<string, string>; places: Record<string, string> };
}

/** Lower case, letters and digits only: how names are compared. */
export const plain = (name: string) => name.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "");

/** One thing that could be better: what, by how much the whole team would gain, and in words. */
export interface Todo { who: string; what: "level" | "weapon level" | "abilities" | "weapon" | "set" | "main stat" | "good rolls"; text: string; more: number }
export interface Fit {
  /** What is left of the team's damage with this character as they are, next to the standard build. */
  left: number;
  /** The same once everything is finished that only takes time: with the best weapon they can have from this account. */
  built: number;
  parts: { level: number; weapon: number; set: number; mains: number; rolls: number; skills: number };
  /** What nobody knows about them, so it counts as well built. "gear stats" where it is known which set they wear and not what is on it, "numbers" if nothing was measured for them. */
  unknown: ("level" | "weapon" | "gear" | "gear stats" | "abilities" | "numbers")[];
  /** A weapon or a set the core has no numbers for. */
  strange: string[];
  /** The weapon and the set they wear, by our names. */
  weapon?: string; set?: string; /** Good rolls they have, and those of the standard build. */ good?: [number, number];
  todo: Todo[];
}

/** Between two measured points, and beyond the last one half as steeply. Points must be sorted. */
export function along(points: [number, number][], x: number): number {
  const p = points; if (x <= p[0]![0]) return p[0]![1];
  for (let i = 1; i < p.length; i++) if (x <= p[i]![0]) { const [a, u] = p[i - 1]!, [b, v] = p[i]!; return u + (v - u) * (x - a) / (b - a); }
  const [a, u] = p.at(-2)!, [b, v] = p.at(-1)!; return v + Math.max(0, (v - u) / (b - a)) * (x - b) / 2;
}
/** More of something never does harm, and somebody at the highest level is the standard build: what was measured otherwise is chance. */
const rising = (points: [number, number][], most = Infinity): [number, number][] => { let top = 0; return points.map(([x, y]) => [x, (top = Math.max(top, Math.min(y, most)))]); };
const number = (x: string) => parseFloat(x.replace(/,/g, "")), key = (n: string, v: string) => n + (v.endsWith("%") ? "%" : "");

/** Rule of thumb: whoever is far below the highest level falls in hard fights, whatever they do there. */
export const stands = (level: number, top: number) => (level >= top * 0.78 ? 1 : 1 - 0.35 * (1 - level / (top * 0.78)));
/** Rule of thumb: what two pieces of a second set are worth, in good rolls. */
const PAIR = 2.5;

/** Everything about one game that is needed to judge a character. */
export interface Table { own: Record<string, Own>; facts: Facts; /** Our names of weapons and sets, by id. */ names: Record<string, string>; ids: Map<string, string>; /** Those who heal. For them a main stat that makes them heal more is right, even if nobody hits harder for it. */ heal: Set<string> }
export const table = (own: Record<string, Own>, facts: Facts, names: Record<string, string>, heal: Iterable<string> = []): Table => ({ own, facts, names, ids: new Map([...Object.keys(names).map((id): [string, string] => [plain(id), id]), ...Object.entries(names).map(([id, n]): [string, string] => [plain(n), id])]), heal: new Set(heal) });

/** What a team was worked out with, by name: weapon, set, main stats in the order of their places. */
export type Gear = [weapon: string, set: string, main: string[]];
/** What somebody does for a team with what they have now. `known`: whether the account tells what its characters wear at all. `gear`: what this very team was worked out with. */
export function fit(t: Table, id: string, c: Mine, lead: boolean, known: boolean, spare: Spare[] = [], gear?: Gear): Fit {
  const f = t.facts, o = t.own[`${id}/${lead ? "lead" : "help"}`] ?? t.own[id], unknown: Fit["unknown"] = [], strange: string[] = [], todo: Todo[] = [], parts = { level: 1, weapon: 1, set: 1, mains: 1, rolls: 1, skills: 1 };
  const [top, highest, full] = f.top, stood = c.level ? stands(c.level, top) : 1;
  if (!o) { if (c.level) parts.level = stood * Math.min(1, 0.4 + 0.6 * c.level / top); return { left: parts.level, built: 1, parts, unknown: ["numbers"], strange, todo }; }
  // The tables hold for somebody's strongest teams. Where this team was worked out with something else, that counts as well built here, and what is better elsewhere isn't better here.
  const beside = (now: number, its = 1) => (now <= its ? now / its : Math.max(1, now / Math.max(1, its))), element = plain(c.element ?? ""), mine = f.like?.[element] ?? element;
  const theirs = gear && { weapon: o.weapons[t.ids.get(plain(gear[0])) ?? ""], set: t.ids.get(plain(gear[1])) ?? "", main: gear[2].map((m) => (m === mine || m === element ? "own" : m)) };
  const add = (what: Todo["what"], text: string, now: number, then: number) => { const more = then / now - 1; if (more >= 0.01) todo.push({ who: id, what, text, more }); };
  const whole = (set: string) => { const n = f.full(set); return n === 1 ? f.words.set.replace("# pieces", "1 piece") : f.words.set.replace("#", String(n)); }, line = (l: [number, number][], most: number, x: number) => along(rising([...[...l].sort((a, b) => a[0] - b[0]), [most, 1]], 1), Math.min(x, most));

  if (c.level) { parts.level = line(o.level, top, c.level) * stood; if (c.level < top) add("level", `Level ${c.level} to ${top}`, parts.level, 1); } else unknown.push("level");

  // The abilities, all of them together or one by one.
  const each = (c.skills ?? []).flatMap((s) => { const r = f.skill(s.level, s.name); return r === undefined ? [] : [{ ...s, r }]; });
  if (!each.length) unknown.push("abilities");
  else if (Array.isArray(o.skills)) { const k = o.skills; (each.length > k.length ? [...each.slice(0, k.length - 1), each.at(-1)!] : each).forEach((s, i) => { const now = 1 - clamp(k[i]!) * (1 - s.r); parts.skills *= now; if (s.r < 1) add("abilities", `${s.name} from level ${s.level} to ${goal(f, s.name)}`, now, 1); }); }
  else { const r = each.reduce((n, s) => n + s.r, 0) / each.length, low = each.filter((s) => s.r < 1).sort((x, y) => x.r - y.r); parts.skills = 1 - clamp(o.skills) * (1 - r); if (low.length) add("abilities", low.length > 2 ? `All ${f.words.skills} to level ${goal(f, low[0]!.name)}` : low.map((s) => `${s.name} from level ${s.level} to ${goal(f, s.name)}`).join(", "), parts.skills, 1); }

  // The weapon: which one, how many copies of it, and its level.
  const its = theirs?.weapon?.[theirs.weapon[2] ? 1 : 0];
  const armed = (name: string, copies: number, level: number): [number, string | undefined] => { const w = t.ids.get(plain(name)), at = w === undefined ? undefined : o.weapons[w]; return [beside(at ? at[0] + (at[1] - at[0]) * (Math.min(5, Math.max(1, copies)) - 1) / 4 : o.plain, its) * (level ? line(o.arm, highest, level) : 1), at ? w : undefined]; };
  let weapon: string | undefined, built = 1;
  if (c.gear?.name) {
    [parts.weapon, weapon] = armed(c.gear.name, c.gear.rank, c.gear.level); if (!weapon) strange.push(c.gear.name);
    if (c.gear.level && c.gear.level < highest) add("weapon level", `${c.gear.name} from level ${c.gear.level} to ${highest}`, line(o.arm, highest, c.gear.level), 1);
  } else if (c.typed || !known) unknown.push("weapon"); else parts.weapon = beside(o.plain, its) * line(o.arm, highest, 1);
  // Another one that lies around unused counts as raised too, or an old one would always win.
  const free = spare.filter((s) => !s.who && plain(s.name) !== plain(c.gear?.name ?? "")).map((s) => ({ s, v: armed(s.name, s.rank, highest) })).filter((x) => x.v[1]).sort((x, y) => y.v[0] - x.v[0])[0];
  const mineAt = c.gear?.name ? armed(c.gear.name, c.gear.rank, highest)[0] : undefined; if (mineAt ?? free?.v[0]) built = Math.max(mineAt ?? 0, free?.v[0] ?? 0);
  if (free && c.gear?.name) { const now = mineAt!; if (free.v[0] > now * 1.02) add("weapon", `${t.names[free.v[1]!]} instead of ${c.gear.name}, it lies unused in your bag`, now, free.v[0]); }

  // What they wear.
  const worn = c.pieces ?? (c.typed || !known ? undefined : []); let set: string | undefined, good: Fit["good"];
  if (!worn) unknown.push("gear");
  else {
    const extra = (p: { slot: string }) => !!f.extra?.(p.slot), count = new Map<string, number>(), other = new Map<string, number>(), word = (s: string) => t.names[s]!;
    for (const p of worn) { if (!p.set) continue; const s = t.ids.get(plain(p.set)); if (!s || o.sets[s] === undefined && o.extra?.[s] === undefined) { if (!strange.includes(p.set)) strange.push(p.set); continue; } const m = extra(p) || o.sets[s] === undefined ? other : count; m.set(s, (m.get(s) ?? 0) + 1); }
    const complete = [...count].filter(([s, n]) => n >= f.full(s)).map(([s]) => s).sort((x, y) => o.sets[y]! - o.sets[x]!), // The standard build fills the places a set leaves free with a pair, so only what differs from that counts.
      pairs = [...count].filter(([s, n]) => !complete.includes(s) && n >= 2).length - Math.floor((f.worn - (complete[0] ? f.full(complete[0]) : Math.min(...Object.keys(o.sets).map(f.full)))) / 2), best = Object.entries(o.sets).reduce((a, x) => (x[1] > a[1] ? x : a), ["", 0]);
    const goes = theirs && o.sets[theirs.set], aim: [string, number] = goes && best[1] <= Math.max(1, goes) * 1.03 ? [theirs.set, goes] : best;
    set = complete[0]; parts.set = beside(set ? o.sets[set]! : o.none, goes); if (parts.set < beside(aim[1], goes) * 0.97) add("set", `${whole(aim[0])} ${word(aim[0])}`, parts.set, beside(aim[1], goes));
    if (o.extra) { const on = [...other].filter(([s, n]) => n >= (f.few ?? 2) && o.extra![s] !== undefined).map(([s]) => o.extra![s]!)[0] ?? o.bare!, top = Object.entries(o.extra).reduce((a, x) => (x[1] > a[1] ? x : a), ["", 0]); parts.set *= on; if (on < top[1] * 0.97) add("set", `${word(top[0])}`, on, top[1]); }
    // Main stats, where they can be chosen. A piece that isn't raised yet gives less.
    const share = (p: NonNullable<Mine["pieces"]>[number], of: number | Record<string, number>) => { const v = number(p.main[1]), most = typeof of === "number" ? of : of[f.places[p.slot] ?? ""] ?? Infinity; return Math.min(1, v ? v / most : p.level ? 0.15 + 0.85 * Math.min(1, p.level / full) : 1); };
    const mainOf = (p: NonNullable<Mine["pieces"]>[number]): [string, number] => { const k = key(...p.main), at = f.mains[k]; if (at) return [at[0], share(p, at[1])]; const any = Object.entries(f.mains).find(([x]) => x.startsWith("* ") && k.endsWith(x.slice(2))); if (!any) return ["none", 0]; const which = plain(k).slice(0, -plain(any[0]).length); return [!mine || which === mine ? any[1][0] : which, share(p, any[1][1])]; };
    for (const [i, [slot, list]] of Object.entries(o.mains).entries()) {
      const at = (s: string) => worn.filter((p) => f.places[p.slot] === s), there = at(slot), here = (there.length || !f.second?.[slot] ? there.slice(0, 2) : at(f.second[slot]).slice(1, 2)).map(mainOf), low = Math.min(...Object.values(list)), top = Object.entries(list).reduce((a, x) => (x[1] > a[1] ? x : a), ["", 0]), goes = list[theirs?.main[i] ?? ""], most: [string, number] = goes && top[1] <= Math.max(1, goes) * 1.03 ? [theirs!.main[i]!, goes] : top;
      const one = ([m, x]: [string, number]) => low + ((m === "heal" && t.heal.has(id) ? most[1] : list[m] ?? low) - low) * x, both = here.length === 2 ? list[here.map((x) => x[0]).sort((a, b) => order(a) - order(b)).join("+")] ?? list[here[0]![0] === here[1]![0] ? here[0]![0] : ""] : undefined;
      const now = !here.length ? low : both !== undefined ? low + (both - low) * (here[0]![1] + here[1]![1]) / 2 : here.reduce((a, x) => a * one(x), 1) ** (1 / here.length);
      parts.mains *= beside(now, goes); if (beside(now, goes) < beside(most[1], goes) * 0.97) add("main stat", `${f.words.places[slot] ?? slot} with ${most[0].split("+").map((m) => (m === "own" ? `${title(mine || "their own")} DMG` : f.words.stats[m] ?? `${title(m)} DMG`)).join(" and ")}`, beside(now, goes), beside(most[1], goes));
    }
    if (f.gives) {
      // Every piece has its own fixed stats: what somebody wears next to what the standard build wears.
      const sum = (ids: (string | undefined)[]) => ids.reduce((n, x) => n + (x ? f.gives!(x).reduce((m, [k, v]) => m + v * (o.rolls[k] ?? 0), 0) : 0), 0), ids = worn.map((p) => t.ids.get(plain(p.name))), best = sum(f.wears?.(id, lead) ?? []);
      // A piece nobody has written down counts as an ordinary one: as good as the standard build's if it is of the highest rank, and otherwise a little less.
      const have = sum(ids) + worn.reduce((n, p, i) => n + (ids[i] && f.gives!(ids[i]!).length ? 0 : best / 4 * (p.rarity >= 5 ? 1 : 0.6)), 0); if (worn.length && !ids.some((x) => x && f.gives!(x).length)) unknown.push("gear stats");
      parts.rolls = Math.max(o.curve[0]![1], Math.min(1.15, Math.exp(have - best))); if (!worn.length) parts.rolls = o.curve[0]![1];
      if (parts.rolls < 0.97) add("good rolls", "Gear whose stats suit them", parts.rolls, 1);
    } else if (!Object.keys(f.stats).length) { if (worn.length) unknown.push("gear stats"); }
    else if (o.good) {
      const have = worn.reduce((n, p) => n + p.subs.reduce((m, [k, v, r]) => { const at = f.stats[key(k, v)]; return at ? m + (o.rolls[at[0]] ?? 0) * (number(v) ? number(v) / at[1] : (r || 0) + 1) : m; }, 0), 0) + (worn.length ? pairs * PAIR : 0);
      // A file can tell which pieces somebody wears and not what is on them.
      if (worn.length && !worn.some((p) => p.subs.length)) unknown.push("gear stats");
      else { parts.rolls = along(rising([...o.curve.slice(0, 2), [1, 1], ...o.curve.slice(2)]), have / o.good); good = [Math.round(have), Math.round(o.good)]; if (parts.rolls < 0.97) add("good rolls", `Better extra stats: ${good[0]} good rolls of ${good[1]}`, parts.rolls, 1); }
    }
  }
  const left = Object.values(parts).reduce((a, x) => a * x, 1);
  return { left, built, parts, unknown, strange, ...(weapon ? { weapon } : {}), ...(set ? { set } : {}), ...(good ? { good } : {}), todo: todo.sort((x, y) => y.more - x.more) };
}
const clamp = (x: number) => Math.min(1.2, Math.max(0, x)), title = (x: string) => x.slice(0, 1).toUpperCase() + x.slice(1);
/** Pairs are written with their element first and energy last but one, as the tools do. */
const order = (m: string) => (m === "own" ? 0 : m === "er" ? 1 : 2);
/** The level from which an ability counts as finished. */
const goal = (f: Facts, name: string) => { for (let l = 1; l < 20; l++) if ((f.skill(l, name) ?? 1) >= 1) return l; return 20; };

/** Who somebody is here. */
export function who(t: Table, people: { id: string; name: string }[], c: Mine): string | undefined {
  const n = plain(c.name), a = t.facts.alias?.[n]; if (a) return typeof a === "string" ? a : a(c);
  return (people.find((p) => plain(p.name) === n) ?? people.find((p) => plain(p.id) === n || plain(p.id) === plain(c.id)))?.id;
}
