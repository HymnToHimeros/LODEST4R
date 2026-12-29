import { useState } from "preact/hooks";
import type { Host, Store } from "../core/host";
import { helpNow, offsetOf } from "../core/flow";
import { backupText } from "../core/state";
import { CARDS, SCOPES, type Account, type AppState, type GamePack, type CardId, type LinkScope, type StyleId } from "../core/types";
import { version } from "../../package.json";
import { plain, skinFor } from "../../design/skins";
import { Limb } from "../../design/screens/Orbit";
import { Picture } from "../../design/screens/Picture";
import { Book, Head } from "../../design/screens/parts";
import type { Game } from "../../design/screens/types";
import type { Connector } from "../ui/connections";
import type { Starts } from "../ui/starts";
import { Dialog, Switch } from "../ui/parts";
import { EditAccount, nameOf } from "./Accounts";
import { solid } from "../ui/games";
import { Games } from "./Games";

export const STYLES: [StyleId, string][] = [["own", "Each game's own"], ["midnight", "Midnight"], ["porcelain", "Porcelain"], ["emerald", "Emerald"]];
export const CARD_NAMES: Record<CardId, string> = { stamina: "Stamina", resets: "Resets", checklist: "Checklist", pulls: "Pulls", print: "Blueprint" };
const KEYS = [["deck", "Full-screen view"], ["overlay", "Show or hide the overlay"], ["move", "Move the cards"], ["map", "Exploration map"], ["desk", "Guide and blueprints"]] as const;

export function SettingsPage({ host, store, state, connector, icons, games, manage, starts }: { host: Host; starts?: Starts; store: Store; state: AppState; connector: Connector; icons: (id: string) => string | undefined; games: Game[]; /** Opens a game's account manager. */ manage: (gameId: string) => void }) {
  const [backup, setBackup] = useState(false);
  const s = state.settings;
  return (
    <>
      <Head title="Settings" />
      <Book id="settings" label="Settings" pages={[
        { id: "look", name: "Look", leaf: () => <>
          <section>
            <h2>Look</h2>
            <div class="styles" role="radiogroup" aria-label="Look">
              {STYLES.map(([id, name]) => <button type="button" role="radio" aria-checked={s.style === id} key={id} class="look" data-style={id === "own" ? "midnight" : id} onClick={() => store.do({ do: "settings", change: { style: id } })}>{id === "own" ? <span class="marks" aria-hidden="true">{Object.values(state.packs).filter((p) => p.enabled).map(({ pack }) => ({ id: pack.id, skin: skinFor(pack.id) })).sort((a, b) => a.skin.order - b.skin.order).slice(0, 6).map(({ id: game, skin: { id: skin, Mark } }) => (icons(game) ? <Picture key={game} of={icons(game)} width={40} /> : <span key={game} class={`own skin-${skin}`}><i class="pin"><Mark /></i></span>))}</span> : <Limb share={0.62} />}<span>{name}</span></button>)}
            </div>
          </section>
          <section>
            <h2>What it shows</h2>
            <ul class="rows">
              <li><span>Pictures of characters and items<small>Fetched from sites made by players, such as Enka.Network, and kept on this computer</small></span><Switch id="pictures-on" on={s.pictures} label="Pictures" onChange={(pictures) => store.do({ do: "settings", change: { pictures } })} /></li>
              <li><span>Leaks<small>Always marked as leaked and unconfirmed</small></span><Switch id="leaks-on" on={s.showLeaks} label="Show leaks" onChange={(showLeaks) => store.do({ do: "settings", change: { showLeaks } })} /></li>
            </ul>
            <Solid id="solid-art" label="Opacity of the artwork behind the pages" least={0} value={s.solid.art} says={(n) => (n === 0 ? "None" : `${n}%`)} set={(art) => store.do({ do: "settings", change: { solid: { ...s.solid, art } } })} />
          </section>
        </> },
        { id: "over", name: "Over the game", leaf: () => <>
          <Glance state={state} />
          <section>
            <h2>What floats there</h2>
            <ul class="rows">
              <li><span>Thin bar</span><Switch id="bar-on" on={s.bar} label="Thin bar" onChange={(bar) => store.do({ do: "settings", change: { bar } })} /></li>
              <li><span>Show it on the desktop too, without a game</span><Switch id="desktop-on" on={s.onDesktop} label="Show it on the desktop too" onChange={(onDesktop) => store.do({ do: "settings", change: { onDesktop } })} /></li>
              {CARDS.map((c) => <li key={c}><span>{CARD_NAMES[c]} card</span><Switch id={`card-${c}`} on={s.cards[c].on} label={`${CARD_NAMES[c]} card`} onChange={(on) => store.do({ do: "card", card: c, change: { on } })} /></li>)}
            </ul>
          </section>
          <section>
            <h2>Opacity</h2>
            <Solid id="solid-over" label="Behind the bar and the cards" least={0} value={s.solid.over} says={(n) => (n === 0 ? "Only the words" : `${n}%`)} set={(over) => store.do({ do: "settings", change: { solid: { ...s.solid, over } } })} />
          </section>
          <section>
            <h2>Shortcuts</h2>
            <form class="keys" onSubmit={(e) => {
              e.preventDefault();
              const f = new FormData(e.currentTarget);
              store.say("");
              void store.do({ do: "settings", change: { hotkeys: { deck: String(f.get("deck")), overlay: String(f.get("overlay")), move: String(f.get("move")), map: String(f.get("map")), desk: String(f.get("desk")) } } });
            }}>
              {KEYS.map(([id, name]) => <div key={id}><label for={`key-${id}`}>{name}</label><input id={`key-${id}`} name={id} defaultValue={s.hotkeys[id]} required autocomplete="off" /></div>)}
              <button type="submit">Save shortcuts</button>
            </form>
          </section>
        </> },
        { id: "remind", name: "Reminders", leaf: () => <Reminders host={host} store={store} state={state} /> },
        { id: "games", name: "Games", leaf: () => <>
          <Games store={store} state={state} connector={connector} icons={icons} games={games} starts={starts} />
          {host.newestGame && <section><h2>Updates of your games</h2><ul class="rows"><li><span>Tell me before I start a game that needs an update<small>Asks the makers a few times a day which version is the newest, without a login. Not every game can be asked</small></span><Switch id="versions-on" on={s.versions} label="Tell me before I start a game that needs an update" onChange={(versions) => store.do({ do: "settings", change: { versions } })} /></li></ul></section>}
        </> },
        { id: "accounts", name: "Accounts", leaf: () => <AccountList store={store} state={state} connector={connector} games={games} manage={manage} /> },
        { id: "apps", name: "Other apps", leaf: () => <OtherApps store={store} state={state} /> },
        { id: "backup", name: "Backup", leaf: () => (
          <section>
            <h2>Backup</h2>
            <p class="lede">Your games, accounts and numbers as one piece of text. Never a login.</p>
            <button type="button" onClick={() => setBackup(true)}>Back up or restore</button>
          </section>
        ) },
      ]} />
      <p class="source">LODEST4R {version}</p>
      {backup && <Backup store={store} state={state} close={() => setBackup(false)} />}
    </>
  );
}

/** Every account of every game, and who looks after it. */
function AccountList({ store, state, connector, games, manage }: { store: Store; state: AppState; connector: Connector; games: Game[]; manage: (gameId: string) => void }) {
  const [editing, edit] = useState<{ pack: GamePack; account?: Account } | null>(null);
  const packs = games.map((g) => state.packs[g.content.id]!.pack);
  const open = async (pack: GamePack, a: Account) => { if (state.active[pack.id] !== a.id) await store.do({ do: "useAccount", packId: pack.id, accountId: a.id }); manage(pack.id); };
  return (
    <>
      {packs.map((pack) => {
        const mine = state.accounts.filter((a) => a.packId === pack.id);
        return (
          <section key={pack.id}>
            <h2>{pack.name}</h2>
            <ul class="rows">
              {mine.map((a) => {
                const help = state.data[a.id] && helpNow(pack, offsetOf(pack, a), state.data[a.id]!, Date.now());
                return (
                  <li key={a.id}>
                    <span>{nameOf(pack, a)}<small>{[a.uid && `UID ${a.uid}`, pack.rewards && (help ? `${help.who || "Somebody else"} looks after it` : "You play it yourself")].filter(Boolean).join(". ")}</small></span>
                    <button type="button" class="quiet small" aria-label={`Change ${a.name} in ${pack.name}`} onClick={() => edit({ pack, account: a })}>Change</button>
                    {pack.rewards && <button type="button" class="quiet small" aria-label={`Account manager for ${a.name} in ${pack.name}`} onClick={() => void open(pack, a)}>Account manager</button>}
                  </li>
                );
              })}
            </ul>
            <button type="button" class="link" onClick={() => edit({ pack })}>Add an account</button>
          </section>
        );
      })}
      {editing && <EditAccount store={store} connector={connector} pack={editing.pack} account={editing.account} last={state.accounts.filter((a) => a.packId === editing.pack.id).length < 2} close={() => edit(null)} />}
    </>
  );
}

/** A share to drag. It shows at once, and is kept when let go. */
function Solid({ id, label, value, least, says, set }: { id: string; label: string; value: number; least: number; says: (n: number) => string; set: (n: number) => void }) {
  const [at, move] = useState(value);
  return (
    <div class="solid">
      <label for={id}>{label}</label><output for={id}>{says(at)}</output>
      <input id={id} type="range" min={least} max={100} step={5} value={at} style={{ "--at": (at - least) / (100 - least) }} onInput={(e) => { move(Number(e.currentTarget.value)); solid({ [id === "solid-art" ? "art" : "over"]: Number(e.currentTarget.value) }); }} onChange={(e) => set(Number(e.currentTarget.value))} />
    </div>
  );
}

/** The game's screen in small, with whatever floats over it in the place it will have. */
function Glance({ state: { settings: s } }: { state: AppState }) {
  const shown = CARDS.filter((c) => s.cards[c].on);
  return (
    <figure class="glance">
      <div aria-hidden="true">
        <img src={plain.scene} alt="" />
        {s.bar && <span class="g-bar" />}
        {shown.map((c) => <span key={c} class="g-card" style={{ left: `${s.cards[c].x * 100}%`, top: `${s.cards[c].y * 100}%`, transform: `translate(${-s.cards[c].x * 100}%, ${-s.cards[c].y * 100}%)` }}>{CARD_NAMES[c]}</span>)}
      </div>
      <figcaption>{shown.length || s.bar ? <>This is where things sit over your game. To move the cards, press <b>{s.hotkeys.move}</b> while the game is open.</> : "Nothing floats over your game right now."}</figcaption>
    </figure>
  );
}

/** Ordinary Windows messages, so Windows itself keeps them back during a game if the person wants that. */
function Reminders({ host, store, state }: { host: Host; store: Store; state: AppState }) {
  const r = state.settings.reminders;
  const change = (x: Partial<typeof r>) => void store.do({ do: "settings", change: { reminders: { ...r, ...x } } });
  return (
    <section>
      <h2>Reminders</h2>
      <p class="lede">A small message from Windows when something is worth coming back for. It works while LODEST4R sits in the tray, and never takes the mouse or the keyboard from a game.</p>
      <ul class="rows">
        <li><span>Remind me<small>Off until you want it</small></span><Switch id="remind-on" on={r.on} label="Remind me" onChange={(on) => change({ on })} /></li>
        {r.on && <>
          <li><span>Stamina is nearly full</span><Switch id="remind-stamina" on={r.stamina} label="Stamina is nearly full" onChange={(stamina) => change({ stamina })} /></li>
          {r.stamina && <li><label for="remind-hours">How long before</label><select id="remind-hours" value={r.hours} onChange={(e) => change({ hours: Number(e.currentTarget.value) })}>{[[0, "Once it is full"], [0.5, "Half an hour"], [1, "One hour"], [2, "Two hours"], [4, "Four hours"]].map(([n, name]) => <option key={n} value={n}>{name}</option>)}</select></li>}
          <li><span>Daily things still open<small>Three hours before the daily reset</small></span><Switch id="remind-daily" on={r.daily} label="Daily things still open" onChange={(daily) => change({ daily })} /></li>
          <li><span>Something is still open when I close a game<small>A few minutes later, once LODEST4R could read what you did</small></span><Switch id="remind-left" on={r.left} label="Something is still open when I close a game" onChange={(left) => change({ left })} /></li>
          <li><span>Something ends<small>Events and challenges you haven't finished, a day before</small></span><Switch id="remind-ending" on={r.ending} label="Something ends" onChange={(ending) => change({ ending })} /></li>
          <li><span>Somebody plays on my account, but not here<small>A guess, for accounts you share. Your own phone counts too</small></span><Switch id="remind-away" on={r.away} label="Somebody plays on my account, but not here" onChange={(away) => change({ away })} /></li>
        </>}
      </ul>
      {r.on && <button type="button" class="quiet drop" onClick={() => void host.remind("LODEST4R", "This is what a reminder looks like.").catch((e: Error) => store.say(e.message))}>Show me one</button>}
    </section>
  );
}

const SCOPE_NAMES: Record<LinkScope, string> = {
  stamina: "Stamina", resets: "Resets", checklist: "Checklist", pulls: "Pulls and savings", collection: "Characters, bag, exploration and events", plans: "Goals and plans", leaks: "Leaks",
};

/** Lets programs on this computer read chosen numbers. They can never change anything. */
function OtherApps({ store, state }: { store: Store; state: AppState }) {
  const [adding, add] = useState(false);
  const [key, show] = useState("");
  const close = () => { add(false); show(""); };
  const packs = Object.values(state.packs).filter((p) => p.enabled).map((p) => p.pack);
  return (
    <section>
      <h2>Other apps</h2>
      <p class="lede">Other programs on this computer can read the numbers you choose. They can't change anything, and they never see a login. Nothing is reachable from outside this computer.</p>
      <ul class="rows">
        <li><span>Let other apps connect</span><Switch id="link-on" on={state.settings.link} label="Let other apps connect" onChange={(link) => store.do({ do: "settings", change: { link } })} /></li>
        {state.grants.map((g) => <li key={g.id}><span>{g.appName}<small>{g.scopes.map((s) => SCOPE_NAMES[s]).join(", ")}</small></span><button type="button" class="quiet" onClick={() => store.do({ do: "revoke", grantId: g.id })}>Remove</button></li>)}
      </ul>
      {state.settings.link && <button type="button" onClick={() => add(true)}>Connect an app</button>}
      {adding && (
        <Dialog title={key ? "Give this key to the app" : "Connect an app"} onClose={close}>
          {key ? (
            <>
              <p>It is shown only this once. Anyone with it can read what you chose, on this computer.</p>
              <p class="key">{key}</p>
              <p>The app asks at http://127.0.0.1:47114/v1</p>
              <div class="buttons"><button type="button" onClick={() => void navigator.clipboard.writeText(key)}>Copy the key</button><button type="button" class="quiet" onClick={close}>Done</button></div>
            </>
          ) : (
            <form onSubmit={async (e) => {
              e.preventDefault();
              const f = new FormData(e.currentTarget);
              const hex = (b: Uint8Array) => [...b].map((x) => x.toString(16).padStart(2, "0")).join("");
              const made = hex(crypto.getRandomValues(new Uint8Array(24)));
              const keyHash = hex(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(made))));
              await store.do({ do: "grant", grant: { id: keyHash.slice(0, 12), appName: String(f.get("app")).trim(), packIds: f.getAll("game") as string[], scopes: f.getAll("scope") as LinkScope[], keyHash } });
              show(made);
            }}>
              <label for="app-name">Name of the app</label><input id="app-name" name="app" required maxLength={40} autocomplete="off" />
              <fieldset><legend>Games</legend>{packs.map((p) => <label key={p.id}><input type="checkbox" name="game" value={p.id} defaultChecked /> {p.name}</label>)}</fieldset>
              <fieldset><legend>What it may read</legend>{SCOPES.map((s) => <label key={s}><input type="checkbox" name="scope" value={s} defaultChecked={s === "stamina" || s === "resets" || s === "checklist"} /> {SCOPE_NAMES[s]}</label>)}</fieldset>
              <div class="buttons"><button type="submit">Connect</button><button type="button" class="quiet" onClick={close}>Cancel</button></div>
            </form>
          )}
        </Dialog>
      )}
    </section>
  );
}

function Backup({ store, state, close }: { store: Store; state: AppState; close: () => void }) {
  const [said, say] = useState("");
  return (
    <Dialog title="Back up or restore" onClose={close}>
      <p>A backup holds your games, accounts and numbers. It never holds a login or pictures you chose yourself, and restoring one never turns a connection on.</p>
      <button type="button" onClick={() => navigator.clipboard.writeText(backupText(state)).then(() => say("Copied. Paste it into a file and keep it somewhere safe."), () => say("Copying was blocked here."))}>Copy my backup</button>
      <form onSubmit={(e) => {
        e.preventDefault();
        const text = String(new FormData(e.currentTarget).get("text"));
        if (store.restore(text)) close();
        else say("That isn't a LODEST4R backup, so nothing changed.");
      }}>
        <label for="restore">Paste a backup here. It replaces what you have now.</label>
        <textarea id="restore" name="text" rows={4} required />
        <div class="buttons"><button type="submit" class="danger">Replace with this backup</button><button type="button" class="quiet" onClick={close}>Close</button></div>
      </form>
      <p role="status">{said}</p>
    </Dialog>
  );
}
