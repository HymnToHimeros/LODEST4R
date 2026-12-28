import { describe, expect, it } from "vitest";
import { changeMap, noMarks, withoutAuto } from "../app/core/map";
import { nearest } from "../app/map/look";
import type { MapData } from "../app/map/source";
import { areaAt } from "../connections/hoyolab-map/borders";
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
    expect(markOf(clean, place("mondstadt", "chest"))).toBe("assumed");
    expect(markOf(clean, place("liyue", "chest"))).toBe("open");
  });
  it("needs both areas complete beside a border", () => {
    const p = place("mondstadt", "chest");
    expect(markOf(clean, { ...p, near: "liyue" })).toBe("open");
  });
  it("never counts what grows back", () => expect(markOf(clean, place("mondstadt", "plant"))).toBe("open"));
  it("lets the person's own word win", () => {
    const p = place("mondstadt", "chest");
    expect(markOf({ ...clean, said: { [p.id]: "open" } }, p)).toBe("open");
  });
  it("keeps the app's own marks below the person's word", () => {
    const p = place("liyue", "chest");
    expect(markOf({ ...clean, seen: new Set([p.id]) }, p)).toBe("seen");
    expect(markOf({ ...clean, seen: new Set([p.id]), said: { [p.id]: "open" } }, p)).toBe("open");
  });
  it("goes back to open when the area drops below 100% or the switch is off", () => {
    const p = place("mondstadt", "chest");
    expect(markOf({ ...clean, assume: false }, p)).toBe("open");
    expect(markOf({ ...clean, areas: clean.areas.map((a) => ({ ...a, percent: 97 })) }, p)).toBe("open");
  });
});

describe("saved marks", () => {
  it("keeps the app's own marks apart and never over the person's word", () => {
    const said = changeMap(noMarks(), { map: "say", ids: ["1"], what: "open" });
    expect(changeMap(said, { map: "saw", id: "1" }).seen).toEqual([]);
    const seen = changeMap(said, { map: "saw", id: "2" });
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
  const d = { ...read("2", tree, [pin(1, 17, 0, 0), pin(2, 17, 20, 0), pin(3, 17, 100, 0), pin(4, 91, 100, 1), pin(5, 555, 0, 0)]), picture: {} } as unknown as MapData;
  it("shows and counts chests, but not plants, and drops unknown kinds", () => {
    expect(d.kinds.map((k) => [k.name, k.counts, k.first])).toEqual([["Common Chest", true, true], ["Mint", false, false]]);
    expect(d.places).toHaveLength(4);
  });
  it("gives every pin an area", () => expect(d.places.every((p) => p.area)).toBe(true));
  it("knows only the nation far away from any drawn border", () => expect(areaAt("1", 0, 0).near).toBeUndefined());
  const open = () => false;
  it("marks the chest beside the person", () => expect(nearest(d, { word: "Common Chest", x: 98, y: 3 }, open)?.id).toBe("3"));
  it("leaves both open when it can't tell two apart", () => expect(nearest(d, { word: "Common Chest", x: 10, y: 0 }, open)).toBeUndefined());
  it("skips chests that were found already", () => expect(nearest(d, { word: "Common Chest", x: 10, y: 0 }, (p) => p.id === "1")?.id).toBe("2"));
  it("marks nothing far away, and no other kind", () => {
    expect(nearest(d, { word: "Common Chest", x: 60, y: 0 }, open)).toBeUndefined();
    expect(nearest(d, { word: "Precious Chest", x: 0, y: 0 }, open)).toBeUndefined();
  });
});
