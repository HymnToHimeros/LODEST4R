// What the team builder says to somebody with their own characters, in all six games, with made-up accounts.
import { describe, expect, it } from "vitest";
import { advise, type Ask, type Told } from "../logic/core/advise.ts";
import { fit, plain, type Mine } from "../logic/core/own.ts";
import { account, open, pick, reseed, type Ready } from "../logic/tools/accounts.ts";

const GAMES = ["genshin", "star-rail", "zenless", "wuthering-waves", "endfield", "silver-palace"] as const;
const all = (g: Ready, ask: Ask): Told[] => [...advise(g.data, g.table, ask)];
const named = (t: Told) => [...t.teams.flatMap((x) => [...x.seats.map((s) => s.id), ...x.lifts.map((l) => l.who)]), ...t.fighters.flatMap((f) => [f.id, ...(f.best?.with ?? []), ...f.builds.flatMap((b) => b.with)]), ...t.wished.flatMap((w) => [w.id, ...w.with]), ...t.others];

describe.each(GAMES)("an account in %s", (game) => {
  it("never names somebody unreleased while leaks are off", async () => {
    const g = await open(game), people = g.data.people.filter((p) => !p.unreleased), leaked = new Set(g.data.people.filter((p) => p.unreleased).map((p) => p.id));
    const ask = { ...account(game, g, 4, 1), people: people.map((p) => ({ id: p.id, name: p.name, rarity: p.rarity ?? 5, level: 90, rank: 0 })) } as Ask;
    for (const t of all(g, { ...ask, leaks: false })) { expect(t.fighters.length).toBeGreaterThan(10); expect(named(t).filter((id) => leaked.has(id))).toEqual([]); }
  }, 60000);
  it("gets teams it can play, with numbers that fit together and names that exist", async () => {
    const g = await open(game); reseed(5); const acc = account(game, g, 18, 0.7), have = new Set(acc.people.map((p) => p.id)), gone = acc.people[3]!.id, steps = all(g, { ...acc, out: [gone] });
    expect(steps.length).toBe(3); expect(steps.map((s) => !!s.more)).toEqual([true, true, false]);
    const mains = new Set([...have].flatMap((id) => g.table.facts.along?.(id) ?? []));
    for (const t of steps) {
      expect(JSON.stringify(t)).not.toMatch(/undefined|NaN|\[object|Infinity/); expect(t.strangers).toEqual([]); expect(t.teams.length).toBeGreaterThan(0);
      for (const id of named(t)) expect(t.mates[id]?.name, id).toBeTruthy();
      const ids = new Map(t.teams.map((x) => [x.id, x.seats.map((s) => s.id)])); expect(ids.size).toBe(t.teams.length); expect(new Set(t.byOnce)).toEqual(new Set(ids.keys()));
      for (const x of t.teams) {
        expect(x.now, x.id).toBeGreaterThan(0); expect(x.once, x.id).toBeLessThanOrEqual(101); expect(x.nowOfLead).toBeGreaterThanOrEqual(x.now); expect(x.onceOfLead).toBeGreaterThanOrEqual(x.once);
        for (const s of x.seats) { expect(have.has(s.id) || mains.has(s.id), s.id).toBe(true); expect(s.id).not.toBe(gone); }
        // What would help must help, and never lift a team above what somebody well built can do.
        for (const l of x.lifts) { expect(l.to).toBeGreaterThanOrEqual(x.now); expect(l.text).toMatch(/\S/); }
      }
      for (const pair of [t.pair, t.pairOnce]) if (pair) { const [a, b] = pair.map((id) => ids.get(id)!) as [string[], string[]]; expect(a && b).toBeTruthy(); expect(a.filter((id) => b.includes(id))).toEqual([]); }
      for (const id of t.others) expect(have.has(id)).toBe(false); for (const w of t.wished) { expect(have.has(w.id)).toBe(false); expect(w.to[0] + (w.to[1] ?? 0)).toBeGreaterThanOrEqual((w.from?.[0] ?? 0) + (w.from?.[1] ?? 0) - 1); }
    }
    // Somebody who would help is named, unless hardly anybody is missing.
    if (g.data.people.length > 30) expect(steps.at(-1)!.wished.length).toBeGreaterThan(0);
  }, 60000);

  it("never names a character that isn't out while leaks are off, and marks them while they are on", async () => {
    const g = await open(game), early = g.data.people.filter((p) => p.unreleased).map((p) => p.id); if (!early.length) return;
    reseed(9); const acc = account(game, g, 8, 0.8), off = all(g, { ...acc, today: "2027-01-01" }), on = all(g, { ...acc, leaks: true, today: "2027-01-01" }).at(-1)!;
    const late = all(g, { ...acc, today: "2099-01-01" }).at(-1)!; for (const p of g.data.people) if (p.out) expect(late.mates[p.id]?.leaked, p.id).toBeUndefined();
    for (const t of off) { expect(named(t).filter((id) => early.includes(id))).toEqual([]); expect(Object.keys(t.mates).filter((id) => early.includes(id))).toEqual([]); }
    expect(Object.entries(on.mates).filter(([, m]) => m.leaked).map(([id]) => id).sort()).toEqual([...early].sort()); for (const w of on.wished.filter((x) => early.includes(x.id))) expect(w.note).toMatch(/Not out yet|Comes out on \d+ \w+, and can still change/);
  }, 60000);

  it("counts what it doesn't know as well built, and says so", async () => {
    const g = await open(game), p = g.data.people.find((x) => !x.unreleased && (g.table.own[x.id] ?? g.table.own[`${x.id}/lead`]))!, bare: Mine = { id: p.id, name: p.name, rarity: p.rarity ?? 5, level: g.table.facts.top[0], rank: 0, typed: true }, f = fit(g.table, p.id, bare, true, false);
    expect(f.left).toBeCloseTo(1, 5); expect(f.unknown).toEqual(expect.arrayContaining(["weapon", "gear", "abilities"])); expect(f.todo).toEqual([]);
    const told = all(g, { people: [bare], ticked: Object.fromEntries(g.data.people.filter((x) => !x.unreleased).slice(0, 12).map((x) => [x.id, 0])) }).at(-1)!, seat = told.fighters.find((x) => x.id === p.id)!;
    expect(seat.state).toMatch(/weapon and gear not known/); expect(seat.unknown).toMatch(/doesn't know their/); expect(told.fighters.filter((x) => x.ticked).every((x) => /Ticked here/.test(x.state!))).toBe(true);
  }, 60000);

  it("never makes anybody worse for better gear", async () => {
    const g = await open(game), f = g.table.facts; reseed(3);
    for (const c of account(game, g, 30, 0.5).people) for (const lead of [true, false]) {
      const left = (x: Partial<Mine>) => fit(g.table, c.id, { ...c, ...x }, lead, true).left, now = left({}); if (!(g.table.own[c.id] ?? g.table.own[`${c.id}/${lead ? "lead" : "help"}`])) continue;
      expect(now).toBeGreaterThan(0); expect(now).toBeLessThan(1.5);
      expect(left({ level: f.top[0] }), c.id).toBeGreaterThanOrEqual(now - 1e-9);
      if (c.gear) for (const gear of [{ ...c.gear, level: f.top[1] }, { ...c.gear, rank: 5 }]) expect(left({ gear }), c.id).toBeGreaterThanOrEqual(now - 1e-9);
      if (c.skills) expect(left({ skills: c.skills.map((s) => ({ ...s, level: s.level + 1 })) }), c.id).toBeGreaterThanOrEqual(now - 1e-9);
      if (c.pieces?.[0]?.subs.length) expect(left({ pieces: c.pieces.map((p) => ({ ...p, subs: p.subs.map(([n, v, r]): [string, string, number] => [n, v.replace(/^[\d.]+/, (x) => `${Number(x) * 1.3}`), r]) })) }), c.id).toBeGreaterThanOrEqual(now - 1e-9);
    }
  });

  it("has sensible numbers for everybody, and a name for every weapon and set in them", async () => {
    const g = await open(game), t = g.table, missing = g.data.people.filter((p) => !t.own[p.id] && !t.own[`${p.id}/lead`] && !t.own[`${p.id}/help`]).map((p) => p.id); expect(missing).toEqual([]);
    for (const [id, o] of Object.entries(t.own)) {
      const weapons = Object.values(o.weapons), best = Math.max(...weapons.map((w) => w[0])); expect(weapons.length, id).toBeGreaterThan(3); expect(best, id).toBeGreaterThan(0.9); expect(best, id).toBeLessThan(1.35);
      for (const [one, full] of weapons) { expect(one, id).toBeGreaterThan(0); expect(full, id).toBeGreaterThanOrEqual(one - 0.011); }
      expect(Math.max(...Object.values(o.sets)), id).toBeGreaterThan(0.93); for (const x of [...Object.keys(o.weapons), ...Object.keys(o.sets), ...Object.keys(o.extra ?? {})]) { expect(t.names[x], x).toBeTruthy(); expect(t.ids.get(plain(t.names[x]!)), x).toBe(x); }
      for (const [, left] of [...o.level, ...o.arm]) { expect(left, id).toBeGreaterThan(0); expect(left, id).toBeLessThan(1.1); } for (const s of [o.skills].flat()) { expect(s, id).toBeGreaterThanOrEqual(0); expect(s, id).toBeLessThan(1.6); }
    }
  });
});

describe("the same weapon under another way of writing", () => {
  it("is found with other dashes, accents and capitals", async () => {
    const g = await open("genshin"), t = g.table, id = pick(Object.keys(t.names)); expect(t.ids.get(plain(`  ${t.names[id]!.toUpperCase()} `))).toBe(id);
  });
});
