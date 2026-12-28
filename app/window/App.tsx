import { useEffect, useMemo, useState } from "preact/hooks";
import { Frame, type Spot } from "../../design/screens/Frame";
import { GamePage } from "../../design/screens/GamePage";
import { Home } from "../../design/screens/Home";
import { PictureLoader } from "../../design/screens/Picture";
import { keep } from "../../design/screens/parts";
import { ToolsHere } from "../../design/screens/Prints";
import { toSay } from "../core/reminders";
import { viewForApp } from "../core/state";
import type { Host, Store } from "../core/host";
import { MapPage } from "../map/MapPage";
import { mapFor } from "../map/source";
import { available, bundledLeaks, updateFor } from "../ui/catalog";
import { Connector } from "../ui/connections";
import { dress, openGames } from "../ui/games";
import { useNow, useStore } from "../ui/hooks";
import { loadOwn, loadPicture, usePictures } from "../ui/pictures";
import { toolsFor } from "../ui/tools";
import { Accounts } from "./Accounts";
import { Connections, Offer } from "./Connections";
import { SettingsPage } from "./Settings";
import { Start } from "./Start";

export function App({ store, host }: { store: Store; host: Host }) {
  const state = useStore(store);
  const now = useNow(true);
  const [spot, setSpot] = useState<Spot | null>(null);
  const go = (to: Spot) => { if (store.notice) store.say(""); setSpot(to); };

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

  // Looked at once a minute, also while the window is closed to the tray.
  useEffect(() => {
    const look = async () => {
      const { messages, said } = toSay(store.state, Date.now());
      if (JSON.stringify(said) === JSON.stringify(store.state.told ?? [])) return;
      await store.do({ do: "told", keys: said });
      for (const m of messages) await host.remind(m.title, m.text).catch((e: Error) => store.say(`The reminder couldn't be shown. ${e.message}`));
    };
    void look();
    const t = setInterval(() => void look(), 60_000);
    return () => clearInterval(t);
  }, [store, host]);

  const titles = Object.values(state.packs).filter((p) => p.enabled).flatMap((p) => p.pack.windowTitles).join("\n");
  const { onDesktop } = state.settings;
  useEffect(() => void host.setTitles(titles ? titles.split("\n") : [], onDesktop && titles !== ""), [host, titles, onDesktop]);
  // Once a game comes to the front, its page stands ready here, for a second monitor. Never while somebody is using this window.
  useEffect(() => host.onGame?.((title) => {
    const pack = title && Object.values(store.state.packs).find((p) => p.enabled && p.pack.windowTitles.includes(title))?.pack;
    if (pack) setSpot((s) => (s?.game === pack.id || s?.page === "settings" || document.hasFocus() ? s : { game: pack.id, page: "today" }));
  }), [host, store]);
  const keys = JSON.stringify(state.settings.hotkeys);
  useEffect(() => void host.setHotkeys(JSON.parse(keys)).catch((e: Error) => store.say(e.message)), [host, store, keys]);

  // Approved apps get a fresh copy of what they may read whenever something changes.
  useEffect(() => void host.setLink(state.settings.link, state.settings.link ? Object.fromEntries(state.grants.map((g) => [g.keyHash, JSON.stringify(viewForApp(state, g.id))])) : {}).catch((e: Error) => store.say(e.message)), [host, store, state]);

  const shown = Object.keys(state.packs).filter((id) => state.packs[id]!.enabled);
  // Before there is a game, and where games are added, every game shows its icon.
  const pictures = usePictures(shown.length && spot?.page !== "settings" ? shown : available.map((p) => p.id), state.settings.pictures);
  const games = openGames(store, state, now, pictures).map((g) => ({ ...g, map: Boolean(mapFor(g.pack.id)) }));
  const icons = (id: string) => games.find((g) => g.pack.id === id)?.content.signs?.game ?? pictures(id)?.signs?.game;
  // With one game there is nothing to choose, so the app opens right on it.
  const start: Spot = games.length === 1 ? { game: games[0]!.pack.id, page: "today" } : { page: "home" };
  const wanted = spot ?? start;
  const game = games.find((g) => g.pack.id === wanted.game);
  const at: Spot = game || !wanted.game ? wanted : start;
  const own = at.page === "settings" || at.page === "connections";
  const look = dress(state, game);
  const today = new Date(now);
  const source = game && mapFor(game.pack.id);
  const tools = useMemo(() => toolsFor(host, store, game?.pack.id), [host, store, game?.pack.id]);
  const parts = game && { store, state, connector, host, pack: game.pack, account: game.account };
  return (
    <PictureLoader.Provider value={state.settings.pictures ? loadPicture : loadOwn}><ToolsHere.Provider value={tools}>
      <Frame games={games} at={at} go={go} look={look.class} style={look["data-style"]} settings
        mine={game?.pack.connections.length ? [{ id: "connections", name: "Connections" }] : []}
        account={parts && <Accounts store={store} state={state} pack={parts.pack} account={parts.account} connector={connector} />}>
        {store.notice && <div class="notice" role="status"><p>{store.notice}</p><button type="button" class="quiet" onClick={() => store.say("")}>Close</button></div>}
        {parts && at.page === "connections" && <Connections key={parts.account.id} {...parts} />}
        {game && parts && !own && (
          <GamePage key={game.account.id} game={game} page={at.page} go={(page) => go({ game: game.pack.id, page })}
            map={source && (() => <MapPage store={store} state={state} accountId={game.account.id} source={source} />)}
            offer={<Offer page={at.page} all={() => go({ game: game.pack.id, page: "connections" })} {...parts} />} />
        )}
        {at.page === "home" && (games.length ? (
          <Home games={games} day={today.toLocaleDateString("en-GB", { weekday: "long" })} date={today.toLocaleDateString("en-GB", { day: "numeric", month: "long" })} open={(id, page = "today") => go({ game: id, page })} />
        ) : (
          <Start store={store} state={state} icons={icons} own={() => { keep("settings", "games"); go({ page: "settings" }); }} />
        ))}
        {at.page === "settings" && <SettingsPage host={host} store={store} state={state} connector={connector} icons={icons} games={games} />}
      </Frame>
    </ToolsHere.Provider></PictureLoader.Provider>
  );
}
