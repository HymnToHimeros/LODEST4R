import { useCallback, useEffect, useState } from "preact/hooks";

/** Only one window of this page works with what the phone keeps, because two would sign each other out. Whoever opens a second one can go on there. */
export function useAlone(): [mine: boolean | null, take: () => void] {
  const [mine, set] = useState<boolean | null>(null);
  const ask = useCallback((how: LockOptions) => {
    // It is held for as long as the window is there. If another one takes it, this promise breaks.
    void navigator.locks.request("lodest4r", how, (lock) => { set(Boolean(lock)); return lock ? new Promise<void>(() => {}) : undefined; }).catch(() => set(false));
  }, []);
  useEffect(() => ask({ ifAvailable: true }), [ask]);
  return [mine, useCallback(() => ask({ steal: true }), [ask])];
}
