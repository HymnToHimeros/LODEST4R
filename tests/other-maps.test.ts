import { describe, expect, it } from "vitest";
import { changeMap, noMarks } from "../app/core/map";
import { nameOf } from "../app/map/look";
import { middle } from "../app/map/place";
import { autosOf, sure } from "../app/map/source";
import * as cavern from "../connections/hoyolab-map-star-rail/map";
import * as waves from "../connections/kurobbs-map/map";
import { readFound } from "../connections/skport/index";
import * as factory from "../connections/skport-map/map";

describe("what every map shares", () => {
  it("asks once more when the copy on this PC is no good", async () => {
    const days: number[] = [];
    const get = async (_: string, __: string, d: number) => { days.push(d); return d ? "refused" : `{"a":1}`; };
    expect(await sure(get, "x", "https://example.com", 7, (t) => JSON.parse(t))).toEqual({ a: 1 });
    expect(days).toEqual([7, 0]);
  });
  it("keeps squares with a minus or a question in the address apart", () => {
    const names = ["https://a.example/1/-1_2.png", "https://a.example/1/1_-2.png", "https://a.example/1/1_2.png", "https://a.example/1/1_2.png?w=5"].map(nameOf);
    expect(new Set(names).size).toBe(4);
    for (const n of names) expect(n).toMatch(/^[a-z0-9][a-z0-9.-]{0,119}$/);
  });
  it("offers no extra where a game's screen can't be recognised", () => expect(autosOf()).toEqual([]));
  it("shows a small map whole", () => {
    const d = { kinds: [], areas: [], places: [], picture: { x: -50, y: -50, width: 100, height: 100, tile: 100, halvings: 0, at: () => "" } };
    expect(middle(d, 1000, 1000)).toMatchObject({ s: expect.closeTo(9.2), x: expect.closeTo(500), y: expect.closeTo(500) });
  });
  it("takes what a website says was collected, but never over the person's word", () => {
    const m = { ...noMarks(), said: { a: "open" as const }, seen: ["b"] };
    expect(changeMap(m, { map: "saw", ids: ["a", "b", "c"] }).seen).toEqual(["b", "c"]);
    expect(changeMap(m, { map: "saw", ids: ["a", "b"] })).toEqual(m);
  });
  it("adds and removes maps of one's own, with the pins on them", () => {
    const added = changeMap(noMarks(), { map: "sheet", id: "own-1", name: "Harbour" });
    expect(added.sheets).toEqual([{ id: "own-1", name: "Harbour" }]);
    const pinned = changeMap(added, { map: "add", pin: { id: "p", name: "Crate", x: 1, y: 1, sheet: "own-1" } as (typeof added.own)[number] });
    expect(changeMap(pinned, { map: "dropSheet", id: "own-1" })).toMatchObject({ sheets: [], own: [] });
  });
});

describe("SKPORT's map of Endfield", () => {
  const land = [{ x: 0, y: 0 }, { x: 900, y: 900 }];
  const worlds = [
    { id: "base01", name: "Ship", levels: [{ id: "deck", name: "Ship" }] },
    { id: "map01", name: "Valley", levels: [
      { id: "lv1", name: "Hub", polygons: [{ points: land }], subLevels: [{ id: "s1", name: "Gate", pos: { x: 0, y: 0 } }, { id: "s2", name: "Mill", pos: { x: 90, y: 90 } }] },
      { id: "indie_1", name: "Cave" },
    ] },
  ];
  const kinds = [{ id: "maintype_2", name: "Finds", subTypes: [{ id: "k", name: "Crate", pic: "", templateIds: ["t"] }] }, { id: "maintype_9", name: "Plants", subTypes: [{ id: "p", name: "Reed", pic: "", templateIds: ["r"] }] }];
  const pin = (id: string, templateId: string, levelId: string, x: number) => ({ id, templateId, levelId, regionId: 0, pos: { x, y: 0, z: x } });
  it("gives inner maps their own sheet and puts the ship last", () => expect(factory.sheetsOf(worlds).map((s) => s.name)).toEqual(["Valley", "Cave", "Ship"]));
  it("counts what is found once, by area and nearest named place", () => {
    const d = factory.read(worlds, "map01", kinds, [pin("1", "t", "lv1", 80), pin("2", "r", "lv1", 1), pin("3", "t", "indie_1", 1)], []);
    expect(d.places.map((p) => [p.id, p.area, p.spot])).toEqual([["1", "lv1", "s2"], ["2", "lv1", "s1"]]);
    expect(d.kinds.map((k) => [k.name, k.once, k.counts])).toEqual([["Crate", true, true], ["Reed", false, false]]);
    expect(factory.read(worlds, "indie_1", kinds, [pin("3", "t", "indie_1", 1)], []).areas).toEqual([{ id: "indie_1", name: "Cave" }]);
  });
  it("asks for whole squares", () => {
    const p = factory.pictureOf("map01", land);
    expect(p.at(0, 0, 0)).toMatch(/\/-?\d+_-?\d+\.png$/);
    expect(p.x).toBeLessThan(0);
  });
  it("only takes things that are found once as collected", () => {
    expect(readFound(kinds, [{ marks: [{ id: "1", templateId: "t", isObtained: true }, { id: "2", templateId: "r", isObtained: true }, { id: "3", templateId: "t" }] }, {}])).toEqual(["1"]);
  });
});

describe("HoYoLAB's map of Star Rail", () => {
  const f = (id: number, name: string) => ({ id, name, node_type: 2, children: [] });
  const worlds = [{ id: 1, name: "World", node_type: 0, children: [
    { id: 2, name: "Zone", node_type: 1, children: [f(10, "F1"), f(11, "F2")] },
    { id: 3, name: "Special Room", node_type: 1, is_hide: true, related_id: "2", children: [f(12, "")] },
    { id: 4, name: "Special Room", node_type: 1, is_hide: true, related_id: "2", children: [f(13, "")] },
  ] }];
  it("gives every storey and hidden room a name of its own", () => {
    expect(cavern.sheetsOf(worlds).map((s) => [s.name, s.floor, s.group])).toEqual([
      ["Zone", "F1", "World"], ["Zone", "F2", "World"], ["Zone, room 1", undefined, "World, hidden rooms"], ["Zone, room 2", undefined, "World, hidden rooms"],
    ]);
  });
  it("leads through doors", () => {
    const d = cavern.read({ id: "10", name: "Zone" }, [{ id: 1, name: "Ways", icon: "", children: [{ id: 836, name: "Door", icon: "", children: [] }] }], [{ id: 5, label_id: 836, x_pos: 1, y_pos: 2, related_jump_id: "12" }, { id: 6, label_id: 836, x_pos: 1, y_pos: 2, related_jump_id: "0" }]);
    expect(d.places.map((p) => p.leads)).toEqual(["12", undefined]);
  });
  it("does without a picture where there is none", () => {
    expect(cavern.pictureOf("")).toBeUndefined();
    const p = cavern.pictureOf(JSON.stringify({ slices: [[{ url: "https://x.example/a.png" }]], origin: [100, 50], total_size: [8000, 4000] }))!;
    expect([p.x, p.y]).toEqual([-100, -50]);
    expect(p.at(0, 0, 0)).toContain("w_4096");
  });
});

describe("Kuro's map of Wuthering Waves", () => {
  const land = (name: string, x: number, children: string[] = []) => ({ name, stateId: 8, xPosition: x, yPosition: 0, children: children.map((n, i) => ({ name: n, stateId: 8, xPosition: x + i * 1e5, yPosition: 0 })) });
  const lands = [{ countryId: 3, name: "乙", countrys: [land("南", 9e6)] }, { countryId: 1, name: "甲", countrys: [land("北", 0, ["门", "塔"])] }];
  const english = (n: string) => ({ 北: "North", 塔: "Tower" })[n];
  it("puts pins in the nearest area and keeps names nobody translated", () => {
    const d = waves.read("8", [{ id: "f", name: "收集物", children: [{ id: "c", name: "箱" }] }, { id: "w", name: "武器", children: [{ id: "x", name: "剑" }] }], [{ id: "c", location: [{ id: "1", countryId: 1, x: 99_000, y: 0 }] }, { id: "x", location: [{ id: "2", countryId: 1, x: 0, y: 0 }] }], lands, english, () => undefined);
    expect(d.areas.map((a) => a.name)).toEqual(["Huanglong", "North", "门", "Tower", "Rinascita", "南"]);
    expect(d.places).toHaveLength(1);
    expect(d.places[0]).toMatchObject({ area: "region-1 北", spot: "region-1 北 塔" });
    expect(d.kinds[0]).toMatchObject({ name: "箱", counts: true });
  });
  it("counts rows upwards and asks for no square that isn't there", () => {
    const p = waves.pictureOf("8", "ed", ["8_-1_2", "8_0_1"])!;
    expect([p.x, p.y, p.width, p.height]).toEqual([-1024, -2048, 2048, 2048]);
    expect(p.at(0, 0, 0)).toContain("/8_-1_2.png");
    expect(p.at(0, 1, 0)).toBe("");
  });
  it("reads English names out of the wiki's pages", () => {
    const page = JSON.stringify({ query: { pages: [{ title: "Jinzhou (City)", revisions: [{ slots: { main: { content: "{{Other Languages\n|zhs = 今 州\n|ja = x" } } }] }] } });
    expect(waves.placeNames([page]).get("今州")).toBe("Jinzhou");
  });
});
