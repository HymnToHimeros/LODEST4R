import { useMemo, useState } from "preact/hooks";
import type { Host, Store } from "../../core/host";
import { dayOf } from "../../core/days";
import { backupText, isOn, readState } from "../../core/state";
import type { Keeper } from "../../core/sync/keeper";
import type { AppState } from "../../core/types";
import { Glyph } from "../../../design/screens/parts";
import type { Game } from "../../../design/screens/types";
import { Dialog, Switch } from "../../ui/parts";

const amount = (n: number) => n.toLocaleString("en-GB");
const pullsIn = (s: AppState) => Object.values(s.data).reduce((n, d) => n + Object.values(d.pulls).reduce((m, l) => m + l.length, 0), 0);
const few = (n: number, one: string, many: string) => `${amount(n)} ${n === 1 ? one : many}`;

/** What is kept, who is asked, and how to take all of it along. */
export function YourData({ host, store, state, games, wires, keeper }: { keeper?: Keeper; host: Host; store: Store; state: AppState; games: Game[]; /** Opens a game's connections. */ wires: (gameId: string) => void }) {
  const [pasting, paste] = useState(false);
  const [found, find] = useState<{ text: string; state: AppState } | null>(null);
  const [said, say] = useState("");
  const all = Object.values(state.data);
  const size = useMemo(() => new Blob([JSON.stringify({ ...state, live: undefined })]).size, [state]);
  const facts: [string, string][] = [
    [amount(pullsIn(state)), "pulls remembered"],
    [amount(all.reduce((n, d) => n + (d.about.owned?.length ?? 0), 0)), "characters known"],
    [amount(state.journal?.length ?? 0), "times played, in the journal"],
    [size > 1e6 ? `${(size / 1e6).toFixed(1)} MB` : `${Math.max(1, Math.round(size / 1e3))} KB`, "is all it takes up, without pictures"],
  ];
  const asked = games.map((game) => {
    const { pack } = state.packs[game.content.id]!, mine = state.accounts.filter((a) => a.packId === pack.id);
    return { game, names: pack.connections.filter((c) => mine.some((a) => isOn(state, a.id, c.id))).map((c) => c.name) };
  });
  const save = () => void host.saveBackup!(backupText(state), `LODEST4R backup ${dayOf(Date.now())}`).then((where) => say(`Saved as ${where}.`), (e: Error) => say(e.message));
  const open = async (box: HTMLInputElement) => {
    const f = box.files?.[0];
    if (!f) return;
    const text = await f.text(), is = readState(text);
    box.value = "";
    if (is) find({ text, state: is });
    else say("That isn't a LODEST4R backup, so nothing changed.");
  };
  return (
    <>
      <section>
        <h2>{keeper?.name ? "Here and in your account" : "All of it stays here"}</h2>
        <p class="lede">LODEST4R reports to nobody. What it knows lies in one file on this computer, and logins lie locked away beside it.{keeper?.name && " Your account holds the same, locked so that only your own devices can open it."}</p>
        <dl class="facts">{facts.map(([n, what]) => <div key={what}><dt>{what}</dt><dd>{n}</dd></div>)}</dl>
      </section>
      <section>
        <h2>Who it asks for you</h2>
        <ul class="rows">
          <li><span>The LODEST4R server<small>Leaks, gift codes and what is new, gathered in one place. It hears which games you have here, and nothing about you</small></span><Switch id="server-on" on={state.settings.server} label="The LODEST4R server" onChange={(server) => void store.do({ do: "settings", change: { server } })} /></li>
          {asked.map(({ game, names }) => <li key={game.content.id}><Glyph game={game} of="game" size={36} /><span>{game.content.name}<small>{names.length ? names.join(", ") : "Nobody. You type everything in"}</small></span><button type="button" class="quiet small" onClick={() => wires(game.content.id)}>Connections</button></li>)}
        </ul>
        {state.settings.pictures && <p class="note">Pictures come from sites made by players. They see which picture was asked for, and nothing about your account.</p>}
      </section>
      <section>
        <h2>Backup</h2>
        <p class="lede">Your games, accounts and numbers in one file. Never a login, and never a picture of your own.</p>
        <div class="buttons">
          {host.saveBackup && <button type="button" onClick={save}>Save a backup</button>}
          <label class="file" for="backup-file">Open a backup<input id="backup-file" type="file" accept=".json,.txt,application/json,text/plain" onChange={(e) => void open(e.currentTarget)} /></label>
          <button type="button" class="link" onClick={() => paste(true)}>Copy or paste it instead</button>
        </div>
        <p class="note" role="status">{said}</p>
      </section>
      {found && (
        <Dialog title="Replace what you have now?" onClose={() => find(null)}>
          <p>The backup holds {few(Object.keys(found.state.packs).length, "game", "games")}, {few(found.state.accounts.length, "account", "accounts")} and {few(pullsIn(found.state), "pull", "pulls")}. Now you have {few(Object.keys(state.packs).length, "game", "games")}, {few(state.accounts.length, "account", "accounts")} and {few(pullsIn(state), "pull", "pulls")}.</p>
          <p>{keeper?.name && "This goes to your account and your other devices too. "}Connections stay off until you turn them on again.</p>
          <div class="buttons"><button type="button" class="quiet" autofocus onClick={() => find(null)}>Keep what I have</button><button type="button" class="danger" onClick={() => { store.restore(found.text); find(null); say("The backup is in place."); }}>Replace it</button></div>
        </Dialog>
      )}
      {pasting && <Paste store={store} state={state} close={() => paste(false)} />}
    </>
  );
}

function Paste({ store, state, close }: { store: Store; state: AppState; close: () => void }) {
  const [said, say] = useState("");
  return (
    <Dialog title="Copy or paste a backup" onClose={close}>
      <p>Restoring one never turns a connection on.</p>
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
