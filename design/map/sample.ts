import type { Area, Kind, MapContent, Place } from "./types";

// Invented. The spots are scattered by a sum, not taken from any map.

export const kinds: Kind[] = [
  { id: "waypoint", name: "Waypoints", group: "Found once", once: true, counts: true, landmark: true, sign: "M12 2.5 15 12 12 21.5 9 12ZM5 9.5 2.5 12 5 14.5M19 9.5 21.5 12 19 14.5" },
  { id: "chest", name: "Chests", group: "Found once", once: true, counts: true, sign: "M4 11V8.5C4 6 6 5 8 5h8c2 0 4 1 4 3.5V11M4 11h16v8H4ZM10.5 11v3.5h3V11" },
  { id: "oculus", name: "Oculi", group: "Found once", once: true, counts: true, sign: "M12 3c4.5 3.6 6.5 6.500 6.500 9.500S16 20 12 21c-4-1-6.500-5.500-6.500-8.500S7.500 6.600 12 3ZM12 9.500a3 3 0 1 0 .01 0Z" },
  { id: "puzzle", name: "Puzzles", group: "Found once", once: true, counts: true, sign: "M12 3 21 12 12 21 3 12ZM12 8 16 12 12 16 8 12Z" },
  { id: "plant", name: "Local specialties", group: "Grows back", once: false, counts: false, sign: "M12 21V11M12 15C7 15 5 12 5 8c4 0 7 2 7 7ZM12 11c0-5 3-7 7-7 0 5-3 7-7 7Z" },
  { id: "own", name: "My own pins", group: "Yours", once: true, counts: false, sign: "M7 21V4M7 4.500c4-2 6 2 11 0v8c-5 2-7-2-11 0" },
];

export const areas: Area[] = [
  { id: "mondstadt", name: "Mondstadt", percent: 100, from: "website" },
  { id: "dragonspine", name: "Dragonspine", percent: 74, from: "website" },
  { id: "liyue", name: "Liyue", percent: 88, from: "website" },
  { id: "chasm", name: "The Chasm", percent: 41, from: "website" },
  { id: "north", name: "Northern Shore", percent: 100, from: "region", parent: "mondstadt" },
  { id: "south", name: "Southern Hills", percent: 62, from: "typed in", parent: "mondstadt" },
  { id: "harbour", name: "Old Harbour", percent: null, from: "website", parent: "north", spot: true },
];

const middle: Record<string, [number, number, number, number, number]> = {
  mondstadt: [1010, 270, 235, 150, 34],
  dragonspine: [1010, 545, 125, 88, 18],
  liyue: [590, 520, 245, 190, 42],
  chasm: [430, 800, 125, 62, 15],
};
const order = ["waypoint", "chest", "chest", "oculus", "puzzle", "chest", "plant", "oculus"];
const one: Record<string, string> = { waypoint: "Waypoint", chest: "Chest", oculus: "Oculus", puzzle: "Puzzle", plant: "Local specialty" };

const places: Place[] = Object.entries(middle).flatMap(([area, [x, y, w, h, n]]) =>
  Array.from({ length: n }, (_, i) => {
    const turn = i * 2.39996;
    const far = Math.sqrt((i + 0.5) / n);
    const kind = order[i % order.length]!;
    return { id: `${area}-${i}`, kind, area, name: one[kind]!, x: Math.round(x + Math.cos(turn) * w * far), y: Math.round(y + Math.sin(turn) * h * far), ...(area === "mondstadt" && (Math.sin(turn) > 0 ? { area: "south" } : { area: "north", ...(Math.cos(turn) > 0.3 && { spot: "harbour" }) })) };
  }));

const said: MapContent["said"] = { "mondstadt-9": "open", "liyue-4": "want", "liyue-9": "want", "liyue-18": "want", "dragonspine-3": "want" };
for (const p of places) if (!said[p.id] && p.kind !== "plant") {
  const i = Number(p.id.split("-")[1]);
  if ((p.area === "liyue" && i % 4) || (p.area === "dragonspine" && i % 3 === 0) || (p.area === "chasm" && i % 5 === 0)) said[p.id] = "found";
}

export const content: MapContent = { kinds, areas, places, said, seen: new Set<string>(), auto: { follow: false, collect: false }, assume: true, hidden: new Set(["plant"]), showDone: true };
