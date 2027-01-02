import type { Host, Store } from "../core/host";
import type { AppState } from "../core/types";
import type { Game } from "../../design/screens/types";
import { Wheel } from "../../design/screens/Wheel";
import type { Connector } from "../ui/connections";
import type { Keeper } from "../core/sync/keeper";
import type { Renew } from "./SignBackIn";
import type { Starts } from "../ui/starts";
import type { Updates } from "../ui/update";
import { Switch } from "../ui/parts";
import { Games } from "./Games";
import { About } from "./settings/About";
import { GameLogins } from "./settings/GameLogins";
import { Keys } from "./settings/Keys";
import { Look } from "./settings/Look";
import { OtherApps } from "./settings/OtherApps";
import { OverGame } from "./settings/OverGame";
import { Reminders } from "./settings/Reminders";
import { Starting } from "./settings/Starting";
import { Stories } from "./settings/Stories";
import { YourAccount } from "./settings/YourAccount";
import { YourPhone } from "./settings/YourPhone";
import { YourData } from "./settings/YourData";

/** One subject after the other along the edge of a great ring: the person's own things, the window, the game, and the rest. */
export function SettingsPage({ host, store, state, connector, icons, games, manage, wires, starts, keeper, toAccount, updates, ...renew }: Renew & { updates?: Updates; /** Goes to the page for the person's own account. */ toAccount: () => void; host: Host; starts?: Starts; /** The person's own account, where there can be one. */ keeper?: Keeper; store: Store; state: AppState; connector: Connector; icons: (id: string) => string | undefined; games: Game[]; /** Opens a game's account manager. */ manage: (gameId: string) => void; /** Opens a game's connections. */ wires: (gameId: string) => void }) {
  const all = { host, store, state, games };
  return (
    <div class="settings">
      <Wheel id="settings" title="Settings" pages={[
        { id: "account", name: "Your account", own: true, leaf: () => <YourAccount host={host} store={store} state={state} keeper={keeper} /> },
        { id: "phone", name: "Your phone", leaf: () => <YourPhone host={host} store={store} state={state} keeper={keeper} /> },
        { id: "logins", name: "Game logins", leaf: () => <GameLogins {...{ host, store, state, connector, keeper, games, wires, toAccount }} {...renew} /> },
        { id: "backup", name: "Your data", leaf: () => <YourData {...all} wires={wires} keeper={keeper} /> },
        { id: "look", name: "Look", apart: true, leaf: () => <Look store={store} state={state} games={games} icons={icons} /> },
        { id: "start", name: "Starting up", leaf: () => <Starting {...all} /> },
        { id: "over", name: "Over the game", apart: true, leaf: () => <OverGame store={store} state={state} games={games} /> },
        { id: "keys", name: "Shortcuts", leaf: () => <Keys host={host} store={store} state={state} /> },
        { id: "stories", name: "Story and guides", leaf: () => <Stories {...all} /> },
        { id: "remind", name: "Reminders", leaf: () => <Reminders {...all} /> },
        { id: "games", name: "Games", apart: true, leaf: () => <>
          <Games store={store} state={state} connector={connector} icons={icons} games={games} starts={starts} manage={manage} wires={wires} />
          {host.newestGame && <section><h2>Updates of your games</h2><ul class="rows"><li><span>Tell me before I start a game that needs an update<small>Asks the makers a few times a day which version is the newest, without a login. Not every game can be asked</small></span><Switch id="versions-on" on={state.settings.versions} label="Tell me before I start a game that needs an update" onChange={(versions) => store.do({ do: "settings", change: { versions } })} /></li></ul></section>}
        </> },
        { id: "apps", name: "Other apps", leaf: () => <OtherApps store={store} state={state} /> },
        { id: "about", name: "About", own: true, leaf: () => <About host={host} store={store} updates={updates} /> },
      ]} />
    </div>
  );
}
