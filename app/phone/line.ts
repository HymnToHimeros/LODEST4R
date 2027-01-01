import type { far as Far, News } from "../ui/far";
import { Refused } from "../ui/far";

export type Standing = "opening" | "open" | "lost" | "refused";

/** Keeps asking the PC for news for as long as somebody looks at the page. */
export function listen(far: Pick<NonNullable<typeof Far>, "news">, tell: (n: News) => void, how: (s: Standing) => void) {
  let made = 0, turn = 0, over = false, missed = 0, now = new AbortController(), wake = () => {};
  const nap = (ms: number) => new Promise<void>((go) => { wake = go; setTimeout(go, ms); });
  void (async () => {
    while (!over) {
      if (document.hidden) { await nap(60_000); continue; }
      now = new AbortController();
      const late = setTimeout(() => now.abort(), 40_000);
      try {
        const n = await far.news(made, turn, now.signal);
        if (over) return;
        // Right after the PC has started, there may be nothing to tell yet.
        if (n.state || made) { ({ made, turn } = n); missed = 0; how("open"); tell(n); } else await nap(500);
      } catch (e) {
        if (over) return;
        if (e instanceof Refused) { how("refused"); return; }
        // Once is nothing: a phone that was put away lets go of every line.
        if (++missed > 1) how("lost");
        await nap(missed > 1 ? 2500 : 300);
      } finally { clearTimeout(late); }
    }
  })();
  // Taken up again, it asks at once. The line from before may be dead without anybody having said so.
  const back = () => { now.abort(); if (!document.hidden) wake(); };
  document.addEventListener("visibilitychange", back);
  return () => { over = true; now.abort(); wake(); document.removeEventListener("visibilitychange", back); };
}
