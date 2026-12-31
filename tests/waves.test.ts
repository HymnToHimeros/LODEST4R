import { describe, expect, it } from "vitest";
import { files, load } from "../logic/wuthering-waves/data";
import { fits, ideas, played, teamsFor, usual } from "../logic/wuthering-waves/index";
import { plain, play, strongest } from "../logic/wuthering-waves/team";

const d = load(), book = d.book, e = files(), wear = (q: string) => plain(book, q);

describe("Wuthering Waves", () => {
  it("knows everybody's numbers, and can play everybody the same way twice", () => {
    expect(book.kits.size).toBe(63);
    for (const id of book.kits.keys()) {
      expect(book.base[id], id).toBeDefined();
      const team = [id, ...["verina", "sanhua", "mortefi"].filter((x) => x !== id).slice(0, 2)], r = strongest(book, team, wear);
      expect(r.worth, id).toBeGreaterThan(0); expect(r.worth, id).toBeLessThan(5e5);
      if (id === "jinhsi") expect(strongest(book, team, wear).worth).toBe(r.worth);
    }
  }, 30000);
  it("lets everybody take turns, and use their ultimate", () => {
    const team = ["jinhsi", "zhezhi", "verina"], r = play(book, team, 0, wear);
    for (const [i, id] of team.entries()) { expect(r.front[i], id).toBeGreaterThan(5); expect(r.ults[i], id).toBeGreaterThan(0); expect(r.parts[i]!.outro![0], id).toBeGreaterThan(1); }
  });
  it("gives weapons only to those who can hold them, and full names to every set", () => {
    for (const [id, b] of Object.entries(e.builds)) {
      expect(book.gear.get(b.cone)?.text.split("\n")[0], id).toContain(`type=${book.base[id]!.weapon}`); expect(book.gear.get(b.set)?.base, id).toBe("set");
      for (const x of [b.cone, b.set, b.two]) expect(e.names[x], x).toBeDefined();
    }
  });
  it("only calls attacks that exist", () => {
    for (const [id, k] of book.kits) for (const does of [...[...k.moves.values()].map((m) => m.does), ...k.on.values()]) for (const x of does) if (x.do === "hit" && x.hit.move) expect(book.moves[id]![x.hit.move], `${id} ${x.hit.move}`).toBeDefined();
  });
  it("has teams of three with results that still hold", () => {
    expect(d.strengths.filter((s) => s.by === "played").length).toBeGreaterThan(d.known.length);
    for (const s of d.strengths) expect(new Set(s.team).size).toBe(3);
    for (const s of d.strengths.filter((_, i) => i % 40 === 0)) expect(played(book, e.builds, e.names, s.team).dps, s.team.join()).toBe(s.dps);
  });
  it("gives a small account teams it can field, its own only where they hold up", () => {
    const own = Object.fromEntries(["encore", "sanhua", "verina", "mortefi", "yangyang", "danjin", "chixia"].map((id) => [id, usual(d.people.find((p) => p.id === id)!)]));
    for (const x of ideas(d, own)) expect(fits(d, x.detail.strength, own), x.members.join("+")).toBe(true); const list = teamsFor(d, own); expect(list.length).toBeGreaterThan(3);
    for (const t of list) for (const m of t.members) expect(own[m]).toBeDefined();
  });
});
