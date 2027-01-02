import { describe, expect, it } from "vitest";
import { files, load } from "../logic/wuthering-waves/data";
import { whose } from "../logic/core/dress";
import { live, type Fighter } from "../logic/core/live";
import { kits } from "../logic/core/notation";
import { fits, ideas, played, teamsFor, usual, wears } from "../logic/wuthering-waves/index";
import { GAME } from "../logic/wuthering-waves/rules";
import { plain, play, strongest, suited } from "../logic/wuthering-waves/team";

const d = load(), book = d.book, e = files(), wear = (q: string) => plain(book, q);

describe("Wuthering Waves", () => {
  it("knows everybody's numbers, and can play everybody the same way twice", () => {
    expect(book.kits.size).toBeGreaterThanOrEqual(63);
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
    // "somebody/help" is what they wear when they aren't the main fighter.
    for (const [who, b] of Object.entries(e.builds)) {
      const id = who.split("/")[0]!; expect(book.gear.get(b.cone)?.text.split("\n")[0], id).toContain(`type=${book.base[id]!.weapon}`); expect(book.gear.get(b.set)?.base, id).toBe("set");
      for (const x of [b.cone, b.set, b.two]) expect(e.names[x], x).toBeDefined();
    }
  });
  it("only calls attacks that exist", () => {
    for (const [id, k] of book.kits) for (const does of [...[...k.moves.values()].map((m) => m.does), ...k.on.values()]) for (const x of does) if (x.do === "hit" && x.hit.move) expect(book.moves[id]![x.hit.move], `${id} ${x.hit.move}`).toBeDefined();
  });
  it("finds sets that suit the partners at least as well as the usual ones", () => {
    const w = wears(book, e.builds), sets = new Set<string>();
    for (const team of [["hsin", "suoming", "lily"], ["hiyuki", "lucilla", "chisa"], ["zani", "phoebe", "the-shorekeeper"]]) { const r = suited(book, team, 0, w); expect(r.total).toBeGreaterThanOrEqual(play(book, team, 0, w).total * 0.999); for (const id of team) sets.add(r.wear(id).set); }
    expect(sets.size).toBeGreaterThan(3);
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

/** Somebody made up: 1000 attack, nothing else. */
const one = (text: string): Fighter => { const kit = [...kits(text).values()][0]!; return { id: kit.id, kit, element: "aero", role: "", camp: "", moves: {}, stats: { atk: 1000, hp: 1000, def: 1000, cr: 0, cd: 0, er: 100 }, extra: [] } as unknown as Fighter; };
const run = (team: Fighter[], until: number, order = team.map((_, i) => i)) => live(GAME, team, 0, until, { second: 0, share: 0, wait: false, order });

describe("taking turns", () => {
  it("breaks the enemy's guard a moment after it is worn down, and lets it rest before it wears down again", () => {
    const x = (more = "") => one(`# x 1 lead atk crit e=999${more}\nbasic: atk 1 z1960; t1`);
    // The second attack, after one second, wears it down. The blow comes one and a half later, and 3.1 after that it starts over.
    expect(run([x()], 2).opens).toBe(0); expect(run([x()], 3).opens).toBe(1); expect(run([x()], 8).opens).toBe(1); expect(run([x()], 9).opens).toBe(2);
    expect(run([x("\nstart: press 50")], 2).opens).toBe(1); expect(run([x("\nalways: +bu 100 self")], 2).opens).toBe(1);
  });
  it("ends a boost for the next one when they leave, unless it is theirs to keep", () => {
    const team = (to: string) => [one("# a 1 lead atk crit e=999\nbasic: atk 1; con 100; t1\noutro: atk 1000"), one(`# b 2 help atk e=999\nbasic: con 100; t1\noutro: +atk 100 ${to} 30s`)];
    const r = (to: string) => run(team(to), 4, [1, 0]).by[0]!; expect(r("partner") / r("next")).toBeCloseTo(2, 1);
  });
  it("calls it the team of whoever deals the most, when that makes no difference", () => {
    const t = (worth: number, by: number[], at: number) => ({ worth, by, at });
    expect(whose([t(100, [60, 40], 1), t(99, [60, 40], 0)]).at).toBe(0); expect(whose([t(100, [60, 40], 1), t(90, [60, 40], 0)]).at).toBe(1); expect(whose([t(100, [80, 20], 1), t(50, [80, 20], 0)]).at).toBe(0);
  });
});
