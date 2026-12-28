import type { Lay, Place } from "../../design/map/types";
import type { MapData } from "./source";

/** A first look at the map: around its first statue or waypoint, close enough to recognise things. */
export function middle(d: MapData, width: number, height: number, own: Place[] = []): Lay {
  if (!d.picture) {
    const [x, y] = (["x", "y"] as const).map((k) => own.reduce((n, p) => n + p[k], 0) / (own.length || 1)) as [number, number];
    return { s: 1, x: width / 2 - x, y: height / 2 - y };
  }
  const { picture } = d;
  // A small map is shown whole. A large one begins where something can be recognised.
  const [mx, my] = picture.margin ?? [0, 0];
  const whole = 0.92 * Math.min(width / (picture.width - 2 * mx), height / (picture.height - 2 * my));
  const close = Math.max(width / 3600, height / 2600);
  if (whole >= close) return { s: whole, x: width / 2 - (picture.x + picture.width / 2) * whole, y: height / 2 - (picture.y + picture.height / 2) * whole };
  const landmarks = new Set(d.kinds.filter((k) => k.landmark).map((k) => k.id));
  // The first part of the first region, because the middle of a whole region is often the sea.
  const recognised = new Set(d.places.filter((p) => landmarks.has(p.kind)).map((p) => p.area));
  const area = (d.areas.find((a) => a.parent && recognised.has(a.id)) ?? d.areas.find((a) => recognised.has(a.id)))?.id;
  const near = d.places.filter((p) => p.area === area && landmarks.has(p.kind));
  const mid = (k: "x" | "y") => (near.length ? near.reduce((n, p) => n + p[k], 0) / near.length : picture[k] + (k === "x" ? picture.width : picture.height) / 2);
  const s = close;
  return { s, x: width / 2 - mid("x") * s, y: height / 2 - mid("y") * s };
}
