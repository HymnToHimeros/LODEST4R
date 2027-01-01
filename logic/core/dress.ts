// Who wears what in a team, and whose team it is, the same for every game that is played on our own calculator.
import type { Kit } from "./notation.ts";

/** What every game's build has in common: the set, and what somebody would rather wear when another one in the team already has it, with what that costs in %. */
export interface Worn { set: string; others?: [set: string, less: number][] }

/** Whether a set does something for others than its wearer. */
export const helps = (g?: Kit) => !!g && (g.always.some((a) => a.to !== "self") || [...g.on.values()].some((l) => l.some((d) => d.do === "boost" && d.to !== "self")));

/** Gear that helps the others helps once, so two in a team don't wear the same: whoever loses least takes the next best. `keep` stays as it is. */
export function spread<B extends Worn>(gear: Map<string, Kit>, team: string[], builds: (id: string) => B, keep?: string): (id: string) => B {
  const wear = new Map(team.map((id) => [id, builds(id)])), taken = (set: string) => [...wear.values()].some((w) => w.set === set);
  for (const set of new Set([...wear.values()].map((w) => w.set))) {
    const same = team.filter((id) => wear.get(id)!.set === set); if (same.length < 2 || !helps(gear.get(set))) continue;
    const cost = (id: string) => (id === keep ? 99 : wear.get(id)!.others?.find(([s]) => !taken(s) || !helps(gear.get(s)))?.[1] ?? 98);
    same.sort((x, y) => cost(x) - cost(y));
    for (const id of same.slice(0, -1)) { const w = wear.get(id)!, next = w.others?.find(([s]) => !taken(s) || !helps(gear.get(s))); if (next) wear.set(id, { ...w, set: next[0] }); }
  }
  return (id) => wear.get(id) ?? builds(id);
}

/** Whose team it is. Everybody who can be the main fighter gets a try, and the strongest way to play it counts. But nobody is the main fighter while somebody else deals more than twice as much. */
export function whose<T extends { worth: number; by: number[]; at: number }>(tries: T[], part = 0.5): T {
  const real = tries.filter((x) => x.by[x.at]! >= Math.max(...x.by) * part - 1e-9);
  return (real.length ? real : tries).reduce((a, x) => (x.worth > a.worth ? x : a));
}
