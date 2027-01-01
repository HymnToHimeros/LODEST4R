// Ranks teams for one account and explains the order. Knows nothing about any game:
// a game hands over teams with a value, this decides what the values mean.

export interface Rated<T = unknown> {
  /** Who is in it. */
  members: string[];
  /** Any number where more is better, worked out under the same conditions for every team. */
  value: number;
  detail: T;
}
export interface Ranked<T = unknown> extends Rated<T> {
  /** 0 to 1. One is the best team in the list. */
  score: number;
  /** Teams in the same group are too close to call. */
  group: number;
}

/** Below this difference two teams count as equal, because the theory isn't finer than that. */
export const EQUAL = 0.08;

const byValue = (a: Rated, b: Rated) => b.value - a.value;

export function rank<T>(teams: Rated<T>[]): Ranked<T>[] {
  const best = new Map<string, Rated<T>>();
  for (const t of teams) {
    const key = [...t.members].sort().join("+");
    if (t.value > (best.get(key)?.value ?? -Infinity)) best.set(key, t);
  }
  const list = [...best.values()].sort(byValue), top = list[0]?.value || 1;
  let group = 0, head = top;
  return list.map((t) => {
    if (t.value < head * (1 - EQUAL)) { group++; head = t.value; }
    return { ...t, score: t.value / top, group };
  });
}

/** The strongest pair of teams that share nobody. `teams` must be sorted, best first. `same` says who can't be in both. */
export function bestPair<T>(teams: Rated<T>[], same: (id: string) => string = (id) => id): [Rated<T>, Rated<T>] | undefined {
  let found: [Rated<T>, Rated<T>] | undefined, most = 0;
  for (let i = 0; i < teams.length; i++) {
    const a = teams[i]!, used = new Set(a.members.map(same));
    if (a.value * 2 <= most) break;
    for (let j = i + 1; j < teams.length; j++) {
      const b = teams[j]!;
      if (a.value + b.value <= most) break;
      if (b.members.some((m) => used.has(same(m)))) continue;
      most = a.value + b.value; found = [a, b];
      break;
    }
  }
  return found;
}

/** `one` is the gain for the best team, `two` for the best two together. Infinity means there was no full team before. */
export interface Worth { id: string; one: number; two: number; /** New teams they open up that come near the best one. */ opens: number; with: string[]; /** The values of the best two teams before and after. Zero where there is none. */ from: [number, number]; to: [number, number] }

/** What each character someone doesn't own would add, as a share of what they can already do. */
export function worth<T>(teams: Rated<T>[], owned: Iterable<string>, wanted: string[], same?: (id: string) => string): Worth[] {
  const sorted = [...teams].sort(byValue), have = new Set(owned);
  const now = sorted.filter((t) => t.members.every((m) => have.has(m)));
  // Someone who can't fill two teams yet is judged by the one they have.
  const both = (list: Rated<T>[]): [number, number] => { const p = bestPair(list, same); return p ? [p[0].value, p[1].value] : [list[0]?.value ?? 0, 0]; };
  const gain = (then: number, before: number) => (before ? then / before - 1 : then ? Infinity : 0), sum = (p: [number, number]) => p[0] + p[1];
  const one = now[0]?.value ?? 0, two = both(now);
  return wanted.filter((id) => !have.has(id)).map((id) => {
    const fresh = sorted.filter((t) => t.members.includes(id) && t.members.every((m) => m === id || have.has(m)));
    const then = [...now, ...fresh].sort(byValue), top = then[0]?.value ?? 0, after = both(then);
    return { id, one: gain(top, one), two: gain(sum(after), sum(two)), opens: fresh.filter((t) => t.value >= top * 0.75).length, with: fresh[0]?.members.filter((m) => m !== id) ?? [], from: two, to: after };
  }).sort((a, b) => (a.two === b.two ? b.opens - a.opens : b.two - a.two));
}
