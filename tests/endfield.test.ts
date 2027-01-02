import { describe, expect, it } from "vitest";
import { files, load } from "../logic/endfield/data";
import { fits, ideas, played, teamsFor, usual } from "../logic/endfield/index";
import { plain, strongest } from "../logic/endfield/team";

const d = load(), book = d.book, e = files(), wear = (q: string) => plain(book, q);

describe("Arknights: Endfield", () => {
  it("knows everybody's numbers, and can play everybody the same way twice", () => {
    expect(book.kits.size).toBeGreaterThanOrEqual(36);
    for (const id of book.kits.keys()) {
      expect(book.base[id], id).toBeDefined();
      const team = [id, ...["ardelia", "antal", "perlica", "akekuri"].filter((x) => x !== id).slice(0, 3)], r = strongest(book, team, wear);
      expect(r.worth, id).toBeGreaterThan(0); expect(r.worth, id).toBeLessThan(5e5);
      if (id === "laevatain") expect(strongest(book, team, wear).worth).toBe(r.worth);
    }
  }, 60000);
  it("lets all four fight at once, and use their ultimates", () => {
    const team = ["laevatain", "akekuri", "antal", "ardelia"], r = strongest(book, team, (q) => e.builds[q]!);
    expect(r.lead).toBe("laevatain");
    for (const [i, id] of team.entries()) { expect(r.by[i], id).toBeGreaterThan(0); expect(r.ults[i], id).toBeGreaterThan(0); }
  });
  it("gives weapons only to those who can hold them, and full names to every set", () => {
    for (const [id, b] of Object.entries(e.builds)) {
      expect(book.gear.get(b.cone)?.text.split("\n")[0], id).toContain(`type=${book.base[id]!.weapon}`); expect(book.gear.get(b.set)?.base, id).toBe("set");
      for (const x of [b.cone, b.set]) expect(e.names[x], x).toBeDefined();
    }
  });
  it("has teams of four with results that still hold", () => {
    expect(d.known.length).toBeGreaterThanOrEqual(79); expect(d.strengths.length).toBeGreaterThan(d.known.length);
    for (const s of d.strengths) expect(new Set(s.team).size).toBe(4);
    for (const s of d.strengths.filter((_, i) => i % 13 === 0)) expect(played(book, e.builds, e.names, s.team, true).dps, s.team.join()).toBe(s.dps);
  }, 60000);
  it("gives a small account teams it can field, its own only where they hold up", () => {
    const own = Object.fromEntries(["laevatain", "wulfgard", "akekuri", "antal", "ardelia", "perlica", "xaihi", "snowshine", "chen-qianyu"].map((id) => [id, usual(d.people.find((p) => p.id === id)!)]));
    for (const x of ideas(d, own)) expect(fits(d, x.detail.strength, own), x.members.join("+")).toBe(true); const list = teamsFor(d, own); expect(list.length).toBeGreaterThan(1);
    for (const t of list) for (const m of t.members) expect(own[m]).toBeDefined();
  }, 30000);
});
