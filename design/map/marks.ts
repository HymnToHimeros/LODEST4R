import type { MapContent, Mark, Place, Sheet } from "./types";

/** What the person said always wins, then what the app saw, then what the area's percentage suggests. */
export function marker(c: Pick<MapContent, "said" | "seen" | "areas" | "kinds" | "assume">): (p: Place) => Mark {
  const full = new Set(c.areas.filter((a) => (a.percent ?? 0) >= 100 && !a.unsure && !a.open?.length).map((a) => a.id));
  const counts = new Set(c.kinds.filter((k) => k.counts).map((k) => k.id));
  return (p) => {
    const said = c.said[p.id];
    if (said) return said;
    if (c.seen.has(p.id)) return "seen";
    // Where it could belong to several areas, all of them must be complete, so a pin on the wrong side is never taken as found.
    return c.assume && full.has(p.area) && (p.near ?? []).every((a) => full.has(a)) && counts.has(p.kind) ? "assumed" : "open";
  };
}

export const fullName = (s: Pick<Sheet, "name" | "floor">) => (s.floor ? `${s.name}, ${s.floor}` : s.name);

export const isDone = (m: Mark) => m === "found" || m === "seen" || m === "assumed";
