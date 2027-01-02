import type { Work } from "../jobs";
import type { GameId } from "../source";
import { seriesOf, shown } from "./sort";
import { pageOf, readPosts, type Post } from "./telegram";

// Reads the leak channels. New posts are sorted by simple rules right away, and Claude looks at them later.

interface Kept { channel: string; id: number; at: string; of: string | null; words: string; first: number }

/** How far back it goes at most in one go. A page is about 20 posts. */
const PAGES = 12;
/** Two or three versions ahead is how far leaks go. */
export const nearOf = (live: string): string[] => {
  const [a = 0, b = 0] = live.split(".").map(Number);
  return [live, ...[1, 2, 3].map((n) => `${a}.${b + n}`), ...[0, 1, 2].map((n) => `${a + 1}.${n}`)];
};

export async function leaks({ store, ask, until, more }: Work): Promise<Record<string, unknown>> {
  const channels = (await store.read<{ value: string[] }>("settings", "select=value&key=eq.leak%20channels"))[0]?.value ?? [];
  const live = await store.read<{ game: GameId; data: { name: string } }>("known", "select=game,data&list=eq.version&id=eq.live");
  const near: Partial<Record<GameId, string[]>> = Object.fromEntries(live.map((l) => [l.game, nearOf(l.data.name)]));
  const pages = Number(more.pages) || PAGES, told: Record<string, unknown> = {}, trouble: string[] = [];

  for (const channel of channels.filter((c) => /^\w{4,40}$/.test(c))) {
    try {
      const before = (await store.read<Kept>("posts", `select=channel,id,at,of,words,first&channel=eq.${channel}&order=id.desc&limit=40`)).reverse();
      const last = before.at(-1)?.id ?? 0;
      const found = new Map<number, Post>();
      for (let n = 0, from: number | undefined; n < (last ? pages : Math.min(pages, 20)) && Date.now() < until; n++) {
        const page = readPosts(await ask(pageOf(channel, from)), channel);
        for (const p of page) found.set(p.id, p);
        const oldest = Math.min(...page.map((p) => p.id));
        if (!page.length || oldest <= last || oldest === from) break;
        from = oldest;
      }
      if (!found.size) throw new Error(`${channel} shows nothing.`);
      // The ones before come along, because a series can go on from one reading to the next.
      const first = new Map(before.map((p) => [p.id, p.first]));
      const all = [...before.filter((p) => !found.has(p.id)).map((p): Post => ({ channel, id: p.id, at: p.at, words: p.words, pictures: [], videos: 0, ...(p.of && { of: p.of }) })), ...found.values()].sort((a, b) => a.id - b.id);
      const rows = seriesOf(all, near).flatMap((s) => {
        const head = first.get(s.posts[0]!.id) ?? s.posts[0]!.id, leak = shown(s);
        return s.posts.filter((p) => found.has(p.id)).map((p) => ({
          ...p, first: first.get(p.id) ?? head, ours: s.sorted.ours ?? null, game: s.sorted.game ?? null, version: s.sorted.version ?? null,
          name: leak?.name ?? null, kind: leak?.kind ?? null, note: leak?.note ?? null, spoiler: Boolean(leak?.spoiler),
        }));
      });
      const done = await store.call<{ new: number }>("posts_in", { items: rows });
      told[channel] = { read: rows.length, new: done.new };
      await store.call("heard", { source: "telegram", called: "Leak channels on Telegram", url: pageOf(channel), trouble: null });
    } catch (e) {
      trouble.push(String(e instanceof Error ? e.message : e).slice(0, 300));
      await store.call("heard", { source: "telegram", called: "Leak channels on Telegram", url: pageOf(channel), trouble: trouble.at(-1) });
    }
  }

  // Telegram changes the addresses of its pictures now and then, so those the app shows are read again once a day, a few pages at a time.
  const stale = await store.call<{ channel: string; id: number }[]>("posts_to_renew", { most: Number(more.renew) || 3 });
  let renewed = 0;
  for (const s of stale) {
    if (Date.now() > until) break;
    const page = readPosts(await ask(pageOf(s.channel, s.id + 1)), s.channel);
    renewed += await store.call<number>("posts_renewed", { channel: s.channel, upto: s.id, items: page.map((p) => ({ id: p.id, pictures: p.pictures })) });
  }
  return { ...told, renewed, ...(trouble.length && { trouble: trouble.join(" ") }) };
}
