import { useState } from "preact/hooks";
import type { Store } from "../core/host";
import { backupText } from "../core/state";
import { CARDS, type AppState, type CardId, type StyleId } from "../core/types";
import { version } from "../../package.json";
import { plain } from "../../design/skins";
import { Dialog, Switch } from "../ui/parts";

export const STYLES: [StyleId, string][] = [["own", "Game colours"], ["midnight", "Midnight"], ["porcelain", "Porcelain"], ["emerald", "Emerald"]];
export const CARD_NAMES: Record<CardId, string> = { stamina: "Stamina", resets: "Resets", checklist: "Checklist", pulls: "Pulls" };
const KEYS = [["deck", "Full-screen view"], ["overlay", "Show or hide the overlay"], ["move", "Move the cards"], ["map", "Exploration map"]] as const;

export function SettingsPage({ store, state }: { store: Store; state: AppState }) {
  const [backup, setBackup] = useState(false);
  const s = state.settings;
  return (
    <>
      <h1>Settings</h1>
      <section>
        <h2>Look</h2>
        <div class="styles" role="radiogroup" aria-label="Look">
          {STYLES.map(([id, name]) => <button type="button" role="radio" aria-checked={s.style === id} key={id} class="look" data-style={id === "own" ? "midnight" : id} onClick={() => store.do({ do: "settings", change: { style: id } })}><plain.Dial share={0.62} /><span>{name}</span></button>)}
        </div>
      </section>
      <section>
        <h2>Leaks</h2>
        <ul class="rows"><li><span>Show leaks everywhere</span><Switch id="leaks-on" on={s.showLeaks} label="Show leaks" onChange={(showLeaks) => store.do({ do: "settings", change: { showLeaks } })} /></li></ul>
      </section>
      <section>
        <h2>Over the game</h2>
        <ul class="rows">
          <li><span>Thin bar</span><Switch id="bar-on" on={s.bar} label="Thin bar" onChange={(bar) => store.do({ do: "settings", change: { bar } })} /></li>
          <li><span>Show it on the desktop too, without a game</span><Switch id="desktop-on" on={s.onDesktop} label="Show it on the desktop too" onChange={(onDesktop) => store.do({ do: "settings", change: { onDesktop } })} /></li>
          {CARDS.map((c) => <li key={c}><span>{CARD_NAMES[c]} card</span><Switch id={`card-${c}`} on={s.cards[c].on} label={`${CARD_NAMES[c]} card`} onChange={(on) => store.do({ do: "card", card: c, change: { on } })} /></li>)}
        </ul>
      </section>
      <section>
        <h2>Shortcuts</h2>
        <form class="keys" onSubmit={(e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget);
          store.say("");
          void store.do({ do: "settings", change: { hotkeys: { deck: String(f.get("deck")), overlay: String(f.get("overlay")), move: String(f.get("move")), map: String(f.get("map")) } } });
        }}>
          {KEYS.map(([id, name]) => <div key={id}><label for={`key-${id}`}>{name}</label><input id={`key-${id}`} name={id} defaultValue={s.hotkeys[id]} required autocomplete="off" /></div>)}
          <button type="submit">Save shortcuts</button>
        </form>
      </section>
      <section>
        <h2>Other apps</h2>
        <p>Nothing can connect yet. This opens once the first real game works.</p>
      </section>
      <section>
        <h2>Backup</h2>
        <button type="button" onClick={() => setBackup(true)}>Back up or restore</button>
      </section>
      <p class="source">LODEST4R {version}</p>
      {backup && <Backup store={store} state={state} close={() => setBackup(false)} />}
    </>
  );
}

function Backup({ store, state, close }: { store: Store; state: AppState; close: () => void }) {
  const [said, say] = useState("");
  return (
    <Dialog title="Back up or restore" onClose={close}>
      <p>A backup holds your games, accounts and numbers. It never holds a login, and restoring one never turns a connection on.</p>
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
