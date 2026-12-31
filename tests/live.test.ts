import { describe, expect, it } from "vitest";
import { load } from "../logic/zenless/data";
import { fits, ideas, played, teamsFor, usual } from "../logic/zenless/index";
import { plain, strongest } from "../logic/zenless/team";
import { kits } from "../logic/core/notation";
import { files } from "../logic/zenless/data";

const d = load(), book = d.book, e = files();

describe("Zenless", () => {
  it("knows everybody's numbers, and can play everybody the same way twice", () => {
    expect(book.kits.size).toBeGreaterThanOrEqual(67);
    for (const id of book.kits.keys()) {
      expect(book.base[id], id).toBeDefined();
      const team = [id, ...["astra-yao", "nicole-demara", "lycaon"].filter((x) => x !== id).slice(0, 2)], r = strongest(book, team, (q) => plain(book, q));
      expect(r.worth, id).toBeGreaterThan(0); expect(r.worth, id).toBeLessThan(2e6);
      if (id === "ellen") expect(strongest(book, team, (q) => plain(book, q)).worth).toBe(r.worth);
    }
  }, 30000);
  it("gives W-Engines and disc sets their own places", () => {
    for (const [id, b] of Object.entries(e.builds)) { expect(book.gear.get(b.cone)?.base, id).toBe("engine"); expect(book.gear.get(b.set)?.base, id).toBe("set"); }
  });
  it("counts the same boost from two abilities once", () => {
    const k = [...kits("# x 1 lead crit e=1\nex: +cd 30 all 20s\nult: +cd 30 all 20s; +cd 30 all 20s x2").values()][0]!, key = (m: string, i: number) => (k.moves.get(m)!.does[i] as { key: string }).key;
    expect(key("ex", 0)).toBe(key("ult", 0)); expect(key("ult", 1)).not.toBe(key("ult", 0));
  });
  it("has teams of three with results that still hold", () => {
    expect(d.strengths.filter((s) => s.by === "played").length).toBeGreaterThan(d.known.length);
    for (const s of d.strengths) expect(new Set(s.team).size).toBe(3);
    for (const s of d.strengths.filter((_, i) => i % 50 === 0)) expect(played(book, e.builds, e.names, s.team).dps, s.team.join()).toBe(s.dps);
  });
  it("gives a small account teams it can field, its own only where they hold up", () => {
    const own = Object.fromEntries(["ellen", "lycaon", "soukaku", "nicole-demara", "anby-demara", "billy-kid", "corin"].map((id) => [id, usual(d.people.find((p) => p.id === id)!)]));
    for (const x of ideas(d, own)) expect(fits(d, x.detail.strength, own), x.members.join("+")).toBe(true); const list = teamsFor(d, own); expect(list.length).toBeGreaterThan(3);
    for (const t of list) for (const m of t.members) expect(own[m]).toBeDefined();
  });
});
