import { useEffect } from "preact/hooks";
import type { Store } from "../core/host";
import type { AppState } from "../core/types";
import { bundledLeaks, updateFor } from "./catalog";

/** What a new version of LODEST4R brings along takes its place by itself: newer pieces of the games, also after an older backup was opened. Nothing the person saved changes. */
export function useUpkeep(store: Store, state: AppState) {
  useEffect(() => {
    if (JSON.stringify(store.state.leaks) !== JSON.stringify(bundledLeaks)) void store.do({ do: "setLeaks", leaks: bundledLeaks });
  }, [store]);
  useEffect(() => {
    for (const { pack } of Object.values(store.state.packs)) {
      const update = updateFor(pack);
      if (update) void store.do({ do: "updatePack", pack: update });
    }
  }, [store, state.packs]);
}
