import type { Recipe } from "./types";

/** What a line needs to make one thing, worked back to what comes out of the ground. */
export interface Step { item: string; perMinute: number; machine?: string; machines: number; power: number; from: Step[] }

/** Follows the recipes back from `item`. Something nobody makes, or that needs itself, counts as raw. */
export function lineFor(recipes: Recipe[], item: string, perMinute: number, above: string[] = []): Step {
  const r = recipes.find((x) => x.out[0] === item && x.in.length > 0 && !x.in.some(([n]) => n === item || above.includes(n)));
  if (!r || above.length > 12) return { item, perMinute, machines: 0, power: 0, from: [] };
  const rounds = perMinute / r.out[1];
  const machines = (rounds * r.seconds) / 60;
  return { item, perMinute, machine: r.machine, machines, power: Math.ceil(machines - 1e-9) * r.power, from: r.in.map(([n, k]) => lineFor(recipes, n, rounds * k, [...above, item])) };
}

/** Every step of a line, the last one first. */
export const allSteps = (s: Step): Step[] => [s, ...s.from.flatMap(allSteps)];

/** The same thing made in two branches of one line can come from the same machines. */
export function totals(s: Step) {
  const made = new Map<string, Step>();
  for (const x of allSteps(s)) {
    const old = made.get(x.item);
    made.set(x.item, old ? { ...x, perMinute: old.perMinute + x.perMinute, machines: old.machines + x.machines } : x);
  }
  const all = [...made.values()];
  const each = (x: Step) => Math.ceil(x.machines - 1e-9);
  const placed = new Map<string, number>();
  for (const x of all) if (x.machine) placed.set(x.machine, (placed.get(x.machine) ?? 0) + each(x));
  return {
    placed: [...placed].map(([name, count]) => ({ name, count })),
    machines: all.reduce((n, x) => n + each(x), 0),
    power: all.reduce((n, x) => n + (x.machine ? each(x) * (x.power / Math.max(1, Math.ceil(x.machines - 1e-9))) : 0), 0),
    raw: all.filter((x) => !x.machine).map((x) => [x.item, x.perMinute] as [string, number]),
  };
}
