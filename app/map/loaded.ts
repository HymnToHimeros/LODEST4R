import { getText } from "./fetch";
import type { MapData, MapSource } from "./source";

/** Kept while the program runs. Reading ninety thousand pins again each time the map opens takes too long. */
const loaded = new Map<string, Promise<MapData>>();

export function load(source: MapSource, sheet: string): Promise<MapData> {
  const key = `${source.packId} ${sheet}`;
  const have = loaded.get(key);
  if (have) return have;
  const job = source.load(getText, sheet);
  // The last two are enough. All seven would fill the memory for nothing.
  const [oldest] = loaded.keys();
  if (oldest && loaded.size > 1) loaded.delete(oldest);
  loaded.set(key, job);
  job.catch(() => loaded.delete(key));
  return job;
}
