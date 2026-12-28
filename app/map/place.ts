import type { Lay } from "../../design/map/types";
import type { MapData } from "./source";

/** A first look at the map: around its first statue or waypoint, close enough to recognise things. */
export function middle(d: MapData, width: number, height: number): Lay {
  const landmarks = new Set(d.kinds.filter((k) => k.landmark).map((k) => k.id));
  const area = d.areas[0]?.id;
  const near = d.places.filter((p) => p.area === area && landmarks.has(p.kind));
  const mid = (k: "x" | "y") => (near.length ? near.reduce((n, p) => n + p[k], 0) / near.length : d.picture[k] + (k === "x" ? d.picture.width : d.picture.height) / 2);
  const s = Math.max(width / 3600, height / 2600);
  return { s, x: width / 2 - mid("x") * s, y: height / 2 - mid("y") * s };
}
