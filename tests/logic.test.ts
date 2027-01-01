import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { bestPair, rank, worth } from "../logic/core/rank";
import { load } from "../logic/genshin/data";
import { RULES, buildsFor, chances, fits, ideas, rate, reach, same, teamsFor, usual, why, type Data, type Strength } from "../logic/genshin/index";
import { expect as expected, invent, judge, shares, type Learned } from "../logic/core/learned";

const t = (members: string, value: number) => ({ members: members.split(""), value, detail: 0 });
const people = (["abcd", "efgh"].join("") + "x").split("").map((id) => ({ id, name: id.toUpperCase(), rarity: id === "x" ? 5 : 4, stays: id === "d" ? 2 : 0, how: id === "d" ? ("heals" as const) : undefined }));
const from = ["https://a.example/1", "https://a.example/2", "https://a.example/3"];
const gear = (m: string): Strength["gear"] => (m === "xfgh" ? {} : { a: [m === "abcd" ? "Sword" : "Spear", "Set", ["atk"]] });
const small: Data = { rules: RULES,
  people,
  known: [{ team: ["a", "b", "c", "d"], from }, { team: ["a", "b", "c", "e"], from }, { team: ["x", "f", "g", "h"], from }],
  strengths: [["abcd", 90], ["abce", 100], ["xfgh", 100]].map(([m, dps]) => ({ team: (m as string).split(""), dps: dps as number, lead: "a", share: [0.7, 0.1, 0.1, 0.1], by: "played" as const, gear: gear(m as string) })),
  steps: { x: { "0": 1, "2": 1.5 }, a: { "0": 0.5, "4": 0.8, "6": 1 } },
};
const all = Object.fromEntries(people.map((p) => [p.id, usual(p)]));

describe("ranking", () => {
  it("puts the best first, once per team, and groups what is too close to call", () => {
    const r = rank([t("abcd", 50), t("dcba", 95), t("efgh", 100), t("abef", 80)]);
    expect(r.map((x) => [x.score, x.group])).toEqual([[1, 0], [0.95, 0], [0.8, 1]]);
  });
  it("shows how close a team comes in results, which lie closer together than damage", () => {
    expect(reach(small, 0.5)).toBeCloseTo(0.758, 3);
    expect(reach({ ...small, rules: { ...RULES, curve: 1 / 3 } }, 0.5)).toBeCloseTo(0.794, 3);
    expect(reach(small, 1.2)).toBe(1);
  });
  it("finds the best two teams that share nobody", () => {
    const p = bestPair([t("abcd", 100), t("abef", 90), t("aefg", 85), t("efgh", 60)]);
    expect(p!.map((x) => x.members.join(""))).toEqual(["abcd", "efgh"]);
    expect(bestPair([t("abcd", 100), t("abef", 90)])).toBeUndefined();
  });
  it("says what a missing character adds to an account", () => {
    const w = worth([t("abcd", 100), t("abce", 150), t("fghi", 10)], ["a", "b", "c", "d"], ["d", "e", "f"]);
    expect(w[0]).toMatchObject({ id: "e", one: 0.5, two: 0.5, with: ["a", "b", "c"] });
    expect(w[1]).toMatchObject({ id: "f", one: 0, two: 0, with: [] });
  });
});

describe("an account", () => {
  it("only gets teams it can play", () => {
    expect(teamsFor(small, { a: 6, b: 6, c: 6, d: 6 }).map((x) => x.members.join(""))).toEqual(["abcd"]);
    expect(teamsFor(small, {})).toEqual([]);
  });
  it("counts staying alive: the healer's team beats a stronger one without", () => {
    const [first, second] = teamsFor(small, all).filter((x) => x.members.includes("a"));
    expect(first!.members).toContain("d");
    expect(second!.detail.weak.join()).toContain("Nobody heals");
  });
  it("counts constellations, and an unknown one as the nearest below", () => {
    const value = (x: object) => rate(small, { ...all, ...x }).find((r) => r.members.includes("x"))!.value;
    expect(value({ x: 2 }) / value({ x: 0 })).toBeCloseTo(1.5);
    expect(value({ x: 3 })).toBe(value({ x: 2 }));
    expect(value({ x: 1 })).toBe(value({ x: 0 }));
    const a = (c: number) => rate(small, { ...all, a: c }).find((r) => r.members.includes("d"))!.value;
    expect(a(3) / a(6)).toBeCloseTo(0.5);
  });
  it("keeps several builds and ties them to partners", () => {
    const b = buildsFor(small, "a");
    expect(b.map((x) => [x.weapon, x.with])).toEqual([["Sword", ["d"]], ["Spear", ["e"]]]);
  });
});

describe("Genshin's own data", () => {
  const d = load(), ids = new Set(d.people.map((p) => p.id));
  it("holds four different known people in every team, with a source", () => {
    for (const k of d.known) {
      expect(new Set(k.team.map(same)).size, k.team.join()).toBe(4);
      expect(k.team.every((id) => ids.has(id)), k.team.join()).toBe(true);
      expect(k.from.length).toBeGreaterThan(0);
    }
  });
  it("says of every strength how it was found, and never counts a team twice", () => {
    expect(new Set(d.strengths.map((s) => [...s.team].sort().join())).size).toBe(d.strengths.length);
    for (const s of d.strengths) {
      expect(["played", "guess"]).toContain(s.by);
      expect(new Set(s.team.map(same)).size, s.team.join()).toBe(4);
      if (s.by === "played") expect(Math.abs(s.share.reduce((a, b) => a + b, 0) - 1)).toBeLessThan(0.04);
    }
  });
  it("thinks up teams nobody listed, only from what someone owns", () => {
    const account = Object.fromEntries(["cyno", "nahida", "xingqiu", "fischl", "kuki-shinobu", "bennett", "xiangling", "sucrose"].map((id) => [id, 0]));
    const r = ideas(d, account), listed = new Set(d.strengths.map((s) => [...s.team].sort().join()));
    // Guides' teams come first: an unplayed idea only shows for an account that can't field any of them.
    for (const x of r) expect(fits(d, x.detail.strength, account), x.members.join("+")).toBe(true);
    const few = Object.fromEntries(["cyno", "amber", "kaeya", "lisa", "noelle", "barbara"].map((id) => [id, 0])), none = ideas(d, few);
    expect(d.strengths.some((s) => s.team.every((id) => id in few))).toBe(false);
    expect(none.length).toBeGreaterThan(0);
    for (const x of none) { expect(x.members.every((id) => id in few)).toBe(true); expect(x.detail.good.join()).toContain("Our own idea"); }
    for (const x of r) { expect(x.members.every((id) => id in account)).toBe(true); expect(listed.has([...x.members].sort().join())).toBe(false); expect(x.detail.good.join()).toContain("Our own idea"); }
  });
  it("values leaked characters, but never puts them in an account that lacks them", () => {
    const account = Object.fromEntries(d.people.filter((p) => !p.unreleased).map((p) => [p.id, usual(p)]));
    expect(teamsFor(d, account).some((t) => t.members.includes("pingmo"))).toBe(false);
    const with_ = chances(d, account, ["pingmo"]).filter((t) => t.members.includes("pingmo"));
    expect(with_.length).toBeGreaterThan(0);
    expect(with_[0]!.detail.weak.join()).toContain("released yet");
  });
  it("says why a team works", () => expect(why(d, d.strengths.find((s) => s.by === "played" && s.lead === "cyno")!)[0]).toMatch(/would lose about \d+% without/));
  it("gives a full account two teams", () => {
    const r = teamsFor(d, Object.fromEntries(d.people.map((p) => [p.id, usual(p)])));
    expect(bestPair(r, same)).toBeDefined();
  });
});

describe("what it learned", () => {
  const el: Record<string, string> = { l: "p", a: "h", b: "h", c: "c", d: "a", e: "a" }, element = (id: string) => el[id]!;
  const learned: Learned = { base: 1000, weights: { "l:l": 50, "w:l:a": 200, "p:b": 100, "q:p:c": 30, "d:a:b": 400, "f:p:a:c": 60, "e:l:chh": 70, "m:p:chh": 5, "h:l:h2": 11 } };
  const j = judge(learned, Object.keys(el), element);
  it("judges fast exactly like it learned", () => {
    for (const o of [["a", "b", "c"], ["a", "c", "d"], ["b", "d", "e"]]) expect(j.dps(j.seat.get("l")!, ...(o.map((x) => j.seat.get(x)!) as [number, number, number]))).toBeCloseTo(expected(learned, "l", o, element));
  });
  it("puts the partners together that make each other stronger", () => {
    expect(invent(j, ["l"], Object.keys(el), () => 1)[0]!.team.sort()).toEqual(["a", "b", "c", "l"]);
    expect(invent(j, ["l"], Object.keys(el), () => 1, 28, "e").every((t) => t.team.includes("e"))).toBe(true);
    expect(invent(j, ["l"], Object.keys(el), (t) => (t.includes("e") ? 1 : 0.1))[0]!.team).toContain("e");
    expect(shares(j, "l", ["a", "b", "c"], ["d", "e"])[0]![0]).toBe("a");
  });
});

describe("every other game", () => {
  for (const [game, size] of [["star-rail", 4], ["zenless", 3], ["wuthering-waves", 3], ["endfield", 4], ["silver-palace", 4]] as const) it(`${game} has known teams of the right size, with people who exist and a link`, () => {
    const read = (f: string) => JSON.parse(readFileSync(`logic/${game}/${f}.json`, "utf8"));
    const ids = new Set(read("characters").map((p: { id: string }) => p.id)), known = read("known") as { team: string[]; from: string[] }[];
    expect(known.length).toBeGreaterThan(10);
    for (const k of known) { expect(new Set(k.team).size).toBe(size); expect(k.team.every((x) => ids.has(x)), k.team.join()).toBe(true); expect(k.from[0]).toMatch(/^https:/); }
    expect(new Set(known.map((k) => [...k.team].sort().join())).size).toBe(known.length);
  });
});
