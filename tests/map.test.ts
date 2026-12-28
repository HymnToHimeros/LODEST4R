import { describe, expect, it } from "vitest";
import { changeMap, noMarks, withFreshCounts, withoutAuto } from "../app/core/map";
import { nearest } from "../app/map/look";
import type { MapData } from "../app/map/source";
import { percents } from "../app/map/useMap";
import { atlas, type Anchor } from "../connections/hoyolab-map/borders";
import { read } from "../connections/hoyolab-map/map";
import { marker } from "../design/map/marks";
import { content } from "../design/map/sample";
import { slide, stretch, toMap, toScreen, zoom } from "../design/map/sheet";
import type { MapContent, Place } from "../design/map/types";

const markOf = (c: MapContent, p: Place) => marker(c)(p);
const near = (a: { x: number; y: number }, b: { x: number; y: number }) => { expect(a.x).toBeCloseTo(b.x, 6); expect(a.y).toBeCloseTo(b.y, 6); };

describe("laying the pins over another map", () => {
  const game = { s: 1.37, x: -220, y: 145 };
  const first = { x: 300, y: 420 };
  const second = { x: 910, y: 180 };
  it("fits everywhere once two landmarks are pulled into place", () => {
    const one = slide({ s: 0.8, x: 10, y: 10 }, first, toScreen(game, first));
    const two = stretch(one, first, second, toScreen(game, second));
    for (const p of [first, second, { x: 1500, y: 990 }]) near(toScreen(two, p), toScreen(game, p));
  });
  it("needs only one landmark when the size hasn't changed", () => {
    near(toScreen(slide({ ...game, x: 0, y: 0 }, first, toScreen(game, first)), second), toScreen(game, second));
  });
  it("keeps the point under the finger while zooming", () => {
    const at = { x: 400, y: 300 };
    near(toMap(zoom(game, 1.8, at), at), toMap(game, at));
  });
});

describe("marks", () => {
  const place = (area: string, kind: string) => content.places.find((p) => p.area === area && p.kind === kind)!;
  const clean = { ...content, said: {} };
  it("counts everything found once in an area at 100%", () => {
    expect(markOf(clean, place("north", "chest"))).toBe("assumed");
    expect(markOf(clean, place("liyue", "chest"))).toBe("open");
  });
  it("needs both areas complete beside a border", () => {
    const p = place("north", "chest");
    expect(markOf(clean, { ...p, near: ["liyue"] })).toBe("open");
  });
  it("never counts what grows back", () => expect(markOf(clean, { ...place("north", "chest"), kind: "plant" })).toBe("open"));
  it("lets the person's own word win", () => {
    const p = place("north", "chest");
    expect(markOf({ ...clean, said: { [p.id]: "open" } }, p)).toBe("open");
  });
  it("keeps the app's own marks below the person's word", () => {
    const p = place("liyue", "chest");
    expect(markOf({ ...clean, seen: new Set([p.id]) }, p)).toBe("seen");
    expect(markOf({ ...clean, seen: new Set([p.id]), said: { [p.id]: "open" } }, p)).toBe("open");
  });
  it("goes back to open when the area drops below 100% or the switch is off", () => {
    const p = place("north", "chest");
    expect(markOf({ ...clean, assume: false }, p)).toBe("open");
    expect(markOf({ ...clean, areas: clean.areas.map((a) => ({ ...a, percent: 97 })) }, p)).toBe("open");
  });
});

describe("what the account says about an area", () => {
  const areas = [{ id: "1", name: "Mondstadt" }, { id: "new", name: "Windrest Peak", parent: "1" }, { id: "s", name: "Dornman Port", parent: "new", spot: true }];
  const of = (known: Parameters<typeof percents>[1]) => Object.fromEntries(percents(areas, known).map((a) => [a.id, a]));
  it("finds an area under the name of one of its parts, and goes by the least explored", () => {
    const a = of([{ id: "a", name: "Dornman Port", share: 0.2 }, { id: "b", name: "Windrest Peak", share: 1 }]);
    expect(a.new!.percent).toBe(20);
    expect(a["1"]!.percent).toBeNull();
  });
  it("counts nothing where an unfinished part can't be placed", () => {
    const known = [{ id: "m", name: "Mondstadt", share: 1 }, { id: "x", name: "Somewhere New", share: 0.4, parent: "m" }];
    const a = of(known)["1"]!;
    expect(a.unsure).toContain("Somewhere New");
    const p = content.places.find((p) => p.area === "north" && p.kind === "chest")!;
    const with1 = (x: typeof a) => ({ ...content, said: {}, areas: [{ ...x, id: "north" }] });
    expect(markOf(with1(a), p)).toBe("open");
    // The region says 100%, but nobody knows about Windrest Peak.
    const alone = of([known[0]!]);
    expect(alone["1"]!.open).toEqual(["Windrest Peak"]);
    expect(markOf(with1(alone["1"]!), p)).toBe("open");
    expect(markOf(with1(of([known[0]!, { id: "w", name: "Windrest Peak", share: 1 }])["1"]!), p)).toBe("assumed");
  });
  it("throws old counts away when the borders changed", () => {
    const old = { map: { ...noMarks(), left: { Mondstadt: {} as Record<string, [number, number]> }, said: { 1: "found" as const } } };
    expect(withFreshCounts(old).map!.left).toEqual({});
    expect(withFreshCounts(old).map!.said).toEqual({ 1: "found" });
  });
});

describe("saved marks", () => {
  it("keeps the app's own marks apart and never over the person's word", () => {
    const said = changeMap(noMarks(), { map: "say", ids: ["1"], what: "open" });
    expect(changeMap(said, { map: "saw", ids: ["1"] }).seen).toEqual([]);
    const seen = changeMap(said, { map: "saw", ids: ["2"] });
    expect(seen.seen).toEqual(["2"]);
    expect(changeMap(seen, { map: "forgetSeen" })).toEqual(said);
  });
  it("never switches an extra on from a backup", () => {
    const on = changeMap(noMarks(), { map: "auto", which: "follow", on: true });
    expect(withoutAuto({ map: on }).map!.auto).toEqual({ follow: false, collect: false });
  });
  it("takes a word back completely", () => {
    const said = changeMap(noMarks(), { map: "say", ids: ["1"], what: "found" });
    expect(changeMap(said, { map: "restore", said: { 1: null } })).toEqual(noMarks());
  });
});

describe("the pins of the official map", () => {
  const tree = [
    { id: 13, name: "Chests", icon: "", children: [{ id: 17, name: "Common\u00a0Chest", icon: "https://x/y.png", children: [] }] },
    { id: 90, name: "Plants", icon: "", children: [{ id: 91, name: "Mint", icon: "https://x/z.png", children: [] }] },
  ];
  const pin = (id: number, label_id: number, x_pos: number, y_pos: number) => ({ id, label_id, x_pos, y_pos, area_id: 1 });
  const d = { ...read(tree, [pin(1, 17, 0, 0), pin(2, 17, 20, 0), pin(3, 17, 100, 0), pin(4, 91, 100, 1), pin(5, 555, 0, 0)], []), picture: {} } as unknown as MapData;
  it("shows and counts chests, but not plants, and drops unknown kinds", () => {
    expect(d.kinds.map((k) => [k.name, k.counts, k.first])).toEqual([["Common Chest", true, true], ["Mint", false, false]]);
    expect(d.places).toHaveLength(4);
  });
  it("gives every pin an area", () => expect(d.places.every((p) => p.area)).toBe(true));
  const box = (id: number, name: string, [l_x, l_y, r_x, r_y]: [number, number, number, number], children: Anchor[] = [], area_id = 1): Anchor => ({ id: String(id), name, l_x, l_y, r_x, r_y, area_id, children });
  // The numbers of three real areas, with made-up boxes. 23 and 13 are parts of Mondstadt's own percentage, 339 is not.
  const { areas, homeOf } = atlas([
    box(23, "Starfell Valley", [0, 0, 1000, 1000], [box(1, "Mondstadt", [100, 100, 300, 300], [], 0)]),
    box(13, "Windwail Highland", [800, 0, 2000, 1000]),
    box(339, "Windrest Peak", [0, -2000, 1000, -500], [box(2, "Dornman Port", [100, -900, 300, -600], [], 0)]),
  ], new Set(["1"]));
  it("sorts places under their area, and areas under their region", () => {
    expect(homeOf("1", 200, 200)).toEqual({ area: "area-23", spot: "spot-1" });
    expect(homeOf("1", 200, -700)).toEqual({ area: "area-339", spot: "spot-2" });
    expect(areas.find((a) => a.id === "spot-2")).toMatchObject({ name: "Dornman Port", parent: "area-339" });
    expect(areas.find((a) => a.id === "area-339")).toMatchObject({ parent: "mondstadt" });
  });
  it("remembers the neighbour where two areas overlap", () => expect(homeOf("1", 850, 500)).toEqual({ area: "area-23", near: ["area-13"] }));
  it("says the name once for a map that is a single area", () => {
    const one = atlas([box(260, "Sea of Bygone Eras", [0, 0, 9, 9], [box(3, "Alta Semita", [0, 0, 5, 5], [], 0)], 9)], new Set(["9"]));
    expect(one.areas.map((a) => [a.id, a.parent])).toEqual([["sea-of-bygone-eras", undefined], ["spot-3", "sea-of-bygone-eras"]]);
    expect(one.homeOf("9", 2000, 0)).toEqual({ area: "sea-of-bygone-eras" });
  });
  describe("each area goes by its own percentage", () => {
    const at = (known: Parameters<typeof percents>[1], x: number, y: number) =>
      markOf({ ...content, said: {}, seen: new Set(), kinds: d.kinds, areas: percents(areas, known) }, { ...d.places[0]!, near: undefined, ...homeOf("1", x, y) });
    const whole = { id: "m", name: "Mondstadt", share: 1 };
    it("lets a finished region speak for its older areas, never for what came later", () => {
      expect(at([whole], 200, 200)).toBe("assumed");
      expect(at([whole], 200, -700)).toBe("open");
      expect(at([whole], 9000, 0)).toBe("open");
    });
    it("counts a finished area in an unfinished region", () => {
      const known = [{ ...whole, share: 0.8 }, { id: "s", name: "Starfell Valley", share: 1 }];
      expect(at(known, 200, 200)).toBe("assumed");
      expect(at(known, 1500, 500)).toBe("open");
      expect(at(known, 850, 500)).toBe("open");
    });
    it("keeps an unfinished area open in a finished region", () => {
      const known = [whole, { id: "s", name: "Starfell Valley", share: 0.9, typed: true as const }];
      expect(at(known, 200, 200)).toBe("open");
      expect(at(known, 1500, 500)).toBe("assumed");
    });
  });
  const open = () => false;
  it("marks the chest beside the person", () => expect(nearest(d, { word: "Common Chest", x: 98, y: 3 }, open)?.id).toBe("3"));
  it("leaves both open when it can't tell two apart", () => expect(nearest(d, { word: "Common Chest", x: 10, y: 0 }, open)).toBeUndefined());
  it("skips chests that were found already", () => expect(nearest(d, { word: "Common Chest", x: 10, y: 0 }, (p) => p.id === "1")?.id).toBe("2"));
  it("marks nothing far away, and no other kind", () => {
    expect(nearest(d, { word: "Common Chest", x: 60, y: 0 }, open)).toBeUndefined();
    expect(nearest(d, { word: "Precious Chest", x: 0, y: 0 }, open)).toBeUndefined();
  });
});
