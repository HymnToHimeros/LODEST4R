import { describe, expect, it } from "vitest";
import { explored, type Region } from "../app/core/explored";
import { changeMap, noMarks } from "../app/core/map";
import { wholly } from "../app/map/useMap";
import genshin from "../games/genshin/game.json";

const regions = genshin.collection.regions as Region[];
const one = (name: string, list: ReturnType<typeof explored>) => list.find((r) => r.name === name)!;
const at = (name: string, share: number, more = {}) => ({ id: name, name, share, ...more });

describe("when a region is finished", () => {
  it("never is while a part that its number leaves out is unknown", () => {
    const m = one("Mondstadt", explored([at("Mondstadt", 1)], undefined, regions));
    expect(m.full).toBe(false);
    expect(m.share).toBeLessThan(1);
    expect(m.open).toContainEqual({ name: "Windrest Peak with Dornman Port" });
  });
  it("never is while such a part is known and unfinished, whichever name it goes by", () => {
    for (const name of ["Windrest Peak", "Dornman Port"]) {
      const list = explored([at("Mondstadt", 1), at("Dragonspine", 1), at(name, 0.4)], undefined, regions);
      expect(one("Mondstadt", list)).toMatchObject({ full: false, open: [{ share: 0.4 }] });
      // It stands under its region and not beside it.
      expect(list).toHaveLength(1);
    }
    expect(one("Mondstadt", explored([at("Mondstadt", 1), at("Dragonspine", 1), at("Windrest Peak", 1), at("Dornman Port", 0.2)], undefined, regions)).full).toBe(false);
  });
  it("is once all of them are, or every pin in the unknown one was marked", () => {
    const known = [at("Mondstadt", 1), at("Dragonspine", 1)];
    expect(one("Mondstadt", explored([...known, at("Windrest Peak", 1)], undefined, regions))).toMatchObject({ full: true, share: 1, open: [] });
    const left = (n: number) => ({ ...noMarks(), left: { "Windrest Peak": { Chest: [n, 9] as [number, number] } } });
    expect(one("Mondstadt", explored(known, left(0), regions)).full).toBe(true);
    expect(one("Mondstadt", explored(known, left(1), regions)).full).toBe(false);
  });
  it("holds for every region of the first game that has such parts", () => {
    for (const r of regions) {
      const full = one(r.name, explored([at(r.name, 1)], undefined, regions)).full;
      expect([r.name, full]).toEqual([r.name, !r.alone?.length]);
      for (const p of r.alone ?? []) {
        const others = r.alone!.filter((x) => x !== p).map((x) => at(x.name, 1));
        expect(one(r.name, explored([at(r.name, 1), ...others, at(p.name, 0.99)], undefined, regions)).full).toBe(false);
      }
    }
  });
  it("holds for a game whose file says nothing, by what the map and the account know", () => {
    const map = changeMap(undefined, { map: "left", left: {}, within: { Mine: "Valley", Lake: "Valley" }, alone: ["Lake"] });
    expect(one("Valley", explored([at("Valley", 1)], map))).toMatchObject({ full: false, parts: [{ name: "Mine", share: 1 }, { name: "Lake" }], open: [{ name: "Lake" }] });
    expect(one("Valley", explored([at("Valley", 1), at("Cave", 0.5, { parent: "Valley" })], undefined))).toMatchObject({ full: false, open: [{ name: "Cave", share: 0.5 }] });
  });
  it("lists them in the game's own order, finished or not", () => {
    expect(explored([at("Inazuma", 0.2), at("Liyue", 0.1), at("Sumeru", 1), at("Mondstadt", 1)], undefined, regions).map((r) => r.name)).toEqual(["Mondstadt", "Liyue", "Inazuma", "Sumeru"]);
  });
  it("tells the map about parts that are on another map", () => {
    const areas = [{ id: "3", name: "Inazuma", percent: 100, from: "website" as const }];
    expect(wholly(areas, explored([at("Inazuma", 1)], undefined, regions))[0]!.open).toEqual(["Enkanomiya"]);
  });
});
