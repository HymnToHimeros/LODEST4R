import type { Connection } from "../core/connection";
import { checkPack, isNewer } from "../core/pack";
import type { GamePack, Leak } from "../core/types";

// Everything in games/ and connections/ is found by looking, never listed here by name.
const files = import.meta.glob<unknown>(["../../games/*/*.json", "!../../games/_template/*"], { eager: true, import: "default" });
const modules = import.meta.glob<Connection>("../../connections/*/index.ts", { eager: true, import: "default" });

const packs: GamePack[] = [];
export const bundledLeaks: Leak[] = [];
for (const [path, raw] of Object.entries(files)) {
  if (path.endsWith("/leaks.json")) bundledLeaks.push(...(raw as Leak[]));
  else {
    const r = checkPack(raw);
    if ("pack" in r) packs.push(r.pack);
    else console.warn(path, r.problems);
  }
}

/** One of each game, oldest bundled version first, so an update can be tried out. */
export const available = packs.filter((p) => !packs.some((q) => q.id === p.id && isNewer(p.version, q.version)));

export const updateFor = (p: GamePack) =>
  packs.filter((q) => q.id === p.id && isNewer(q.version, p.version)).sort((a, b) => (isNewer(a.version, b.version) ? -1 : 1))[0];

export const connectionModule = (id: string) => Object.values(modules).find((c) => c.id === id);
