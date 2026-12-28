import { useEffect, useMemo, useState } from "preact/hooks";
import { GamePage } from "../../design/screens/GamePage";
import { Home } from "../../design/screens/Home";
import { viewForApp } from "../core/state";
import type { Host, Store } from "../core/host";
import { MapPage } from "../map/MapPage";
import { mapFor } from "../map/source";
import { bundledLeaks, updateFor } from "../ui/catalog";
import { Connector } from "../ui/connections";
import { dress, openGames } from "../ui/games";
import { useNow, useStore } from "../ui/hooks";
import { Accounts } from "./Accounts";
import { Games } from "./Games";
import { SettingsPage } from "./Settings";

export function App({ store, host }: { store: Store; host: Host }) {
  const state = useStore(store);
  const now = useNow(true);
  /** "home", "games", "settings", or "game:" and the game's id. */
  const [page, setPage] = useState("home");
  const go = (to: string) => { if (store.notice) store.say(""); setPage(to); };

  useEffect(() => {
    if (JSON.stringify(store.state.leaks) !== JSON.stringify(bundledLeaks)) void store.do({ do: "setLeaks", leaks: bundledLeaks });
    // A new version of LODEST4R brings its newer game pieces along. Nothing the person saved changes.
    for (const { pack } of Object.values(store.state.packs)) {
      const update = updateFor(pack);
      if (update) void store.do({ do: "updatePack", pack: update });
    }
  }, [store]);

  const connector = useMemo(() => new Connector(store, host), [store, host]);
  useEffect(() => {
    void connector.tick();
    const t = setInterval(() => void connector.tick(), 60_000);
    return () => clearInterval(t);
  }, [connector]);

  const titles = Object.values(state.packs).filter((p) => p.enabled).flatMap((p) => p.pack.windowTitles).join("\n");
  const { onDesktop } = state.settings;
  useEffect(() => void host.setTitles(titles ? titles.split("\n") : [], onDesktop && titles !== ""), [host, titles, onDesktop]);
  const keys = JSON.stringify(state.settings.hotkeys);
  useEffect(() => void host.setHotkeys(JSON.parse(keys)).catch((e: Error) => store.say(e.message)), [host, store, keys]);

  // Approved apps get a fresh copy of what they may read whenever something changes.
  useEffect(() => void host.setLink(state.settings.link, state.settings.link ? Object.fromEntries(state.grants.map((g) => [g.keyHash, JSON.stringify(viewForApp(state, g.id))])) : {}).catch((e: Error) => store.say(e.message)), [host, store, state]);

  const games = openGames(store, state, now);
  const game = games.find((g) => page === `game:${g.pack.id}`);
  const at = game ? page : page.startsWith("game:") ? "home" : page;
  const look = dress(state, game);
  const today = new Date(now);
  const mapPage = (packId: string, accountId: string) => {
    const source = mapFor(packId);
    return source ? { map: { name: "Map", body: () => <MapPage store={store} state={state} accountId={accountId} source={source} /> } } : undefined;
  };
  return (
    <div class={`app ${look.class}`} data-style={look["data-style"]}>
      <nav aria-label="Pages">
        <span class="brand" aria-label="LODEST4R"><b>LODEST4R</b></span>
        <button type="button" aria-current={at === "home" ? "page" : undefined} onClick={() => go("home")}><span class="pin all"><i /><i /><i /></span><span>All games</span></button>
        {games.map(({ pack, skin, content }) => (
          <button key={pack.id} type="button" class={`skin-${skin.id}`} aria-current={game?.pack === pack ? "page" : undefined} onClick={() => go(`game:${pack.id}`)}><span class="pin"><skin.Mark /></span><span>{content.short}</span></button>
        ))}
        <button type="button" class="low" aria-current={at === "games" ? "page" : undefined} onClick={() => go("games")}><span class="pin slot-pin" /><span>My games</span></button>
        <button type="button" aria-current={at === "settings" ? "page" : undefined} onClick={() => go("settings")}><span class="pin set-pin" /><span>Settings</span></button>
      </nav>
      <main key={at}>
        {store.notice && <div class="notice" role="status"><p>{store.notice}</p><button type="button" class="quiet" onClick={() => store.say("")}>Close</button></div>}
        {game && <GamePage key={game.account.id} game={game} more={mapPage(game.pack.id, game.account.id)}><Accounts store={store} state={state} pack={game.pack} account={game.account} connector={connector} /></GamePage>}
        {at === "home" && (games.length ? (
          <Home games={games} day={today.toLocaleDateString("en-GB", { weekday: "long" })} date={today.toLocaleDateString("en-GB", { day: "numeric", month: "long" })} open={(id) => go(`game:${id}`)} />
        ) : (
          <section class="empty">
            <h1>No game slotted in</h1>
            <p>LODEST4R is empty until you add a game.</p>
            <button type="button" onClick={() => go("games")}>Add a game</button>
          </section>
        ))}
        {at === "games" && <Games store={store} state={state} connector={connector} host={host} />}
        {at === "settings" && <SettingsPage store={store} state={state} />}
      </main>
    </div>
  );
}
