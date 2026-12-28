import type { Lay, Place } from "../../design/map/types";
import type { MapData } from "./source";

/** A first look at the map: around its first statue or waypoint, close enough to recognise things. */
export function middle(d: MapData, width: number, height: number, own: Place[] = []): Lay {
  if (!d.picture) {
    const [x, y] = (["x", "y"] as const).map((k) => own.reduce((n, p) => n + p[k], 0) / (own.length || 1)) as [number, number];
    return { s: 1, x: width / 2 - x, y: height / 2 - y };
  }
  const { picture } = d;
  const landmarks = new Set(d.kinds.filter((k) => k.landmark).map((k) => k.id));
  const area = d.areas[0]?.id;
  const near = d.places.filter((p) => p.area === area && landmarks.has(p.kind));
  const mid = (k: "x" | "y") => (near.length ? near.reduce((n, p) => n + p[k], 0) / near.length : picture[k] + (k === "x" ? picture.width : picture.height) / 2);
  const s = Math.max(width / 3600, height / 2600);
  return { s, x: width / 2 - mid("x") * s, y: height / 2 - mid("y") * s };
}
