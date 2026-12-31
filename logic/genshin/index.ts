// Genshin's part of the logic core: known teams, how strong each came out, and what one account can do with them.
import { rank, type Rated } from "../core/rank.ts";

export interface Person { id: string; name: string; element?: string; weapon?: string; rarity?: number; /** Keeps the team alive: 2 fully, 1 partly, 0 not. */ stays?: number; how?: "heals" | "protects"; unreleased?: boolean }
export interface Known { team: string[]; /** Guide pages that list this team. */ from: string[] }
export interface Strength {
  team: string[]; dps: number; lead: string; share: number[];
  /** "played" came out of the calculator, "guess" is the middle of similar teams, because the simulator has no version of somebody in it. */
  by: "played" | "guess";
  gear?: Record<string, [weapon: string, set: string, main: string[]]>; order?: string[];
}
/** What a character does for their teams at other constellations, as a share of the usual state. */
export type Steps = Record<string, Record<string, number>>;
export interface Data { people: Person[]; known: Known[]; strengths: Strength[]; steps: Steps }
/** Constellations by character. Missing means not owned. */
export type Account = Record<string, number>;

export interface Detail { strength: Strength; from: string[]; stays: number; parts: { alive: number; known: number; constellations: number }; good: string[]; weak: string[]; /** The missing one and who stands in, for small accounts. */ swap?: [gone: string, standIn: string] }

/** Rules of thumb, ours: what a team loses when it has little or nothing to stay alive with, or when only one guide lists it. */
export const ALIVE = [0.8, 0.95, 1], KNOWN = [0.94, 0.97, 1];
/** What everybody is worked out at: 4-star characters and the Traveler complete, 5-star ones pulled once. */
export const usual = (p: Person) => (p.rarity === 4 || p.id.startsWith("traveler-") ? 6 : 0);
/** The Traveler can only be one element at a time. */
export const same = (id: string) => (id.startsWith("traveler-") ? "traveler" : id);

const key = (team: string[]) => [...team].sort().join("+");

function step(steps: Steps, p: Person, con: number): number {
  const own = steps[p.id];
  if (!own || con === usual(p)) return 1;
  // Not every constellation was worked out. The nearest lower one counts.
  let at = 1, from = -1;
  for (const [c, x] of Object.entries(own)) if (Number(c) <= con && Number(c) > from) { from = Number(c); at = x; }
  if (from < 0 || (usual(p) === 0 && from === -1)) return 1;
  return at;
}

export function rate(d: Data, account?: Account): Rated<Detail>[] {
  const people = new Map(d.people.map((p) => [p.id, p])), known = new Map(d.known.map((k) => [key(k.team), k]));
  const names = (ids: string[]) => ids.map((id) => people.get(id)?.name ?? id);
  const and = (l: string[]) => (l.length < 2 ? l.join("") : `${l.slice(0, -1).join(", ")} and ${l.at(-1)}`);
  return d.strengths.filter((s) => s.dps > 0 && (!account || s.team.every((id) => account[id] !== undefined))).map((s) => {
    const team = s.team.map((id) => people.get(id)!), from = known.get(key(s.team))?.from ?? [];
    const stays = Math.min(2, team.reduce((a, p) => a + (p.stays ?? 0), 0));
    const parts = {
      alive: ALIVE[stays]!, known: KNOWN[Math.min(from.length, 3) - 1] ?? 0.85,
      constellations: account ? team.reduce((a, p) => a * step(d.steps, p, account[p.id]!), 1) : 1,
    };
    const good: string[] = [], weak: string[] = [];
    const sites = new Set(from.map((f) => new URL(f).hostname.replace("www.", "")));
    good.push(`Known team: ${from.length} guide page${from.length === 1 ? "" : "s"} on ${and([...sites].map((x) => (x.startsWith("keqing") ? "KQM" : "Prydwen")))} list${from.length === 1 ? "s" : ""} it.`);
    const top = s.share.map((x, i) => [x, s.team[i]!] as const).sort((a, b) => b[0] - a[0]);
    if (top[0] && s.by === "played") good.push(top[0][0] > 0.5 || top[1]![0] <= 0.2 ? `Built around ${names([top[0][1]])[0]}, who deals ${Math.round(top[0][0] * 100)}% of the damage.` : `${and(names(top.filter((x) => x[0] > 0.2).map((x) => x[1])))} share the damage.`);
    const heals = team.filter((p) => p.how === "heals").map((p) => p.name), guards = team.filter((p) => p.how === "protects").map((p) => p.name);
    if (heals.length) good.push(`${and(heals)} heal${heals.length > 1 ? "" : "s"}.`);
    if (guards.length) good.push(`${and(guards)} protect${guards.length > 1 ? "" : "s"} with a shield or by taking less damage.`);
    if (stays === 0) weak.push("Nobody heals or shields, so you have to dodge well. That costs it 20%.");
    if (stays === 1) weak.push("Only a little healing or protection. That costs it 5%.");
    if (from.length === 1) weak.push("Only one guide page lists it.");
    if (s.by === "guess") weak.push("The simulator we use has no version of somebody in it. Its strength is a guess from similar teams.");
    if (account) for (const p of team) { const x = step(d.steps, p, account[p.id]!); if (x < 0.95) weak.push(`${p.name} is missing constellations this team counts on.`); if (x > 1.05) good.push(`Your ${p.name} is C${account[p.id]}, worth about ${Math.round((x - 1) * 100)}% more here.`); }
    return { members: s.team, value: s.dps * parts.alive * parts.known * parts.constellations, detail: { strength: s, from, stays, parts, good, weak } };
  });
}

/** The teams one account can play, best first. Without an account, every known team. */
export function teamsFor(d: Data, account?: Account) {
  const own = rate(d, account);
  return rank(account && own.length < FEW ? [...own, ...standIns(d, account)] : own);
}

/** Below this many known teams, an account also gets known teams with one stand-in. SWAP is what we take off for that, a rule of thumb. */
export const FEW = 8, SWAP = 0.75;

function standIns(d: Data, account: Account): Rated<Detail>[] {
  const people = new Map(d.people.map((p) => [p.id, p])), known = new Set(d.known.map((k) => key(k.team)));
  const found = new Map<string, Rated<Detail>>();
  for (const t of rate(d)) {
    const missing = t.members.filter((id) => account[id] === undefined);
    // Nobody can stand in for the one the team is built around.
    if (missing.length !== 1 || missing[0] === t.detail.strength.lead || t.detail.strength.by !== "played") continue;
    const gone = people.get(missing[0]!)!;
    for (const id of Object.keys(account)) {
      const p = people.get(id)!, team = t.members.map((x) => (x === gone.id ? id : x));
      if (p.element !== gone.element || (p.stays ?? 0) < (gone.stays ?? 0) || new Set(team.map(same)).size < 4 || known.has(key(team))) continue;
      const value = t.value * SWAP * team.reduce((a, x) => a * step(d.steps, people.get(x)!, account[x]!), 1);
      if (value <= (found.get(key(team))?.value ?? 0)) continue;
      const { gear, share: _, ...rest } = t.detail.strength, kept = gear && Object.fromEntries(Object.entries(gear).filter(([x]) => x !== gone.id));
      found.set(key(team), { members: team, value, detail: { ...t.detail, strength: { ...rest, team, share: [], gear: kept, order: rest.order?.map((x) => (x === gone.id ? id : x)) }, swap: [gone.id, id],
        good: t.detail.good.filter((x) => x.startsWith("Known") || x.startsWith("Built")), weak: [`Known with ${gone.name}. ${p.name} stands in for them, so take the number as a rough guess.`, ...t.detail.weak] } });
    }
  }
  return [...found.values()].sort((a, b) => b.value - a.value).slice(0, FEW);
}

export interface Build { weapon: string; set: string; main: string[]; /** How many known teams use it. */ teams: number; /** Who it goes with. Empty when it fits nearly every team. */ with: string[]; best: Strength }

/** Every way a character gets built across their known teams, with the partners each build belongs to. */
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
