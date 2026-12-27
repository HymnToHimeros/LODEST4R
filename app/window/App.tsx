import { useEffect, useState } from "preact/hooks";
import type { Host, Store } from "../core/host";
import { bundledLeaks } from "../ui/catalog";
import { useNow, useStore } from "../ui/hooks";
import { Games } from "./Games";
import { Leaks } from "./Leaks";
import { SettingsPage } from "./Settings";
import { Today } from "./Today";

const PAGES = [["today", "Today"], ["games", "My games"], ["leaks", "Leaks"], ["settings", "Settings"]] as const;
export type Page = (typeof PAGES)[number][0];

export function App({ store, host }: { store: Store; host: Host }) {
  const state = useStore(store);
  const now = useNow(true);
  const [page, go] = useState<Page>("today");

  useEffect(() => {
    if (JSON.stringify(store.state.leaks) !== JSON.stringify(bundledLeaks)) void store.do({ do: "setLeaks", leaks: bundledLeaks });
  }, [store]);

  const titles = Object.values(state.packs).filter((p) => p.enabled).flatMap((p) => p.pack.windowTitles).join("\n");
  useEffect(() => void host.setTitles(titles ? titles.split("\n") : []), [host, titles]);
  const keys = JSON.stringify(state.settings.hotkeys);
  useEffect(() => void host.setHotkeys(JSON.parse(keys)).catch((e: Error) => store.say(e.message)), [host, store, keys]);

  return (
    <div class="app" data-style={state.settings.style}>
      <nav aria-label="Pages">
        <span class="brand" aria-label="LODEST4R"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 0l2 10 10 2-10 2-2 10-2-10L0 12l10-2z" /></svg><b>LODEST4R</b></span>
        {PAGES.map(([id, label]) => <button key={id} type="button" aria-current={page === id ? "page" : undefined} onClick={() => go(id)}>{label}</button>)}
      </nav>
      <main>
        {store.notice && <div class="notice" role="status"><p>{store.notice}</p><button type="button" class="quiet" onClick={() => store.say("")}>Close</button></div>}
        {page === "today" && <Today store={store} state={state} now={now} toGames={() => go("games")} />}
        {page === "games" && <Games store={store} state={state} host={host} />}
        {page === "leaks" && <Leaks store={store} state={state} />}
        {page === "settings" && <SettingsPage store={store} state={state} host={host} />}
      </main>
    </div>
  );
}
