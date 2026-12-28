import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { bestPair, rank, worth, type Rated } from "../logic/core/rank.ts";
import { hasNumbers } from "../logic/genshin/numbers.ts";

const team = (members: string, strength: number): Rated => ({ members: members.split(""), strength, detail: null });
const files = (dir: string): string[] => readdirSync(dir).flatMap((f) => { const p = join(dir, f); return statSync(p).isDirectory() ? files(p) : [p]; });
const root = join(__dirname, "..");

describe("ranking, without any game", () => {
  const all = [team("abcd", 100), team("abce", 97), team("efgh", 80), team("dcba", 90), team("ijkl", 40), team("aijk", 60)];
  it("scores against the best and calls close teams equal", () => {
    const r = rank(all);
    expect(r.map((t) => t.score)).toEqual([1, 0.97, 0.8, 0.6, 0.4]);
    expect(r.map((t) => t.tier)).toEqual([0, 0, 1, 2, 3]);
    expect(rank([])).toEqual([]);
  });
  it("finds the best two teams that share nobody", () => {
    expect(bestPair(rank(all))!.map((t) => t.strength)).toEqual([100, 80]);
    expect(bestPair(rank([team("abcd", 9), team("aefg", 8)]))).toBeUndefined();
  });
  it("says what a missing character adds to this account and to nobody else's", () => {
    // Without l there is only one full team, with it a second one that shares nobody.
    const [l, a] = worth(all, [..."abcdeijk"], ["h", "l", "a"]);
    expect(l).toMatchObject({ id: "l", one: 0, with: ["i", "j", "k"] });
    expect(l!.two).toBeCloseTo(0.4);
    expect(a).toMatchObject({ id: "h", two: 0 });
    expect(worth(all, [..."abc"], ["d"])[0]!.two).toBe(Infinity);
    expect(worth(all, [..."abcdefghijk"], ["l"])[0]!.two).toBe(0);
  });
});

describe("where things may be", () => {
  const reach = (dir: string) => files(join(root, dir)).filter((f) => /\.tsx?$/.test(f)).map((f) => readFileSync(f, "utf8")).join("\n");
  it("keeps the logic core and the app apart", () => {
    expect(reach("logic")).not.toMatch(/from "(\.\.\/)+(app|design|games)\//);
    for (const d of ["app", "design", "games"]) expect(reach(d)).not.toMatch(/from "(\.\.\/)+logic\//);
    expect(reach("logic/core")).not.toMatch(/genshin/i);
  });
});

// The game's numbers aren't in the repository (see logic/README.md), so these run only where they are.
describe.skipIf(!hasNumbers)("Genshin", async () => {
  const { kits, pick } = await import("../logic/genshin/index.ts");
  const { score, without } = await import("../logic/genshin/score.ts");
  const dps = (t: string) => score(t.split("+").map((x) => pick(x))).dps;
  it("can play every build of every kit", () => {
    for (const k of kits) for (const b of k.builds) {
      const rest = ["bennett", "xingqiu", "zhongli", "arlecchino"].filter((x) => x !== k.id && !(b.field && x === "arlecchino")).slice(0, 3);
      const n = dps([`${k.id}:${b.id}`, ...(b.field ? rest : ["arlecchino", ...rest.filter((x) => x !== "arlecchino")].slice(0, 3))].filter((x, i, a) => a.indexOf(x) === i).join("+"));
      expect(n, `${k.id}:${b.id}`).toBeGreaterThan(3000);
    }
  });
  it("puts well-known teams above thrown-together ones", () => {
    const bad = dps("zhongli+kujousara+kukishinobu:healer+sucrose:driver");
    for (const t of ["raidenshogun+bennett+xiangling+xingqiu", "hutao+xingqiu+yelan+zhongli", "neuvillette+furina+kaedeharakazuha+zhongli", "nahida:driver+xingqiu+kukishinobu+yelan"]) expect(dps(t)).toBeGreaterThan(bad * 1.8);
  });
  it("gets weaker when a key support goes", () => {
    const team = ["raidenshogun", "bennett", "xiangling", "xingqiu"].map((x) => pick(x)), r = score(team);
    for (const i of [1, 2, 3]) expect(without(team, i, r.setups, r.dps)).toBeGreaterThan(0.1);
  });
});
