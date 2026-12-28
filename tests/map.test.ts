import { describe, expect, it } from "vitest";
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
