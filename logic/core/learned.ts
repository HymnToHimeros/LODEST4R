// What the core learned from tens of thousands of teams it tried out by itself: who makes whom stronger.
// With it, it can judge a team nobody has ever listed.
export interface Learned {
  /** How many teams it learned from. */ teams?: number;
  base: number; weights: Record<string, number>;
  /** Partners besides the main fighter, in games where that isn't 3. */ partners?: number;
  /** What full fights came to, as a share of what was expected, for each main fighter. */ lift?: Record<string, number>;
  /** What the thorough search that listed teams get adds on average to a team that is played in a hurry. */ more?: number;
}

/** Everything about a team that can make it stronger or weaker, as names the learning gives a weight to. */
export function traits(lead: string, others: string[], element: (id: string) => string): string[] {
  const o = [...others].sort(), e = o.map(element).sort(), mine = element(lead), out = [`l:${lead}`, `e:${lead}:${e.join("")}`, `m:${mine}:${e.join("")}`];
  for (const k of new Set(e)) out.push(`h:${lead}:${k}${e.filter((x) => x === k).length}`);
  for (const x of o) out.push(`p:${x}`, `q:${mine}:${x}`, `w:${lead}:${x}`);
  for (let i = 0; i < o.length; i++) for (let j = i + 1; j < o.length; j++) out.push(`d:${o[i]}:${o[j]}`, `f:${mine}:${o[i]}:${o[j]}`);
  return out;
}

/** Versions of one character that can't be in a team together: the game's main character, and March 7th on her two older paths. */
export const same = (id: string) => /^(traveler|trailblazer)-/.exec(id)?.[1] ?? (id === "march-7th-swordmaster" ? "march-7th" : id);

/** Damage per second the team should reach, by what was learned. */
export function expect(l: Learned, lead: string, others: string[], element: (id: string) => string): number {
  let x = l.base;
  for (const t of traits(lead, others, element)) x += l.weights[t] ?? 0;
  return Math.exp(x / 1000);
}

export interface Idea { lead: string; team: string[]; dps: number; value: number }

/** The learned weights laid out so that a million teams can be judged in a moment. */
export function judge(l: Learned, ids: string[], element: (id: string) => string) {
  // The last seat is empty: in a team of three nobody sits there, and it counts for nothing.
  const none = ids.length, n = none + 1, partners = l.partners ?? 3, seat = new Map(ids.map((id, i) => [id, i])), letters = [...new Set(ids.map(element))], mine = [...ids.map((id) => letters.indexOf(element(id))), 15];
  const w = (t: string) => l.weights[t] ?? 0;
  const plain = new Float64Array(n * n), pair = new Float64Array(n * n);
  for (const [t, x] of Object.entries(l.weights)) if (t.startsWith("d:")) { const [, a, b] = t.split(":"), i = seat.get(a!), j = seat.get(b!); if (i !== undefined && j !== undefined) pair[i * n + j] = pair[j * n + i] = x; }
  const byElement = letters.map(() => new Float64Array(n * n));
  for (const [t, x] of Object.entries(l.weights)) if (t.startsWith("f:")) { const [, e, a, b] = t.split(":"), i = seat.get(a!), j = seat.get(b!); if (i !== undefined && j !== undefined) { const m = byElement[letters.indexOf(e!)]; if (m) m[i * n + j] = m[j * n + i] = x; } }
  for (let a = 0; a < none; a++) for (let b = 0; b < none; b++) plain[a * n + b] = w(`p:${ids[b]}`) + w(`q:${letters[mine[a]!]}:${ids[b]}`) + w(`w:${ids[a]}:${ids[b]}`);
  const mixes = new Map<number, number>();
  const mix = (lead: number, a: number, b: number, c: number) => {
    const k = lead * 4096 + mine[a]! * 256 + mine[b]! * 16 + mine[c]!, old = mixes.get(k);
    if (old !== undefined) return old;
    const e = [a, b, c].filter((x) => x !== none).map((x) => letters[mine[x]!]!).sort(), id = ids[lead]!;
    let x = l.base + w(`l:${id}`) + w(`e:${id}:${e.join("")}`) + w(`m:${letters[mine[lead]!]}:${e.join("")}`);
    for (const y of new Set(e)) x += w(`h:${id}:${y}${e.filter((z) => z === y).length}`);
    mixes.set(k, x);
    return x;
  };
  /** Log of the damage, times 1000. */
  const score = (lead: number, a: number, b: number, c: number) => { const f = byElement[mine[lead]!]!; return mix(lead, a, b, c) + plain[lead * n + a]! + plain[lead * n + b]! + plain[lead * n + c]! + pair[a * n + b]! + pair[a * n + c]! + pair[b * n + c]! + f[a * n + b]! + f[a * n + c]! + f[b * n + c]!; };
  return { ids, seat, none, partners, score, liking: (lead: number, x: number) => plain[lead * n + x]!, dps: (lead: number, a: number, b: number, c: number) => Math.exp(score(lead, a, b, c) / 1000) * (l.lift?.[ids[lead]!] ?? 1) };
}
export type Judge = ReturnType<typeof judge>;

/** Puts together the strongest teams it can think of from these characters. `keep` is what stays when a team lacks healing or shields.
 *  With `must`, only teams with that person come back. */
export function invent(j: Judge, leads: string[], from: string[], keep: (team: string[]) => number, wide = 28, must?: string): Idea[] {
  const out: Idea[] = [], alone = keep([]);
  const safe = new Set(from.filter((x) => keep([x]) > alone));
  for (const lead of leads) {
    const me = j.seat.get(lead);
    if (me === undefined) continue;
    const pool = from.filter((x) => j.seat.has(x) && same(x) !== same(lead)).sort((a, b) => j.liking(me, j.seat.get(b)!) - j.liking(me, j.seat.get(a)!));
    // The best partners, and always some who keep the team alive.
    const near = [...new Set([...pool.slice(0, wide), ...pool.filter((x) => safe.has(x)).slice(0, wide / 3)])], at = near.map((x) => j.seat.get(x)!);
    const add = (a: number, b: number, c?: number) => {
      const o = [near[a]!, near[b]!, ...(c === undefined ? [] : [near[c]!])];
      if (new Set(o.map(same)).size < o.length) return;
      const team = [lead, ...o], dps = j.dps(me, at[a]!, at[b]!, c === undefined ? j.none : at[c]!);
      out.push({ lead, team, dps, value: dps * keep(team) });
    };
    if (must && must !== lead) {
      let m = near.indexOf(must);
      if (m < 0) { if (!j.seat.has(must) || same(must) === same(lead)) continue; m = near.length; near.push(must); at.push(j.seat.get(must)!); }
      for (let a = 0; a < near.length; a++) if (a !== m) { if (j.partners === 2) add(m, a); else for (let b = a + 1; b < near.length; b++) if (b !== m) add(m, a, b); }
    } else if (j.partners === 2) for (let a = 0; a < near.length; a++) for (let b = a + 1; b < near.length; b++) add(a, b);
    else for (let a = 0; a < near.length; a++) for (let b = a + 1; b < near.length; b++) for (let c = b + 1; c < near.length; c++) add(a, b, c);
  }
  return out.sort((a, b) => b.value - a.value);
}

/** What each partner is worth in a team: the share it would lose with an ordinary character in their place. */
export function shares(j: Judge, lead: string, others: string[], from: string[]): [string, number][] {
  const me = j.seat.get(lead), o = others.map((x) => j.seat.get(x));
  if (me === undefined || o.some((x) => x === undefined)) return [];
  const full = j.score(me, o[0]!, o[1]!, o[2] ?? j.none), all = from.map((x) => j.seat.get(x)).filter((x): x is number => x !== undefined && x !== me && !o.includes(x));
  return others.map((id, i): [string, number] => {
    const rest = all.map((x) => { const t = o.map((y, k) => (k === i ? x : y!)); return j.score(me, t[0]!, t[1]!, t[2] ?? j.none); }).sort((a, b) => a - b);
    return [id, 1 - Math.exp((rest[rest.length >> 1]! - full) / 1000)];
  }).sort((a, b) => b[1] - a[1]);
}
