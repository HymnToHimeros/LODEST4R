import type { ComponentChildren } from "preact";
import { useEffect, useMemo, useRef, useState } from "preact/hooks";
import { Find } from "../../design/screens/whole/Find";
import { Calendar } from "../../design/screens/whole/Calendar";
import { Journal } from "../../design/screens/whole/Journal";
import { Route } from "../../design/screens/whole/Route";
import { Savings } from "../../design/screens/whole/Savings";
import { Frame, type Spot } from "../../design/screens/Frame";
import { GamePage } from "../../design/screens/GamePage";
import { Home } from "../../design/screens/Home";
import { Star } from "../../design/screens/Orbit";
import { PictureLoader } from "../../design/screens/Picture";
import { ToolsHere } from "../../design/screens/Prints";
import { move } from "../../design/screens/move";
import { keep } from "../../design/screens/parts";
import type { Host, Store } from "../core/host";
import type { AppState } from "../core/types";
import { MapPage } from "../map/MapPage";
import { mapFor } from "../map/source";
import type { Advisor } from "../ui/advisor";
import { dress, openGames, solid, wear } from "../ui/games";
import { useNow, useStore } from "../ui/hooks";
import { loadOwn, loadPicture, usePictures } from "../ui/pictures";
import { Photos } from "../ui/photos";
import { awayView } from "../ui/plus";
import { Lists } from "../ui/lists";
import { Teams } from "../ui/teams";
import { wholeOf } from "../ui/whole";

const WHOLE = [{ id: "home", name: "Now" }, { id: "calendar", name: "Calendar" }, { id: "savings", name: "Savings" }, { id: "journal", name: "Journal" }];
const FINDS = [...WHOLE.map((w) => ({ ...w, ...(w.id === "home" && { name: "All games", what: "Start page", icon: "sky" }) })), { id: "route", name: "I have 20 minutes", what: "What to do in the time you have" }];
const SETTINGS = { id: "settings", name: "Your account", what: "This phone and your other devices" };
/** Whoever has just touched the phone is reading, so the page stays. */
const READING = 20_000;

/** The same pages as on the PC, held in one hand. */
export function Pages({ store, host, advisor, title = null, lost, settings, hint }: {
  store: Store; host: Host;
  /** Works the teams out. */
  advisor?: Advisor;
  /** The title of the game in front on the PC. Its page then opens by itself. */
  title?: string | null;
  /** What is wrong right now, in a strip at the bottom. */
  lost?: string;
  /** A page about this phone. Without one there is no way to it. */
  settings?: () => ComponentChildren;
  /** One thing worth knowing, on the start page. Pressing it leads to the page about this phone. */
  hint?: { text: string; name: string; later: () => void };
}) {
  const state = useStore(store);
  const now = useNow(true);
  const [spot, setSpot] = useState<Spot | null>(null);
  const [finding, find] = useState(false);
  const [jump, again] = useState(0);
  const touched = useRef(0);
  useEffect(() => {
    const touch = () => { touched.current = Date.now(); };
    addEventListener("pointerdown", touch, true);
    addEventListener("scroll", touch, true);
    return () => { removeEventListener("pointerdown", touch, true); removeEventListener("scroll", touch, true); };
  }, []);

  useEffect(() => solid(state.settings.solid), [state.settings.solid]);
  useMemo(() => wear(state.settings), [state.settings.motion, state.settings.size]);
  const shown = Object.keys(state.packs).filter((id) => state.packs[id]!.enabled);
  const pictures = usePictures(shown, state.settings.pictures);
  const { turn } = store;
  const teams = useMemo(() => advisor && new Teams(store, host, advisor), [store, host, advisor]), lists = useMemo(() => new Lists(store, host), [store, host]);
  const games = useMemo(() => openGames(store, state, now, pictures, undefined, teams, lists).map((g) => ({ ...g, map: Boolean(mapFor(g.pack.id)) })), [store, state, now, pictures, teams, lists, turn]);
  const playing = title ? games.find((g) => g.pack.windowTitles.includes(title))?.pack.id : undefined;
  useEffect(() => {
    if (playing && Date.now() - touched.current > READING && !document.querySelector("dialog[open]")) move(() => setSpot((s) => (s?.game === playing ? s : { game: playing, page: "today" })));
  }, [playing]);

  const photos = useMemo(() => new Photos(store, host), [store, host]);
  const whole = useMemo(() => wholeOf(store, host, state, games, now, pictures, photos), [store, host, state, games, now, pictures, photos, turn]);
  const go = (to: Spot) => { if (store.notice) store.say(""); setSpot(to); };
  const wanted: Spot = spot ?? (games.length === 1 ? { game: games[0]!.pack.id, page: "today" } : { page: "home" });
  const game = games.find((g) => g.pack.id === wanted.game);
  const at: Spot = game || !wanted.game ? wanted : { page: "home" };
  const look = dress(state, game);
  const source = game && mapFor(game.pack.id);
  const today = new Date(now);
  return (
    <PictureLoader.Provider value={state.settings.pictures ? loadPicture : loadOwn}><ToolsHere.Provider value={{ copy: host.copy, openPage: (url) => void host.openPage(url) }}>
      <Frame games={games} at={at} go={go} whole={WHOLE} find={() => find(true)} look={look.class} style={look["data-style"]} settings prefs={Boolean(settings)} opening={false}
        mine={game?.content.helper ? [{ id: "manager", name: "Account manager" }] : []}>
        {lost && <p class="lost" role="status">{lost}</p>}
        {store.notice && <div class="notice" role="status"><p>{store.notice}</p><button type="button" class="quiet" onClick={() => store.say("")}>Close</button></div>}
        {finding && <Find games={games} own={settings ? [...FINDS, SETTINGS] : FINDS} close={() => find(false)} open={(f) => move(() => { for (const [k, v] of f.opens ?? []) keep(k, v); again(jump + 1); go({ game: f.game?.content.id, page: f.page }); })} />}
        {game && (
          <GamePage key={`${game.account.id} ${jump}`} game={game} page={at.page} go={(page) => go({ game: game.pack.id, page })}
            map={source && (() => <MapPage store={store} state={state} accountId={game.account.id} source={source} regions={game.pack.collection?.regions} counts={false} autos={false} />)} />
        )}
        {at.page === "home" && <Home games={games} day={today.toLocaleDateString("en-GB", { weekday: "long" })} date={today.toLocaleDateString("en-GB", { day: "numeric", month: "long" })} open={(id, page = "today") => go({ game: id, page })} away={awayView(state, games, now, pictures)} read={() => void store.do({ do: "caughtUp" })} route={{ open: () => go({ page: "route" }), going: Boolean(state.route && !state.route.ended) }} hint={hint && { ...hint, go: () => go({ page: "settings" }) }} />}
        {at.page === "route" && <Route games={games} route={whole.route} back={() => go({ page: "home" })} />}
        {at.page === "calendar" && <Calendar view={whole.calendar()} />}
        {at.page === "savings" && <Savings views={whole.savings()} typeLog={whole.typeLog} offer={() => null} />}
        {at.page === "journal" && <Journal games={games} view={whole.journal()} whole={whole} />}
        {at.page === "settings" && settings?.()}
      </Frame>
    </ToolsHere.Provider></PictureLoader.Provider>
  );
}

/** A calm page of its own, while there are no games to show. */
export function Door({ title, text, state, busy, children }: { title: string; text?: string; state: AppState; busy?: boolean; children?: ComponentChildren }) {
  const look = dress(state);
  return <div class={`app alone phone-door ${look.class}`} data-style={look["data-style"]}><main aria-busy={busy}><Star /><h1>{title}</h1>{text && <p role="status">{text}</p>}{children}</main></div>;
}
