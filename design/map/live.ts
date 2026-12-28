import type { Lay } from "./types";

/** Where the sheet lies right now. It changes many times a second, so it lives outside the screens and only the drawing listens. */
export interface Live {
  now(): Lay;
  put(l: Lay): void;
  watch(cb: (l: Lay) => void): () => void;
}

export function live(first: Lay): Live {
  let at = first;
  const all = new Set<(l: Lay) => void>();
  return {
    now: () => at,
    put(l) { at = l; for (const cb of all) cb(l); },
    watch(cb) { all.add(cb); return () => void all.delete(cb); },
  };
}
