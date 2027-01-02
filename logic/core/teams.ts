// What the core says about teams, for every game: known teams and its own, how strong each came out, and what one account can do with them.
import { invent, judge, shares, type Judge, type Learned } from "./learned.ts";
import { rank, type Rated } from "./rank.ts";

export interface Person { id: string; name: string; element?: string; weapon?: string; rarity?: number; /** Keeps the team alive: 2 fully, 1 partly, 0 not. */ stays?: number; how?: "heals" | "protects"; unreleased?: boolean; /** The day somebody comes out, as announced: 2027-01-04. From then on they count as out, and as new for as long as no guide has a team with them. */ out?: string; /** The version the abilities of somebody unreleased were read from, because they can still change. */ seen?: string; /** Can't be in a team yet, because they need a kind of ability the calculator doesn't know. Says which, and when the person was told. */ waits?: string; /** The running version their abilities here are from, while the next one is going to change them. */ until?: string }
export interface Known { team: string[]; /** Guide pages that list this team. */ from: string[] }
export interface Strength {
  team: string[]; dps: number; lead: string; share: number[];
  /** "played" came out of a full fight. "thought" is what the core expects from everything it learned. "guess" is the middle of similar teams. */
  by: "played" | "thought" | "guess";
  gear?: Record<string, [weapon: string, set: string, main: string[]]>; order?: string[];
  /** How fast everybody is before the fight, in the order of the team, where that is chosen to suit the partners. */
  speed?: number[];
}
/** What a character does for their teams at other constellations, as a share of the usual state. */
export type Steps = Record<string, Record<string, number>>;
/** Gear that did better than what the playbook gives a character, in their strongest teams: name, how much more damage the team deals, and a weapon's stars. */
export type Better = Record<string, { weapons: [name: string, more: number, stars: number][]; sets: [name: string, more: number][] }>;
/** Why teams with these two may come out far above the best known one: written down by whoever looked into it, with the page that backs it. */
export interface Reason { lead: string; with: string; why: string; from: string; /** The guide says outright that these two don't help each other. */ against?: boolean }
export interface Data { people: Person[]; known: Known[]; strengths: Strength[]; steps: Steps; learned?: Learned; better?: Better; reasons?: Reason[]; rules: Rules }
/** Constellations by character. Missing means not owned. */
export type Account = Record<string, number>;

export interface Detail { strength: Strength; /** Guide pages that list it. Empty for the core's own finds. */ from: string[]; stays: number; parts: { alive: number; constellations: number }; good: string[]; weak: string[] }

/** Rule of thumb, ours: what a team keeps when it has nothing, a little or enough to stay alive with. */
export const ALIVE = [0.8, 0.95, 1];
/** Ideas that weren't fought out are the ones that look best on paper, so they come out a little worse than expected. Measured on 48 made-up accounts. */
export const FRESH = 0.85;
/** Real results grow more slowly than damage, roughly with its power of 0.4. Estimated from real clears in Star Rail and Zenless, a rule of thumb for the other games. */
export const CURVE = 0.4;
/** What everybody is worked out at: 4-star characters and the Traveler complete, 5-star ones pulled once. */
export const usual = (p: Person) => (p.rarity === 4 || p.id.startsWith("traveler-") ? 6 : 0);
/** What is different from game to game. */
export interface Rules {
  /** One letter for what decides how characters go together: the element in Genshin, the path in Star Rail. */ letter: (p: Person) => string | undefined;
  /** How extra copies are written: C2, E2. */ copies: string;
  /** What it means when nobody heals or shields. */ bare: string;
  /** What a team keeps with no, a little or enough healing, where that is different from ALIVE. */ alive?: number[];
  /** How results grow with damage, where that is known better than CURVE. */ curve?: number;
  /** Works a team out on the spot. Without it, ideas are only estimated. */ play?: (team: string[], lead: string) => Strength;
  /** How many ideas are played while somebody waits, where a fight takes longer. */ live?: number;
}

const key = (team: string[]) => [...team].sort().join("+");
/** How close to the best result a team comes that has this share of the best one's damage. */
export const reach = (d: Data, share: number) => Math.min(1, share) ** (d.rules.curve ?? CURVE);

function step(steps: Steps, p: Person, con: number): number {
  const own = steps[p.id];
  if (!own || con === usual(p)) return 1;
  // Not every constellation was worked out. The nearest lower one counts.
  let at = 1, from = -1;
  for (const [c, x] of Object.entries(own)) if (Number(c) <= con && Number(c) > from) { from = Number(c); at = x; }
  if (from < 0 || (usual(p) === 0 && from === -1)) return 1;
  return at;
}

const tops = new WeakMap<Strength[], { all: number; by: Map<string, number> }>();
/** The strongest team of the game, and the strongest around each main fighter, with everybody well built and nobody who isn't out yet. What every percentage is measured by. */
export function peaks(d: Data) {
  let t = tops.get(d.strengths);
  if (!t) {
    const people = new Map(d.people.map((p) => [p.id, p])); t = { all: 0, by: new Map() };
    for (const s of d.strengths) { if (s.team.some((id) => people.get(id)?.unreleased)) continue; const v = s.dps * kept(d, people, s.team); t.all = Math.max(t.all, v); t.by.set(s.lead, Math.max(t.by.get(s.lead) ?? 0, v)); }
    tops.set(d.strengths, t);
  }
  return t;
}

export function rate(d: Data, account?: Account, all = d.strengths): Rated<Detail>[] {
  const people = new Map(d.people.map((p) => [p.id, p])), known = new Map(d.known.map((k) => [key(k.team), k])), listed = d.rules.play ? new Set(all.map((s) => key(s.team))) : { has: () => true };
  const names = (ids: string[]) => ids.map((id) => people.get(id)?.name ?? id);
  const and = (l: string[]) => (l.length < 2 ? l.join("") : `${l.slice(0, -1).join(", ")} and ${l.at(-1)}`);
  return d.strengths.filter((s) => s.dps > 0 && (!account || s.team.every((id) => account[id] !== undefined))).map((s) => {
    const team = s.team.map((id) => people.get(id)!), from = known.get(key(s.team))?.from ?? [];
    const stays = Math.min(2, team.reduce((a, p) => a + (p.stays ?? 0), 0));
    const parts = {
      alive: (d.rules.alive ?? ALIVE)[stays]!,
      constellations: account ? team.reduce((a, p) => a * step(d.steps, p, account[p.id]!), 1) : 1,
    };
    const good: string[] = [], weak: string[] = [];
    const sites = new Set(from.map((f) => new URL(f).hostname.replace("www.", "")));
    if (!from.length) good.push(s.by === "thought" || !listed.has(key(s.team)) ? "Our own idea, put together for these characters." : "Our own find. No guide we read lists it.");
    else good.push(`Known team: ${from.length} guide page${from.length === 1 ? "" : "s"} on ${and([...sites].map((x) => (x.startsWith("keqing") ? "KQM" : "Prydwen")))} list${from.length === 1 ? "s" : ""} it.`);
    const because = from.length ? undefined : reason(d, s); if (because && gain(d, s) > BIG) good.push(because.why);
    const top = s.share.map((x, i) => [x, s.team[i]!] as const).sort((a, b) => b[0] - a[0]);
    if (top[0] && s.by === "played") good.push(top[0][0] > 0.5 || top[1]![0] <= 0.2 ? `Built around ${names([top[0][1]])[0]}, who deals ${Math.round(top[0][0] * 100)}% of the damage.` : `${and(names(top.filter((x) => x[0] > 0.2).map((x) => x[1])))} share the damage.`);
    const heals = team.filter((p) => p.how === "heals").map((p) => p.name), guards = team.filter((p) => p.how === "protects").map((p) => p.name);
    if (heals.length) good.push(`${and(heals)} heal${heals.length > 1 ? "" : "s"}.`);
    if (guards.length) good.push(`${and(guards)} protect${guards.length > 1 ? "" : "s"} with a shield or by taking less damage.`);
    if (stays === 0 && parts.alive < 1) weak.push(`Nobody heals or shields, ${d.rules.bare}. That costs it ${Math.round((1 - parts.alive) * 100)}%.`);
    if (stays === 1 && parts.alive < 1) weak.push(`Only a little healing or protection. That costs it ${Math.round((1 - parts.alive) * 100)}%.`);
    if (s.by === "guess") weak.push("Its strength is a guess from similar teams.");
    if (s.by === "thought") weak.push("Not fought out in full. Its strength is what the core expects from the teams it learned from.");
    const leaked = names(s.team.filter((id) => people.get(id)?.unreleased));
    if (leaked.length) weak.push(`${and(leaked)} ${leaked.length > 1 ? "aren't" : "isn't"} released yet and can still change.`);
    if (account) for (const p of team) { const x = step(d.steps, p, account[p.id]!); if (x < 0.95) weak.push(`${p.name} is missing copies this team counts on.`); if (x > 1.05) good.push(`Your ${p.name} is ${d.rules.copies}${account[p.id]}, worth about ${Math.round((x - 1) * 100)}% more here.`); }
    return { members: s.team, value: s.dps * parts.alive * parts.constellations, detail: { strength: s, from, stays, parts, good, weak } };
  });
}

const judges = new WeakMap<Learned, Judge>();
function judgeOf(d: Data): Judge | undefined {
  if (!d.learned) return undefined;
  let j = judges.get(d.learned);
  if (!j) { const people = new Map(d.people.map((p) => [p.id, p])); j = judge(d.learned, d.people.filter((p) => d.rules.letter(p)).map((p) => p.id), (id) => d.rules.letter(people.get(id)!)!); judges.set(d.learned, j); }
  return j;
}

const builds = new WeakMap<Strength[], Map<string, [string, string, string[]]>>();
/** The build a character has most often, for teams that weren't fought out. */
function usualGear(d: Data) {
  let all = builds.get(d.strengths);
  if (!all) {
    const count = new Map<string, Map<string, number>>();
    for (const s of d.strengths) for (const [id, g] of Object.entries(s.gear ?? {})) { const m = count.get(id) ?? new Map<string, number>(), k = JSON.stringify(g); m.set(k, (m.get(k) ?? 0) + 1); count.set(id, m); }
    all = new Map([...count].map(([id, m]) => [id, JSON.parse([...m].sort((a, b) => b[1] - a[1])[0]![0])]));
    builds.set(d.strengths, all);
  }
  return all;
}

interface Base { teams: Strength[]; partners: Set<string> }
const bases = new WeakMap<Strength[], Map<string, Base>>();
/** What guides give a main fighter: the teams built around them, and everybody who stands in one. This is the base everything else is measured by. */
function base(d: Data, lead: string): Base {
  let all = bases.get(d.strengths);
  if (!all) {
    const listed = new Map(d.known.map((k) => [key(k.team), k.from])); bases.set(d.strengths, all = new Map());
    for (const s of d.strengths) if (s.lead && listed.has(key(s.team))) {
      // A guide's own page says best whose team it is. Our numbers only say who did the most in it.
      const whose = new Set([s.lead, ...s.team.filter((x) => d.learned?.weights[`l:${x}`] !== undefined && listed.get(key(s.team))!.some((f) => f.endsWith(`/characters/${x}`)))]);
      for (const id of whose) { let b = all.get(id); if (!b) all.set(id, b = { teams: [], partners: new Set() }); b.teams.push(s); for (const x of s.team) b.partners.add(x); }
    }
  }
  return all.get(lead) ?? { teams: [], partners: new Set() };
}
/** The bar for a team are teams people can play as well: one with somebody unreleased only counts for teams that have that same person. */
const playable = (people: Map<string, Person>, team: string[]) => (k: Strength) => k.team.every((id) => !people.get(id)?.unreleased || team.includes(id));
/** What a team keeps when nobody, somebody or enough people keep it alive. */
const kept = (d: Data, people: Map<string, Person>, team: string[]) => (d.rules.alive ?? ALIVE)[Math.min(2, team.reduce((a, id) => a + (people.get(id)?.stays ?? 0), 0))]!;
/** From here on a gain over the guides is more likely a mistake of ours than a discovery. Such a team is held back until somebody has explained it. */
export const BIG = 0.15;
/** How far a team of ours comes out above the best known team in which the same fighter does the most, or nearly. */
export function gain(d: Data, s: Strength): number {
  const people = new Map(d.people.map((p) => [p.id, p])), all = base(d, s.lead).teams.filter(playable(people, s.team)), main = all.filter((k) => k.lead === s.lead || (k.share.length > 0 && k.share[k.team.indexOf(s.lead)]! >= Math.max(...k.share) * 0.8)), best = Math.max(0, ...(main.length ? main : all).map((k) => k.dps * kept(d, people, k.team)));
  return best ? s.dps * kept(d, people, s.team) / best - 1 : 0;
}
/** What was found out about a gain that big. */
export const reason = (d: Data, s: Strength) => d.reasons?.find((r) => !r.against && r.lead === s.lead && s.team.includes(r.with));
const usualDamage = new WeakMap<Strength[], Map<string, number>>();
/** What somebody deals in the middle one of their played teams. */
function dealt(d: Data, id: string): number {
  let all = usualDamage.get(d.strengths);
  if (!all) {
    const lists = new Map<string, number[]>();
    for (const s of d.strengths) if (s.share.length) s.team.forEach((x, i) => { const l = lists.get(x) ?? []; l.push(s.dps * s.share[i]!); lists.set(x, l); });
    usualDamage.set(d.strengths, all = new Map([...lists].map(([x, l]) => [x, l.sort((x, y) => x - y)[l.length >> 1]!])));
  }
  return all.get(id) ?? 0;
}

/** Whether guides back a team of our own: every partner stands in some known team of this main fighter, or it is a known team with one person changed. */
export function backed(d: Data, lead: string, team: string[]): "all" | "swap" | false {
  const b = base(d, lead);
  if (!b.teams.length || team.every((x) => b.partners.has(x))) return "all";
  return b.teams.some((k) => k.team.filter((x) => team.includes(x)).length === team.length - 1) ? "swap" : false;
}
/** Whether a team of the core's own may stand beside the guides' teams. The calculator alone doesn't decide that:
 *  - the main fighter does the most in it, and a second main fighter is there because guides pair them;
 *  - every partner is worth more there than an ordinary character;
 *  - it has at least as much healing and shielding as the best of them, because fights here can't show how hard it is to survive without;
 *  - guides back it. With one new person in a known team, that person has to make the main fighter hit at least as hard as before;
 *  - it is at least as strong as the best of the guides' teams for that fighter which this account can play.
 *  - it isn't better by more than `BIG`: that much is a sign of a mistake in the calculator, unless somebody wrote down the reason (`reasons.json`);
 *  - no guide says outright that two of them don't help each other.
 *  An idea that wasn't played can't prove that, so it only stands where the account can play none of those teams. `soon` asks whether an idea is worth playing. */
export function fits(d: Data, s: Strength, account?: Account, soon = false): boolean {
  const j = judgeOf(d), can = (id: string) => d.learned?.weights[`l:${id}`] !== undefined, others = s.team.filter((x) => x !== s.lead);
  if (!j) return true;
  const people = new Map(d.people.map((p) => [p.id, p])), b = base(d, s.lead), by = backed(d, s.lead, s.team);
  // Without a single known team there is nothing to measure against. Only somebody leaked or new may do without, because guides haven't had the time to write about them.
  const who = people.get(s.lead); if (!by || !b.teams.length && !who?.unreleased && !who?.out) return false;
  const deals = (id: string) => (s.share.length ? s.share[s.team.indexOf(id)]! : dealt(d, id)), mine = deals(s.lead);
  for (const x of others) {
    const its = deals(x), known = b.partners.has(x);
    if (its > mine * 1.1 || its > mine * 0.5 && can(x) && !known) return false;
  }
  const value = (t: Strength) => t.dps * kept(d, people, t.team);
  if (d.reasons?.some((r) => r.against && r.lead === s.lead && s.team.includes(r.with))) return false;
  if (!soon && gain(d, s) > BIG && !reason(d, s)) return false;
  const safe = (t: string[]) => Math.min(2, t.reduce((n, id) => n + (people.get(id)?.stays ?? 0), 0));
  const now = playable(people, s.team), bar = b.teams.filter((k) => account ? k.team.every((id) => account[id] !== undefined) : now(k)), top = [...bar].sort((x, y) => value(y) - value(x))[0];
  if (top && safe(s.team) < safe(top.team)) return false;
  if (bar.some((k) => value(k) > value(s) || (!s.share.length && !soon))) return false;
  if (by === "swap" && !soon) {
    const near = b.teams.filter((k) => k.share.length && k.team.filter((x) => s.team.includes(x)).length === s.team.length - 1).sort((x, y) => value(y) - value(x))[0];
    if (!s.share.length || !near || mine * s.dps < near.share[near.team.indexOf(s.lead)]! * near.dps) return false;
  }
  return shares(j, s.lead, others, d.people.filter((p) => !p.unreleased).map((p) => p.id)).every(([, x]) => x > 0);
}

/** How many ideas are played on the spot. */
export const LIVE = 12;
const tried = new WeakMap<Data, Map<string, Strength>>();

/** Teams the core thinks up for exactly these characters: a few for each main fighter, not all nearly the same. With `must`, only teams with that person. */
export function ideas(d: Data, account: Account, must?: string, each = 4, live = LIVE): Rated<Detail>[] {
  const good = think(d, account, must, each, live, true);
  // A very small account may not be able to play a single known team. Then the best it can field is better than an empty page.
  return good.length || must || d.strengths.some((s) => s.team.every((id) => account[id] !== undefined)) ? good : think(d, account, must, each, live, false);
}
function think(d: Data, account: Account, must: string | undefined, each: number, live: number, strict: boolean): Rated<Detail>[] {
  const j = judgeOf(d), have = Object.keys(account), size = (j?.partners ?? 3) + 1, people = new Map(d.people.map((p) => [p.id, p]));
  if (!j || have.length < size) return [];
  const keep = (team: string[]) => kept(d, people, team);
  const listed = new Set(d.strengths.map((s) => key(s.team))), found: Strength[] = [];
  for (const lead of have.filter((id) => d.learned!.weights[`l:${id}`] !== undefined)) {
    const mine: string[][] = [];
    for (const t of invent(j, [lead], have, keep, must ? 14 : 18, must)) {
      if (mine.length >= each) break;
      if (listed.has(key(t.team)) || mine.filter((m) => m.filter((x) => t.team.includes(x)).length === size - 1).length > 1) continue;
      const idea: Strength = { team: t.team, dps: Math.round(t.dps * FRESH / 100) * 100, lead, share: [], by: "thought" };
      if (strict && !fits(d, idea, account, true)) continue;
      mine.push(t.team);
      found.push({ ...idea, gear: Object.fromEntries(t.team.filter((id) => usualGear(d).has(id)).map((id) => [id, usualGear(d).get(id)!])) });
    }
  }
  // Where the calculator is quick enough, the ideas that look best are played right away, and count for what they really reach.
  if (d.rules.play && live) for (const s of [...found].sort((a, b) => b.dps * keep(b.team) - a.dps * keep(a.team)).slice(0, live)) {
    let done = tried.get(d); if (!done) tried.set(d, done = new Map());
    // Listed teams were searched thoroughly, which takes too long while somebody waits. So an idea gets what that adds on average.
    const k = key(s.team), r = done.get(k) ?? d.rules.play(s.team, s.lead); done.set(k, r); Object.assign(s, r, { dps: Math.round(r.dps * (d.learned!.more ?? 1)) });
  }
  // Once played, an idea has to hold up too.
  return rate({ ...d, strengths: found.filter((s) => !strict || fits(d, s, account)) }, account, d.strengths);
}

/** The teams one account can play, best first: known ones, the core's own finds, and ideas made for this account. Without an account, everything that was worked out. */
export function teamsFor(d: Data, account?: Account, live = LIVE) {
  if (!account) return rank(rate(d));
  const all = rank([...rate(d, account), ...ideas(d, account, undefined, 4, live)]);
  return all[0] ? rank([...all, ...second(d, account, all[0].members, live)]) : all;
}

/** Ideas for whoever is left once the best team is taken, so that there can be a second one. */
const second = (d: Data, account: Account, taken: string[], live = LIVE) => ideas(d, Object.fromEntries(Object.entries(account).filter(([id]) => !taken.includes(id))), undefined, 3, live);

/** Everything needed to say what characters someone doesn't own would add. */
export function chances(d: Data, account: Account, missing: string[]): Rated<Detail>[] {
  const people = new Map(d.people.map((p) => [p.id, p])), everyone = { ...Object.fromEntries(missing.map((id) => [id, usual(people.get(id)!)])), ...account };
  const mine = ideas(d, account, undefined, 4, 0), top = [...rate(d, account), ...mine].sort((a, b) => b.value - a.value)[0];
  return [...rate(d, everyone), ...mine, ...(top ? second(d, account, top.members, 0) : []), ...missing.flatMap((id) => ideas(d, { ...account, [id]: everyone[id]! }, id, 1, 0))];
}

/** Why this team works, in words: what each partner is worth in it, and how it compares with the nearest known team. */
export function why(d: Data, s: Strength): string[] {
  const j = judgeOf(d), people = new Map(d.people.map((p) => [p.id, p])), name = (id: string) => people.get(id)?.name ?? id, out: string[] = [];
  if (j && s.lead) {
    const worth = shares(j, s.lead, s.team.filter((x) => x !== s.lead), d.people.filter((p) => !p.unreleased).map((p) => p.id));
    if (worth.length) out.push(`With an ordinary character in their place the team would lose about ${worth.map(([id, x]) => `${Math.max(0, Math.round(x * 100))}% without ${name(id)}`).join(", ")}.`);
  }
  const known = new Set(d.known.map((k) => key(k.team)));
  if (!known.has(key(s.team))) {
    const near = d.strengths.filter((x) => x.by === "played" && x.lead === s.lead && known.has(key(x.team)) && x.team.filter((y) => s.team.includes(y)).length === s.team.length - 1).sort((a, b) => b.dps - a.dps)[0];
    if (near) {
      const gone = near.team.find((x) => !s.team.includes(x))!, came = s.team.find((x) => !near.team.includes(x))!, more = Math.round((s.dps / near.dps - 1) * 100);
      out.push(`The nearest known team has ${name(gone)} instead of ${name(came)}. ${more > 0 ? `This one deals about ${more}% more damage.` : more < 0 ? `This one deals about ${-more}% less damage.` : "Both deal about the same damage."}`);
    }
  }
  return out;
}

export interface Build { weapon: string; set: string; main: string[]; /** How many teams use it. */ teams: number; /** Who it goes with. Empty when it fits nearly every team. */ with: string[]; best: Strength }

/** Every way a character gets built across their teams, with the partners each build belongs to. */
export function buildsFor(d: Data, id: string): Build[] {
  const mine = d.strengths.filter((s) => s.gear?.[id]), all = new Map<string, Strength[]>();
  for (const s of mine) { const k = JSON.stringify(s.gear![id]); all.set(k, [...(all.get(k) ?? []), s]); }
  const share = (list: Strength[], other: string) => list.filter((s) => s.team.includes(other)).length / list.length;
  return [...all].map(([k, teams]) => {
    const [weapon, set, main] = JSON.parse(k) as [string, string, string[]], rest = mine.filter((s) => !teams.includes(s));
    const others = [...new Set(teams.flatMap((s) => s.team))].filter((x) => x !== id);
    // A partner belongs to a build when they're in at least half of its teams and clearly rarer in the other builds.
    const tied = rest.length ? others.filter((x) => share(teams, x) >= 0.5 && share(teams, x) > 2 * share(rest, x)) : [];
    return { weapon, set, main, teams: teams.length, with: tied, best: teams.reduce((a, b) => (b.dps > a.dps ? b : a)) };
  }).sort((a, b) => b.teams - a.teams);
}
