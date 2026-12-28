// Ranks teams and explains the order. Knows nothing about any game:
// a game hands over teams with a strength number, this decides what the numbers mean.

export interface Rated<T = unknown> {
  /** Who is in it. */
  members: string[];
  /** Any number where more is better, worked out under the same conditions for every team. */
  strength: number;
  detail: T;
}

export interface Ranked<T = unknown> extends Rated<T> {
  /** 0 to 1. One is the best team in the list. */
  score: number;
  /** Teams this close to each other are called equal. */
  tier: number;
}

/** Below this difference two teams count as equal, because the theory isn't finer than that. */
export const EQUAL = 0.05;

export function rank<T>(teams: Rated<T>[]): Ranked<T>[] {
  const best = new Map<string, Rated<T>>();
  for (const t of teams) {
    const key = [...t.members].sort().join("+");
    if (t.strength > (best.get(key)?.strength ?? -Infinity)) best.set(key, t);
  }
  const list = [...best.values()].sort((a, b) => b.strength - a.strength);
  const top = list[0]?.strength || 1;
  let tier = 0, head = top;
  return list.map((t) => {
    if (t.strength < head * (1 - EQUAL)) { tier++; head = t.strength; }
    return { ...t, score: t.strength / top, tier };
  });
}

/** The strongest pair of teams that share nobody. `teams` must be sorted, best first. */
export function bestPair<T>(teams: Rated<T>[]): [Rated<T>, Rated<T>] | undefined {
  let found: [Rated<T>, Rated<T>] | undefined, most = 0;
  for (let i = 0; i < teams.length; i++) {
    const a = teams[i]!;
    if (a.strength * 2 <= most) break;
    for (let j = i + 1; j < teams.length; j++) {
      const b = teams[j]!;
      if (a.strength + b.strength <= most) break;
      if (b.members.some((m) => a.members.includes(m))) continue;
      most = a.strength + b.strength;
      found = [a, b];
      break;
    }
  }
  return found;
}

/** `one` is the gain for the best team, `two` for the best two together. Infinity means there was no full team before. */
export interface Worth { id: string; one: number; two: number; with: string[] }

/** What each character someone doesn't own would add, as a share of what they can already do. */
export function worth<T>(teams: Rated<T>[], owned: string[], wanted: string[]): Worth[] {
  const sorted = [...teams].sort((a, b) => b.strength - a.strength);
  const can = (have: string[]) => sorted.filter((t) => t.members.every((m) => have.includes(m)));
  // Someone who can't fill two teams yet is judged by the one they have.
  const both = (list: Rated<T>[]) => { const p = bestPair(list); return p ? p[0].strength + p[1].strength : list[0]?.strength ?? 0; };
  const gain = (then: number, now: number) => (now ? then / now - 1 : then ? Infinity : 0);
  const now = can(owned), one = now[0]?.strength ?? 0, two = both(now);
  return wanted.filter((id) => !owned.includes(id)).map((id) => {
    const then = can([...owned, id]);
    const lead = then.find((t) => t.members.includes(id));
    return {
      id,
      one: gain(then[0]?.strength ?? 0, one),
      two: gain(both(then), two),
      with: lead?.members.filter((m) => m !== id) ?? [],
    };
  }).sort((a, b) => (a.two === b.two ? 0 : b.two - a.two));
}
