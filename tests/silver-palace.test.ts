import { describe, expect, it } from "vitest";
import { files, load } from "../logic/silver-palace/data";
import { fits, ideas, played, teamsFor, usual } from "../logic/silver-palace/index";
import { climb } from "../logic/core/ways";
import { plain, play, strongest } from "../logic/silver-palace/team";

const d = load(), book = d.book, e = files(), wear = (q: string) => plain(book, q);

describe("Silver Palace", () => {
  it("knows everybody's numbers, and can play everybody the same way twice", () => {
    expect(book.kits.size).toBeGreaterThanOrEqual(20);
    for (const id of book.kits.keys()) {
      expect(book.base[id], id).toBeDefined();
      const team = [id, ...["ashley", "cynthia-ii", "tinsley", "gratia"].filter((x) => x !== id).slice(0, 3)], r = strongest(book, team, wear);
      expect(r.worth, id).toBeGreaterThan(0); expect(r.worth, id).toBeLessThan(5e5);
      if (id === "rex") expect(strongest(book, team, wear).worth).toBe(r.worth);
    }
  }, 60000);
  it("gives the same result whoever is named first", () => {
    const team = ["rex", "tinsley", "grimm", "gratia"], own = (q: string) => e.builds[q]!, r = strongest(book, team, own);
    expect(strongest(book, [...team].reverse(), own).worth).toBeCloseTo(r.worth, 6);
  });
  it("improves the best ways of a list step by step, for as long as that is worth it", () => {
    // The best share is 0.6, next to it 1.5% less, and waiting looks better at first but leads nowhere.
    const worth = (w: { share: number; wait: boolean }) => (w.wait ? 95 : 100 - 75 * Math.abs(w.share - 0.6) ** 1.5), way = { second: 0, share: 0, wait: false }, seen: string[] = [];
    const go = (w: typeof way) => { seen.push(JSON.stringify(w)); return { ...({} as ReturnType<typeof play>), steady: worth(w), way: w }; }, near = (w: typeof way) => [0, 0.2, 0.4, 0.6, 0.8].filter((share) => Math.abs(share - w.share) < 0.3 && share !== w.share).map((share) => ({ ...w, share }));
    expect(climb([way], near as never, go as never).way.share).toBe(0.6); expect(climb([{ ...way, wait: true }, way], near as never, go as never).way).toMatchObject({ share: 0.6, wait: false });
    seen.length = 0; climb([way, way], near as never, go as never); expect(new Set(seen).size).toBe(seen.length);
    const team = ["rex", "tinsley", "grimm", "gratia"], own = (q: string) => e.builds[q]!; expect(play(book, team, 0, own, 8).steady).toBeGreaterThan(play(book, team, 0, own, 0).steady);
  }, 30000);
  it("lets everybody take part, stuns the boss and sets off Resonances", () => {
    const team = ["ashley", "captain-kaboom", "cynthia-ii", "firtho"], r = strongest(book, team, (q) => e.builds[q]!);
    expect(r.lead).toBe("ashley"); expect(r.opens).toBeGreaterThan(1); expect(r.anomalies).toBeGreaterThan(10);
    for (const [i, id] of team.entries()) { expect(r.by[i], id).toBeGreaterThan(0); expect(r.ults[i], id).toBeGreaterThan(0); }
  });
  it("gives everybody gear that exists and has a full name", () => {
    expect(Object.keys(e.builds).length).toBe(book.kits.size);
    for (const [id, b] of Object.entries(e.builds)) for (const x of [b.cone, b.set, b.two]) { expect(book.gear.get(x), `${id} ${x}`).toBeDefined(); expect(e.names[x], x).toBeDefined(); }
  });
  it("has teams of four with results that still hold", () => {
    expect(d.known.length).toBeGreaterThanOrEqual(21); expect(d.strengths.length).toBeGreaterThan(d.known.length);
    for (const s of d.strengths) expect(new Set(s.team).size).toBe(4);
    for (const s of d.strengths.filter((_, i) => i % 13 === 0)) expect(played(book, e.builds, e.names, s.team, true).dps, s.team.join()).toBe(s.dps);
  }, 60000);
  it("gives a small account teams it can field, its own only where they hold up", () => {
    const own = Object.fromEntries(["detective", "bentham", "captain-kaboom", "susan", "grimm", "feys", "lorin", "argos"].map((id) => [id, usual(d.people.find((p) => p.id === id)!)]));
    for (const x of ideas(d, own)) expect(fits(d, x.detail.strength, own), x.members.join("+")).toBe(true); const list = teamsFor(d, own); expect(list.length).toBeGreaterThan(1);
    for (const t of list) for (const m of t.members) expect(own[m]).toBeDefined();
  }, 30000);
});
