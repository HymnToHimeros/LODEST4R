import type { Work } from "./jobs";
import type { Source } from "./source";

// Goes round all places in server/sources/ whose turn it is. Each keeps to its own rhythm, and one that fails only leaves its own part as it was.

const files = import.meta.glob<{ default: Source | Source[] }>("./sources/*.ts", { eager: true });
export const SOURCES: Source[] = Object.keys(files).sort().flatMap((f) => files[f]!.default);

const AT_ONCE = 5;

export async function gather({ store, ask, now, until, more }: Work): Promise<Record<string, unknown>> {
  const only = Array.isArray(more.only) ? more.only.map(String) : undefined;
  const tried = new Map((await store.read<{ id: string; tried: string | null }>("sources", "select=id,tried")).map((s) => [s.id, s.tried ? Date.parse(s.tried) : 0]));
  // A few minutes early is fine. Otherwise an hourly place would slip by one round each time.
  const due = SOURCES.filter((s) => (only ? only.includes(s.id) : now - (tried.get(s.id) ?? 0) >= s.everyHours * 3_600_000 - 5 * 60_000))
    .sort((a, b) => (tried.get(a.id) ?? 0) - (tried.get(b.id) ?? 0));
  const queue = [...due], told: Record<string, unknown> = {};
  let failed = 0;
  const one = async (s: Source) => {
    try {
      const found = await s.read(ask, now), lists = Object.entries(found).filter(([, items]) => items);
      // The place has to be known before anything of it can be written down.
      await store.call("heard", { source: s.id, called: s.from.name, url: s.from.url, trouble: null, rank: s.rank ?? 10 });
      for (const [list, items] of lists) told[`${s.id} ${list}`] = items!.length
        ? { all: items!.length, ...(await store.call<object>("put", { game: s.game, list, by: s.id, items, whole: true })) }
        : { all: 0, gone: s.mayBeEmpty?.includes(list) ? await store.call<number>("take_out", { game: s.game, list, by: s.id }) : 0 };
    } catch (e) {
      failed++;
      const trouble = String(e instanceof Error ? e.message : e).slice(0, 300);
      told[s.id] = trouble;
      await store.call("heard", { source: s.id, called: s.from.name, url: s.from.url, trouble, rank: s.rank ?? 10 });
    }
  };
  await Promise.all(Array.from({ length: AT_ONCE }, async () => { while (queue.length && Date.now() < until) await one(queue.shift()!); }));
  return { due: due.length, failed, later: queue.length, told };
}
