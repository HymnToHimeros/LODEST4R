import { useEffect, useReducer, useState } from "preact/hooks";
import type { Store } from "../core/host";

export function useStore(store: Store) {
  const [, redraw] = useReducer((n: number) => n + 1, 0);
  useEffect(() => store.subscribe(() => redraw(undefined as never)), [store]);
  return store.state;
}

/** The current time, refreshed only while something is actually showing. */
export function useNow(active: boolean, every = 15_000) {
  const [now, set] = useState(Date.now);
  useEffect(() => {
    if (!active) return;
    set(Date.now());
    const t = setInterval(() => !document.hidden && set(Date.now()), every);
    const wake = () => !document.hidden && set(Date.now());
    document.addEventListener("visibilitychange", wake);
    return () => {
      clearInterval(t);
      document.removeEventListener("visibilitychange", wake);
    };
  }, [active, every]);
  // Something typed a moment ago must not look like it is in the future.
  return Math.max(now, active ? Date.now() - every : 0);
}
