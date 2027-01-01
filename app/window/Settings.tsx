import type { Host, Store } from "../core/host";
import { CARDS, type AppState } from "../core/types";
import { version } from "../../package.json";
import { Book, Head } from "../../design/screens/parts";
import type { Game } from "../../design/screens/types";
import type { Connector } from "../ui/connections";
import type { Keeper } from "../core/sync/keeper";
import type { Starts } from "../ui/starts";
import { Switch } from "../ui/parts";
import { Games } from "./Games";
import { About } from "./settings/About";
import { AccountList } from "./settings/Accounts";
import { Keys } from "./settings/Keys";
import { Look, STYLES } from "./settings/Look";
import { OtherApps } from "./settings/OtherApps";
import { OverGame } from "./settings/OverGame";
import { Reminders } from "./settings/Reminders";
import { Starting } from "./settings/Starting";
import { Stories } from "./settings/Stories";
import { YourAccount } from "./settings/YourAccount";
import { YourPhone } from "./settings/YourPhone";
import { YourData } from "./settings/YourData";

/** Every subject says in its own line how it stands, so most questions are answered without opening one. */
export function SettingsPage({ host, store, state, connector, icons, games, manage, wires, starts, keeper }: { host: Host; starts?: Starts; /** The person's own account, where there can be one. */ keeper?: Keeper; store: Store; state: AppState; connector: Connector; icons: (id: string) => string | undefined; games: Game[]; /** Opens a game's account manager. */ manage: (gameId: string) => void; /** Opens a game's connections. */ wires: (gameId: string) => void }) {
  const s = state.settings, r = s.reminders;
  const cards = CARDS.filter((c) => s.cards[c].on).length, kinds = [r.stamina, r.daily, r.ending, r.left, r.away].filter(Boolean).length;
  const n = (many: number, one: string, more: string) => `${many} ${many === 1 ? one : more}`;
  return (
    <div class="settings">
      <Head title="Settings" />
      <Book id="settings" label="Settings" pages={[
        { id: "account", name: "Your account", note: !keeper?.name ? "None yet" : keeper.trouble ? "Waiting for the server" : `Signed in as ${keeper.name}`, leaf: () => <YourAccount host={host} store={store} state={state} keeper={keeper} /> },
        { id: "look", name: "Look", note: STYLES.find(([id]) => id === s.style)?.[1], leaf: () => <Look store={store} state={state} games={games} icons={icons} /> },
        { id: "start", name: "Starting up", note: `Opens on ${games.find((g) => g.content.id === s.start)?.content.short ?? "the start page"}`, leaf: () => <Starting host={host} store={store} state={state} games={games} /> },
        { id: "over", name: "Over the game", note: [s.bar && "The bar", cards && n(cards, "card", "cards")].filter(Boolean).join(" and ") || "Nothing", leaf: () => <OverGame store={store} state={state} games={games} /> },
        { id: "keys", name: "Shortcuts", note: `${s.hotkeys.deck} for the full view`, leaf: () => <Keys host={host} store={store} state={state} /> },
        { id: "stories", name: "Story and guides", note: `${s.hotkeys.voice} reads aloud, ${s.hotkeys.find} looks things up`, leaf: () => <Stories host={host} store={store} state={state} games={games} /> },
        { id: "remind", name: "Reminders", note: !r.on ? "Off" : `For ${n(kinds, "thing", "things")}${r.quiet ? `, quiet from ${r.quiet.from}:00 to ${r.quiet.to}:00` : ""}`, leaf: () => <Reminders host={host} store={store} state={state} games={games} /> },
        { id: "games", name: "Games", note: `${n(games.length, "game", "games")} on`, leaf: () => <>
          <h2>Games</h2>
          <Games store={store} state={state} connector={connector} icons={icons} games={games} starts={starts} />
          {host.newestGame && <section><h2>Updates of your games</h2><ul class="rows"><li><span>Tell me before I start a game that needs an update<small>Asks the makers a few times a day which version is the newest, without a login. Not every game can be asked</small></span><Switch id="versions-on" on={s.versions} label="Tell me before I start a game that needs an update" onChange={(versions) => store.do({ do: "settings", change: { versions } })} /></li></ul></section>}
        </> },
        { id: "accounts", name: "Game accounts", note: n(state.accounts.filter((a) => state.packs[a.packId]?.enabled).length, "account", "accounts"), leaf: () => <AccountList store={store} state={state} connector={connector} games={games} manage={manage} /> },
        { id: "phone", name: "Your phone", note: s.phone ? "On" : "Off", leaf: () => <YourPhone host={host} store={store} state={state} keeper={keeper} /> },
        { id: "apps", name: "Other apps", note: !s.link ? "Shut out" : state.grants.length ? n(state.grants.length, "may read along", "may read along") : "None yet", leaf: () => <OtherApps store={store} state={state} /> },
        { id: "backup", name: "Your data", note: keeper?.name ? "Here and in your account" : "On this computer only", leaf: () => <YourData host={host} store={store} state={state} games={games} wires={wires} keeper={keeper} /> },
        { id: "about", name: "About", note: `Version ${version}`, leaf: () => <About host={host} store={store} /> },
      ]} />
    </div>
  );
}
