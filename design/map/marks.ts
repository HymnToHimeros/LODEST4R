import type { MapContent, Mark, Place } from "./types";

/** What the person said always wins, then what the app saw, then what the area's percentage suggests. */
export function markOf(c: MapContent, p: Place): Mark {
  const said = c.said[p.id];
  if (said) return said;
  if (c.seen.includes(p.id)) return "seen";
  const area = c.areas.find((a) => a.id === p.area);
  const once = c.kinds.find((k) => k.id === p.kind)?.once;
  return c.assume && once && (area?.percent ?? 0) >= 100 ? "assumed" : "open";
}

export const isDone = (m: Mark) => m === "found" || m === "seen" || m === "assumed";
