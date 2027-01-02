import { useEffect, useMemo, useState } from "preact/hooks";
import { Frame, type Spot } from "../../design/screens/Frame";
import { Launch } from "../../design/screens/Launch";
import { GamePage } from "../../design/screens/GamePage";
import { Home } from "../../design/screens/Home";
import { Calendar } from "../../design/screens/whole/Calendar";
import { Find } from "../../design/screens/whole/Find";
import { Journal } from "../../design/screens/whole/Journal";
import { Route } from "../../design/screens/whole/Route";
import { Savings } from "../../design/screens/whole/Savings";
import { Sky } from "../../design/screens/whole/Sky";
import { PictureLoader } from "../../design/screens/Picture";
import { move } from "../../design/screens/move";
import { enter, keep } from "../../design/screens/parts";
import { Ground } from "../../design/screens/Ground";
import { ToolsHere } from "../../design/screens/Prints";
import { toSay } from "../core/reminders";
import { viewForApp } from "../core/state";
import type { Host, Store } from "../core/host";
import type { Account } from "../core/types";
import { MapPage } from "../map/MapPage";
import { mapFor } from "../map/source";
import { keeperFor, useKeeper } from "../ui/account";
import { Logins, type SignIn } from "../ui/logins";
import { SignBackIn } from "./SignBackIn";
import { available } from "../ui/catalog";
import { Connector } from "../ui/connections";
import { Everything } from "../ui/everything";
import { dress, openGames, solid, wear } from "../ui/games";
import { Content } from "../ui/live";
import { useNow, useStore } from "../ui/hooks";
import { loadOwn, loadPicture, usePictures } from "../ui/pictures";
import { awayView } from "../ui/plus";
import { Photos } from "../ui/photos";
import { Playing } from "../ui/playing";
import { Starts } from "../ui/starts";
import { Lists } from "../ui/lists";
import { Teams } from "../ui/teams";
import type { Advisor } from "../ui/advisor";
import { toolsFor } from "../ui/tools";
import { Updates } from "../ui/update";
import { useUpkeep } from "../ui/upkeep";
import { wholeOf } from "../ui/whole";
import { Accounts } from "./Accounts";
import { ALL, Connections, listOf, Offer } from "./Connections";
import { saidAfter, TurnOn, WhichDialog, whoOf } from "./Everything";
import { SettingsPage } from "./Settings";
import { toSignIn } from "./settings/YourAccount";
import { useDoor } from "./door";
import { Start } from "./Start";
import { UpdateLine } from "./Update";

/** Where it is remembered that somebody would rather not switch everything on. */
const LATER = "later/all/home";
/** The pages of all games together. */
const WHOLE = [{ id: "home", name: "Now" }, { id: "calendar", name: "Calendar" }, { id: "savings", name: "Savings" }, { id: "journal", name: "Journal" }, { id: "sky", name: "Sky" }];
/** What of the app itself the search finds. */
const FINDS = [...WHOLE.map((w) => ({ ...w, ...(w.id === "home" && { name: "All games", what: "Start page", icon: "sky" }) })), { id: "route", name: "I have 20 minutes", what: "What to do in the time you have" }, { id: "settings", name: "Settings", what: "LODEST4R" },
  ...[["account", "Your account: the same on every computer"], ["logins", "Game logins: sign back in by itself, check in while the computer is off"], ["look", "Look, colours, movement and size"], ["start", "Starting up: opening page, start with Windows"], ["over", "Over the game: overlay, bar and cards"], ["keys", "Shortcuts"], ["remind", "Reminders and quiet hours"], ["games", "Games and their accounts: add, remove, how they start"], ["phone", "Your phone: LODEST4R beside the game"], ["apps", "Other apps"], ["backup", "Your data and backup"], ["about", "About, version and rights"]].map(([id, name]) => ({ id: "settings", name: name!, what: "Settings", opens: [["settings", id!]] as [string, string][] }))];

export function App({ store, host, advisor }: { store: Store; host: Host; /** Works the teams out. */ advisor: Advisor }) {
  const state = useStore(store);
  const now = useNow(true);
  const [spot, setSpot] = useState<Spot | null>(null);
  const [finding, find] = useState(false);
  const [asking, ask] = useState(false);
  // What two devices said differently is told once, and then waits under Your account.
  const [seen, see] = useState(0), clashes = state.clashes?.length ?? 0;
  const [later, leave] = useState(() => localStorage.getItem(LATER) !== null);
  // Going to somewhere on the page that is open already has to open it anew.
  const [jump, again] = useState(0);
  useEffect(() => solid(state.settings.solid), [state.settings.solid]);
  // Before anything is drawn, because the opening asks for it.
  useMemo(() => wear(state.settings), [state.settings.motion, state.settings.size]);
  const { app: size } = state.settings.size;
  useEffect(() => void host.zoom?.(size / 100).catch(() => { /* Everything stays as large as it was. */ }), [host, size]);
  useEffect(() => {
    const key = (e: KeyboardEvent) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") { e.preventDefault(); if (!document.querySelector("dialog[open]")) find(true); } };
    addEventListener("keydown", key);
    return () => removeEventListener("keydown", key);
  }, []);
  const go = (to: Spot) => { if (store.notice) store.say(""); setSpot(to); };

  useUpkeep(store, state);

  const starts = useMemo(() => new Starts(store, host), [store, host]);
  const photos = useMemo(() => new Photos(store, host), [store, host]);
  const connector = useMemo(() => new Connector(store, host), [store, host]);
  const everything = useMemo(() => new Everything(connector, store, host), [connector, store, host]);
  useEffect(() => {
    void connector.tick();
    const t = setInterval(() => void connector.tick(), 60_000);
    return () => clearInterval(t);
  }, [connector]);

  // Remembers when somebody last looked at this window, to tell them what happened since. Only while it is really being used.
  useEffect(() => {
    const note = () => void store.do({ do: "visit" }), look = () => { if (!document.hidden && document.hasFocus()) note(); };
    look();
    const t = setInterval(look, 5 * 60_000);
    // Leaving the window is the last moment it was looked at.
    addEventListener("focus", note);
    addEventListener("blur", note);
    return () => { clearInterval(t); removeEventListener("focus", note); removeEventListener("blur", note); };
  }, [store]);

  // A game that is opened is listened to at once, if the person switched that on and Windows was told so.
  useEffect(() => {
    host.onOpen?.((titles) => { starts.opened(titles); void connector.opened(titles); });
    host.onTray?.((id) => void starts.start(id));
    void connector.prepare();
  }, [host, connector, starts]);

  // Where the games are, and whether one of them has an update waiting. Coming back to this window looks again, because something may have been installed meanwhile.
  const here = Object.keys(state.packs).filter((id) => state.packs[id]!.enabled).join();
  const { versions } = state.settings;
  useEffect(() => {
    let last = 0;
    const look = () => { if (Date.now() - last < 60_000) return; last = Date.now(); void starts.look(here ? here.split(",") : []).then(() => starts.check()); };
    look();
    addEventListener("focus", look);
    const t = setInterval(() => void starts.check(), 30 * 60_000);
    return () => { removeEventListener("focus", look); clearInterval(t); };
  }, [starts, here, versions]);

  // Which game is in front is asked a few times a minute, and only the name of the window is looked at.
  useEffect(() => {
    const playing = new Playing(store, host, connector);
    void playing.tick();
    const t = setInterval(() => void playing.tick(), 20_000);
    return () => clearInterval(t);
  }, [store, host, connector]);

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

  // Approved apps get a fresh copy of what they may read, and of which games they may start, whenever something changes.
  useEffect(() => {
    const on = state.settings.link;
    const views = on ? Object.fromEntries(state.grants.map((g) => [g.keyHash, JSON.stringify(viewForApp(state, g.id))])) : {};
    const starts = on ? Object.fromEntries(state.grants.filter((g) => g.mayStart).map((g) => [g.keyHash, g.packIds.filter((id) => state.packs[id]?.enabled)])) : {};
    void host.setLink(on, views, starts).catch((e: Error) => store.say(e.message));
  }, [host, store, state]);

  // What the LODEST4R server knows: the copy on this PC at once, and whatever is new since then. Looked at once a minute, asked about once an hour.
  const content = useMemo(() => new Content(store, host), [store, host]);
  const { server } = state.settings;
  useEffect(() => content.open(), [content]);
  useEffect(() => {
    void content.tick();
    const t = setInterval(() => void content.tick(), 60_000);
    return () => clearInterval(t);
  }, [content, here, server]);

  // Newer versions of LODEST4R itself. Never while a game is open.
  const updates = useMemo(() => new Updates(store, host), [store, host]);
  useEffect(() => {
    void updates.begin();
    const look = () => void updates.tick(starts.playing);
    // The games' windows are looked for first.
    const first = setTimeout(look, 8_000), t = setInterval(look, 60_000);
    return () => { clearTimeout(first); clearInterval(t); };
  }, [updates, starts]);

  useDoor(store, host, state);
  // The person's own account, if they made one. Without it nothing is asked and nothing is sent.
  const keeper = useMemo(() => keeperFor(store, host), [store, host]);
  useKeeper(keeper);
  // Gets new logins by itself, and takes them along to the person's other computers.
  const logins = useMemo(() => new Logins(store, host, connector, keeper), [store, host, connector, keeper]);
  const [renewing, renew] = useState<SignIn | null>(null);

  const shown = Object.keys(state.packs).filter((id) => state.packs[id]!.enabled);
  // Before there is a game, and where games are added, every game shows its icon.
  const pictures = usePictures(shown.length && spot?.page !== "settings" ? shown : available.map((p) => p.id), state.settings.pictures);
  // Going from page to page changes none of this, and working it out for every game takes longer than a picture on the screen may.
  const { turn } = store;
  const teams = useMemo(() => new Teams(store, host, advisor), [store, host, advisor]), lists = useMemo(() => new Lists(store, host), [store, host]);
  const games = useMemo(() => openGames(store, state, now, pictures, starts, teams, lists).map((g) => ({ ...g, map: Boolean(mapFor(g.pack.id)) })), [store, state, now, pictures, starts, teams, lists, turn]);
  const icons = (id: string) => games.find((g) => g.pack.id === id)?.content.signs?.game ?? pictures(id)?.signs?.game;
  // With one game there is nothing to choose, so the app opens right on it.
  const first = games.length === 1 ? games[0] : games.find((g) => g.pack.id === state.settings.start);
  const start: Spot = first ? { game: first.pack.id, page: "today" } : { page: "home" };
  const wanted = spot ?? start;
  const game = games.find((g) => g.pack.id === wanted.game);
  const at: Spot = game || !wanted.game ? wanted : start;
  const own = at.page === "settings" || at.page === "connections";
  const look = dress(state, game);
  const today = new Date(now);
  const source = game && mapFor(game.pack.id);
  const tools = useMemo(() => toolsFor(host, store, game?.pack.id), [host, store, game?.pack.id]);
  const whole = useMemo(() => wholeOf(store, host, state, games, now, pictures, photos), [store, host, state, games, now, pictures, photos, turn]);
  // The page of connections, opened at the leaf for all games or at the list of one of them.
  const wires = (id: string, leaf: string) => {
    const key = `${id}/connections`;
    if (at.page === "connections" && game?.pack.id === id) return enter(key, leaf);
    keep(key, leaf);
    move(() => go({ game: id, page: "connections" }));
  };
  const toAccount = () => { keep("settings", "account"); again(jump + 1); go({ page: "settings" }); };
  const press = { everything, games, turnOn: () => ask(true), renew: (account: Account, id: string) => { const s = logins.signIns().find((s) => s.uses.some((x) => x.account.id === account.id && x.id === id)); return s?.plan.again && host.renewing && (!s.again || s.again.over) ? () => renew(s) : undefined; }, show: (id: string, page?: string) => (page ? move(() => go({ game: id, page })) : wires(id, listOf(connector, games.find((g) => g.pack.id === id)!.pack))) };
  const parts = game && { store, state, connector, host, pack: game.pack, account: game.account, ...press };
  return (
    <PictureLoader.Provider value={state.settings.pictures ? loadPicture : loadOwn}><ToolsHere.Provider value={tools}>
      <Frame games={games} at={at} go={go} whole={games.length ? WHOLE : []} find={games.length ? () => find(true) : undefined} look={look.class} style={look["data-style"]} settings opening={state.settings.opening}
        end={game && <Launch game={game} as="line" />}
        mine={[...(game?.content.helper ? [{ id: "manager", name: "Account manager" }] : []), ...(game?.pack.connections.length ? [{ id: "connections", name: "Connections" }] : [])]}
        account={parts && <Accounts store={store} state={state} pack={parts.pack} account={parts.account} connector={connector} manage={game.content.helper ? () => go({ game: game.pack.id, page: "manager" }) : undefined} />}>
        {store.notice && <div class="notice" role="status"><p>{store.notice}</p><button type="button" class="quiet" onClick={() => store.say("")}>Close</button></div>}
        {!store.notice && at.page !== "settings" && <UpdateLine updates={updates} about={() => { keep("settings", "about"); again(jump + 1); go({ page: "settings" }); }} />}
        {finding && <Find games={games} own={FINDS} close={() => find(false)} open={(f) => move(() => { for (const [k, v] of f.opens ?? []) keep(k, v); again(jump + 1); go({ game: f.game?.content.id, page: f.page }); })} />}
        {renewing && <SignBackIn s={renewing} logins={logins} host={host} store={store} close={() => renew(null)} />}
        {connector.choice && !everything.going && <WhichDialog c={connector.choice} connector={connector} />}
        {asking && <TurnOn {...{ state, connector, everything, games }} close={() => ask(false)} begin={(groups) => {
          ask(false);
          wires(game?.pack.id ?? games[0]!.pack.id, ALL);
          // Whoever watches it sees it there.
          void everything.start(groups).then(() => everything.watched || store.say(saidAfter(everything.view(whoOf(games)))), (e: Error) => store.say(e.message));
        }} />}
        {game && parts && at.page === "connections" && <div class={`game-page skin-${game.skin.id}`}><Ground game={game} place="connections" /><Connections key={parts.account.id} {...parts} /></div>}
        {game && parts && !own && (
          <GamePage key={`${game.account.id} ${jump}`} game={game} page={at.page} go={(page) => go({ game: game.pack.id, page })}
            map={source && (() => <MapPage store={store} state={state} accountId={game.account.id} source={source} regions={game.pack.collection?.regions} />)}
            offer={<Offer key={`${game.account.id} ${at.page}`} page={at.page} all={() => go({ game: game.pack.id, page: "connections" })} {...parts} />} />
        )}
        {at.page === "home" && (games.length ? (
          <Home games={games} day={today.toLocaleDateString("en-GB", { weekday: "long" })} date={today.toLocaleDateString("en-GB", { day: "numeric", month: "long" })} open={(id, page = "today") => go({ game: id, page })} away={awayView(state, games, now, pictures)} read={() => void store.do({ do: "caughtUp" })} route={{ open: () => go({ page: "route" }), going: Boolean(state.route && !state.route.ended) }}
            hint={clashes > seen ? { text: clashes === 1 ? "Two of your devices said something different." : `Two of your devices said ${clashes} things differently.`, name: "Choose what counts", go: toAccount, later: () => see(clashes) } : later || everything.going || Object.keys(state.connections).length > 0 ? undefined : { text: "Sign in to your accounts, and all your games fill themselves in.", name: "Turn everything on…", go: press.turnOn, later: () => { localStorage.setItem(LATER, "1"); leave(true); } }} />
        ) : (
          <Start store={store} state={state} icons={icons} own={() => { keep("settings", "games"); go({ page: "settings" }); }} signIn={keeper && !keeper.name ? () => { toSignIn(); toAccount(); } : undefined} />
        ))}
        {games.length > 0 && at.page === "route" && <Route games={games} route={whole.route} back={() => go({ page: "home" })} />}
        {games.length > 0 && at.page === "calendar" && <Calendar view={whole.calendar()} />}
        {games.length > 0 && at.page === "savings" && <Savings views={whole.savings()} typeLog={whole.typeLog} offer={(id) => { const g = games.find((x) => x.pack.id === id)!; return <Offer key={g.account.id} page="savings" all={() => go({ game: id, page: "connections" })} {...press} store={store} state={state} connector={connector} host={host} pack={g.pack} account={g.account} />; }} />}
        {games.length > 0 && at.page === "journal" && <Journal games={games} view={whole.journal()} whole={whole} {...(host.speaker && { book: { read: host.speaker.story, drop: host.speaker.drop, keys: state.settings.hotkeys.voice } })} />}
        {games.length > 0 && at.page === "sky" && <Sky parts={whole.sky()} savePicture={whole.savePicture} wallpaper={whole.wallpaper} />}
        {at.page === "settings" && <SettingsPage key={jump} updates={updates} starts={starts} keeper={keeper} logins={logins} renew={renew} toAccount={toAccount} host={host} store={store} state={state} connector={connector} icons={icons} games={games} manage={(id) => go({ game: id, page: "manager" })} wires={(id) => move(() => go({ game: id, page: "connections" }))} />}
      </Frame>
    </ToolsHere.Provider></PictureLoader.Provider>
  );
}
