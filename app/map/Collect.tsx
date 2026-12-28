import { useEffect, useState } from "preact/hooks";
import type { Store } from "../core/host";
import { getText } from "./fetch";
import { collect, nearest } from "./look";
import type { MapData, MapSource } from "./source";

/** Kept while the program runs, because this starts again each time the game comes to the front. */
const loaded = new Map<string, Promise<MapData>>();
function load(source: MapSource, sheet: string) {
  const key = `${source.packId} ${sheet}`;
  const job = loaded.get(key) ?? source.load(getText, sheet);
  loaded.set(key, job);
  job.catch(() => loaded.delete(key));
  return job;
}

/** Marks chests while the game is in front, for as long as the person has that switched on. */
export function Collect({ store, accountId, source }: { store: Store; accountId: string; source: MapSource }) {
  const on = Boolean(store.state.data[accountId]?.map?.auto.collect);
  const { look } = source;
  const [trouble, setTrouble] = useState("");
  useEffect(() => {
    if (!trouble) return;
    const t = setTimeout(() => setTrouble(""), 15000);
    return () => clearTimeout(t);
  }, [trouble]);
  useEffect(() => {
    if (!on || !look) return;
    return collect(() => load(source, look.sheet), look, (d, o) => {
      const m = store.state.data[accountId]?.map;
      // A place the person said is open may well be opened now, but their word stays theirs.
      const place = nearest(d, o, (p) => Boolean(m?.said[p.id] === "found" || m?.seen.includes(p.id)));
      if (place) void store.do({ do: "map", accountId, change: { map: "saw", id: place.id } });
    }, (e) => {
      void store.do({ do: "map", accountId, change: { map: "auto", which: "collect", on: false } });
      setTrouble(`"Mark what I open" was switched off. ${e}`);
    });
  }, [on, look, source, accountId, store]);
  return trouble ? <p class="map-trouble" role="status">{trouble}</p> : null;
}
