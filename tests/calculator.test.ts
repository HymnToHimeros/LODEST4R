import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { fight, type Member } from "../logic/core/fight";
import { expr, kits } from "../logic/core/notation";
import { same } from "../logic/core/learned";
import { files, load } from "../logic/star-rail/data";
import { ideas, played, teamsFor, usual } from "../logic/star-rail/index";
import { GAME, UNTIL } from "../logic/star-rail/rules";
import { open, plain, play, strongest } from "../logic/star-rail/team";

const read = (f: string) => readFileSync(`logic/star-rail/${f}`, "utf8");
const book = open({ kits: read("kits.txt"), gear: read("gear.txt"), base: JSON.parse(read("base.json")), cones: JSON.parse(read("cones.json")) });
/** Somebody made up: 1000 attack, 100 speed, nothing else. */
const one = (text: string, spd = 100): Member => ({ kit: [...kits(text).values()][0]!, base: { element: "ice", path: "hunt", atk: 1000, hp: 1000, def: 1000, spd, plus: {} }, gear: {} });
const run = (team: Member[], foes = 1, until = 99) => fight(GAME, team, 0, foes, until, 0);
/** What an enemy that isn't broken lets through. */
const THROUGH = 0.9 * (100 / 215);

describe("reading abilities", () => {
  const env = (o: Record<string, number>) => ({ get: (n: string) => o[n] ?? 0 });
  it("does sums and conditions", () => {
    expect(expr("0.24*cd+45")(env({ cd: 200 }))).toBeCloseTo(93);
    expect(expr("min(80,2*max(0,ehr-40))")(env({ ehr: 60 }))).toBe(40);
    expect(expr("a>=1&b==2")(env({ a: 1, b: 2 }))).toBe(1);
  });
  it("tells a minus from the dash in a name", () => {
    const at = (x: string, o: Record<string, number>) => expr(x)(env(o));
    expect(at("er0-1.8", { er0: 5 })).toBeCloseTo(3.2); expect(at("again-1.5", { again: 4 })).toBe(2.5); expect(at("had-foe.flare", { had: 7, "foe.flare": 2 })).toBe(5); expect(at("foe.bane-3", { "foe.bane": 4 })).toBe(1); expect(at("time-4", { time: 9 })).toBe(5); expect(at("team.chrysos-1", { "team.chrysos": 4 })).toBe(3);
    expect(at("who.silver-wolf-lv-999", { "who.silver-wolf-lv-999": 1 })).toBe(1); expect(at("has.march-7th+1", { "has.march-7th": 1 })).toBe(2);
  });
  it("refuses anything that isn't one", () => {
    for (const x of ["process.exit()", "a;b", "a=>b", "alert(1)"]) expect(() => expr(x)).toThrow();
    expect(() => kits("# x 1 lead atk crit e=100\nbasic: explode 5")).toThrow();
  });
});

describe("the fight", () => {
  it("counts one hit the way the game does", () => {
    // Speed 100 acts once at 100.
    expect(run([one("# x 1 lead atk crit e=999\nbasic: atk 100")], 1, 100).total).toBeCloseTo(1000 * THROUGH, 5);
    expect(run([one("# x 1 lead atk crit e=999\nbasic: atk 100/50")], 3, 100).total).toBeCloseTo(2000 * THROUGH, 5);
    expect(run([one("# x 1 lead atk crit e=999\nbasic: atk 100\nalways: +cr 50 self; +cd 100 self; +dmg 20 self")], 1, 100).total).toBeCloseTo(1000 * 1.5 * 1.2 * THROUGH, 5);
  });
  it("gives a boost that asks about the receiver only to those it fits", () => {
    const a = one("# a 1 lead atk crit e=999\nbasic: atk 100"), b = one("# b 2 help atk e=100\nbasic: atk 0\nalways: +atk 50 all if who.emax>=500"), c = one("# c 3 help atk e=100\nbasic: atk 100");
    const r = run([a, b, c], 1, 100); expect(r.by[0]! / r.by[2]!).toBeCloseTo(1.5, 5);
  });
  it("lets somebody who gives Skill Points back see how many there are", () => {
    const r = run([one("# x 1 lead atk crit e=999\nbasic: atk 1\nskill: atk 100\nback: atk 1; sp+1\nuse: skill if sp>=2, basic")], 1, 100);
    expect(Object.keys(r.parts[0]!)).toContain("skill");
  });
  const times = (r: ReturnType<typeof run>, i: number, name: string) => r.parts[i]?.[name]?.[0] ?? 0;
  it("counts weakening once for every ability, whoever adds to it", () => {
    const a = one("# a 1 lead atk crit e=999\nbasic: atk 100; sap; +vuln 1 foes 1f\ntold: heal\non debuff: do told if who.a");
    expect(times(run([a], 1, 100), 0, "told")).toBe(1);
    const b = one("# b 2 help atk e=100\nbasic: atk 0\non ally-attack: +pen 10 foes 1f", 50);
    expect(times(run([a, b], 1, 100), 0, "told")).toBe(1);
    expect(times(run([one("# a 1 lead atk crit e=999\nbasic: atk 100\ntold: heal\non debuff: do told if who.a"), b], 1, 100), 0, "told")).toBe(1);
    expect(times(run([one("# a 1 lead atk crit e=999\nbasic: atk 100\ntold: heal\non debuff: do told if who.a")], 1, 100), 0, "told")).toBe(0);
  });
  it("sets damage over time off on everybody or on one enemy", () => {
    const by = (how: string) => { const r = run([one(`# a 1 lead atk crit e=999\nstart: dot atk 90 9f burn all\nbasic: burst 100${how}`)], 3, 60); return r.total; }, soon = (how: string) => run([one(`# a 1 lead atk crit e=999\nstart: dot atk 90 9f burn all\nbasic: burst 100${how}`, 200)], 3, 60).total;
    expect(by("")).toBe(0); expect(soon("") / soon(" one")).toBeCloseTo(3, 5);
  });
  it("lets only one of them open the fight with an attack", () => {
    const a = one("# a 1 lead atk crit e=999\ntech1: atk 100\nbasic: atk 100"), b = one("# b 2 help atk e=100\ntech1: atk 100\ntech: atk 7\nbasic: atk 100");
    const r = run([a, b], 1, 50); expect(r.by[0]).toBeCloseTo(1000 * THROUGH, 5); expect(r.by[1]).toBeCloseTo(70 * THROUGH, 5);
  });
  it("leaves nothing out when it says who did what", () => {
    const team = ["himeko-nova", "sunday", "blade-mortenax", "dan-heng-permansor-terrae"], r = play(book, team, 0, (id) => plain(book, id)).one;
    r.by.forEach((d, i) => expect(Object.values(r.parts[i]!).reduce((s, x) => s + x[1], 0)).toBeCloseTo(d, 0));
  });
});

describe("Star Rail", () => {
  it("knows everybody's numbers", () => { for (const id of book.kits.keys()) expect(book.base[id], id).toBeDefined(); expect(book.kits.size).toBeGreaterThanOrEqual(96); });
  it("can play every character, and always gets the same answer", () => {
    for (const id of book.kits.keys()) {
      const team = [id, ...["robin", "sunday", "huohuo", "ruan-mei"].filter((x) => x !== id).slice(0, 3)], r = strongest(book, team, (q) => plain(book, q));
      expect(r.worth, id).toBeGreaterThan(0); expect(r.worth, id).toBeLessThan(1e8);
      if (id === "acheron") expect(strongest(book, team, (q) => plain(book, q)).worth).toBe(r.worth);
    }
  }, 60000);
  it("gives a harmony helper's team more than the same team without", () => {
    const w = (t: string[]) => strongest(book, t, (q) => plain(book, q)).worth;
    expect(w(["jingliu", "robin", "bronya", "huohuo"])).toBeGreaterThan(1.3 * w(["jingliu", "arlan", "bronya", "huohuo"]));
  });
  it("stops after five rounds", () => { expect(UNTIL).toBe(550); });
});

describe("Star Rail's teams", () => {
  const d = load(), from = files(), key = (t: string[]) => [...t].sort().join("+"), some = Object.fromEntries(["himeko-nova", "sunday", "sparkle", "welt", "hyacine", "huohuo", "jingliu", "robin", "bronya", "pela", "tingyun", "gallagher", "feixiao", "topaz"].map((id) => [id, 0]));
  it("has every known team and its own, none twice", () => {
    const all = new Set(d.strengths.map((s) => key(s.team))); expect(all.size).toBe(d.strengths.length);
    for (const k of d.known) expect(all.has(key(k.team)), key(k.team)).toBe(true);
    expect(d.strengths.length).toBeGreaterThan(d.known.length);
    for (const s of d.strengths) expect(new Set(s.team.map(same)).size, key(s.team)).toBe(4);
  });
  it("still plays the saved teams the way they were saved", () => {
    for (const s of d.strengths.filter((_, i) => i % 150 === 0)) { const r = played(d.book, from.builds, from.names, s.team, true); expect(r.dps, key(s.team)).toBe(s.dps); expect(r.speed, key(s.team)).toEqual(s.speed); }
  }, 120000);
  it("gives an account only teams from its own characters, with its ideas really played", () => {
    const teams = teamsFor(d, some); expect(teams.length).toBeGreaterThan(5);
    for (const t of teams) expect(t.members.every((id) => id in some)).toBe(true);
    const mine = ideas(d, some); expect(mine.some((t) => t.detail.strength.by === "played")).toBe(true);
    expect(d.people.every((p) => [0, 6].includes(usual(p)))).toBe(true);
  });
});

describe("speeds", () => {
  it("lets Sunday go right after the main fighter, so that the push isn't wasted", async () => {
    const { files, load } = await import("../logic/star-rail/data"), { play, worth } = await import("../logic/star-rail/team"), { wears } = await import("../logic/star-rail/index");
    const b = load().book, w = wears(b, files().builds), team = ["yanqing", "sunday", "tribbie", "dan-heng-permansor-terrae"], r = play(b, team, 0, w);
    expect(r.worn[1]).not.toEqual(w("sunday")); expect(r.one.turns[0]).toBeGreaterThan(r.one.turns[1]! * 1.3); expect(worth(r)).toBeGreaterThan(300000);
  });
});
