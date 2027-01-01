// Who wears what in a team, and whose team it is, the same for every game that is played on our own calculator.
import type { Kit } from "./notation.ts";

/** What every game's build has in common: the set, and the sets worth trying instead: when another one in the team already has it, or where it suits the others better. With what that costs in %, and with the pieces where every piece is its own thing. */
export interface Worn { set: string; others?: [set: string, less: number, wear?: string][] }

/** Whether a set does something for others than its wearer. Where people take turns (`turns`), what goes to whoever comes next goes to somebody else each time. */
export const helps = (g?: Kit, turns = false) => { const own = (to: string) => to === "self" || turns && (to === "next" || to === "partner"); return !!g && (g.always.some((a) => !own(a.to)) || [...g.on.values()].some((l) => l.some((d) => d.do === "boost" && !own(d.to)))); };

/** Gear that helps the others helps once, so two in a team don't wear the same: whoever loses least takes the next best. `keep` stays as it is. */
export function spread<B extends Worn>(gear: Map<string, Kit>, team: string[], builds: (id: string) => B, keep?: string, turns = false): (id: string) => B {
  const wear = new Map(team.map((id) => [id, builds(id)])), taken = (set: string) => [...wear.values()].some((w) => w.set === set), shares = (set: string) => helps(gear.get(set), turns);
  for (const set of new Set([...wear.values()].map((w) => w.set))) {
    const same = team.filter((id) => wear.get(id)!.set === set); if (same.length < 2 || !shares(set)) continue;
    const cost = (id: string) => (id === keep ? 99 : wear.get(id)!.others?.find(([s]) => !taken(s) || !shares(s))?.[1] ?? 98);
    same.sort((x, y) => cost(x) - cost(y));
    for (const id of same.slice(0, -1)) { const w = wear.get(id)!, next = w.others?.find(([s]) => !taken(s) || !shares(s)); if (next) wear.set(id, { ...w, set: next[0], ...(next[2] ? { wear: next[2] } : {}) }); }
  }
  return (id) => wear.get(id) ?? builds(id);
}

/** Dressed for this team: everybody in turn tries on the other sets of their build and keeps one that makes the team at least half a percent stronger. `worth` is how strong the team is in something, `now` how strong it is as it comes. */
export function suit<B extends Worn>(gear: Map<string, Kit>, team: string[], builds: (id: string) => B, now: number, worth: (wear: (id: string) => B) => number, turns = false): (id: string) => B {
  const wear = new Map(team.map((id) => [id, builds(id)])), get = (id: string) => wear.get(id) ?? builds(id);
  for (const id of team) for (const [set, , pieces] of builds(id).others ?? []) {
    const had = wear.get(id)!; if (had.set === set || helps(gear.get(set), turns) && team.some((x) => x !== id && wear.get(x)!.set === set)) continue;
    wear.set(id, { ...had, set, ...(pieces ? { wear: pieces } : {}) }); const got = worth(get); if (got > now * 1.005) now = got; else wear.set(id, had);
  }
  return get;
}

/** Whose team it is. Everybody who can be the main fighter gets a try, and the strongest way to play it counts. But nobody is the main fighter while somebody else deals more than twice as much, and when it makes next to no difference for the team it is whoever deals the most. */
export function whose<T extends { worth: number; by: number[]; at: number }>(tries: T[], part = 0.5): T {
  const some = (k: number) => tries.filter((x) => x.by[x.at]! >= Math.max(...x.by) * k - 1e-9), best = (l: T[]) => l.reduce((a, x) => (x.worth > a.worth ? x : a));
  const real = some(part), top = best(real.length ? real : tries), most = some(1).filter((x) => x.worth >= top.worth * 0.97); return most.length ? best(most) : top;
}
