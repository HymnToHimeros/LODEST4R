import { useState } from "preact/hooks";
import type { Store } from "../../core/host";
import { SCOPES, type AppState, type LinkScope } from "../../core/types";
import { Dialog, Switch } from "../../ui/parts";

const SCOPE_NAMES: Record<LinkScope, string> = {
  stamina: "Stamina", resets: "Resets", checklist: "Checklist", pulls: "Pulls and savings", collection: "Characters, bag, exploration and events", plans: "Goals and plans", leaks: "Leaks",
};

const SCOPE_NOTES: Record<LinkScope, string> = {
  stamina: "How much there is, and when it is full", resets: "What starts anew, and when", checklist: "What is done and what is still open", pulls: "Every pull, and what is saved up", collection: "What each account holds and has explored", plans: "What you are working towards", leaks: "Only if you have leaks switched on",
};

/** Lets programs on this computer read chosen numbers, and start a game only if you allow that app to. They never see a login. */
export function OtherApps({ store, state }: { store: Store; state: AppState }) {
  const [adding, add] = useState(false);
  const [key, show] = useState("");
  const close = () => { add(false); show(""); };
  const packs = Object.values(state.packs).filter((p) => p.enabled).map((p) => p.pack);
  return (
    <section>
      <h2>Other apps</h2>
      <p class="lede">Other programs on this computer can read the numbers you choose, and start one of your set-up games if you let that app. They can change nothing else, they never see a login, and nothing is reachable from outside this computer.</p>
      <ul class="rows">
        <li><span>Let other apps connect</span><Switch id="link-on" on={state.settings.link} label="Let other apps connect" onChange={(link) => store.do({ do: "settings", change: { link } })} /></li>
        {state.grants.map((g) => <li key={g.id}><span>{g.appName}<small>{[...g.scopes.map((s) => SCOPE_NAMES[s]), ...(g.mayStart ? ["May start the games"] : [])].join(", ") || "Nothing yet"}</small></span><button type="button" class="quiet" onClick={() => store.do({ do: "revoke", grantId: g.id })}>Remove</button></li>)}
      </ul>
      {state.settings.link && <button type="button" onClick={() => add(true)}>Connect an app</button>}
      <div class="may-read">
        <h3>What you can let an app read, one by one</h3>
        <ul>{SCOPES.map((s) => <li key={s}><strong>{SCOPE_NAMES[s]}</strong><span>{SCOPE_NOTES[s]}</span></li>)}</ul>
      </div>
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
              await store.do({ do: "grant", grant: { id: keyHash.slice(0, 12), appName: String(f.get("app")).trim(), packIds: f.getAll("game") as string[], scopes: f.getAll("scope") as LinkScope[], mayStart: f.get("start") === "on", keyHash } });
              show(made);
            }}>
              <label for="app-name">Name of the app</label><input id="app-name" name="app" required maxLength={40} autocomplete="off" />
              <fieldset><legend>Games</legend>{packs.map((p) => <label key={p.id}><input type="checkbox" name="game" value={p.id} defaultChecked /> {p.name}</label>)}</fieldset>
              <fieldset><legend>What it may read</legend>{SCOPES.map((s) => <label key={s}><input type="checkbox" name="scope" value={s} defaultChecked={s === "stamina" || s === "resets" || s === "checklist"} /> {SCOPE_NAMES[s]}</label>)}</fieldset>
              <fieldset><legend>What it may do</legend><label><input type="checkbox" name="start" /> Start the games above when it asks</label></fieldset>
              <div class="buttons"><button type="submit">Connect</button><button type="button" class="quiet" onClick={close}>Cancel</button></div>
            </form>
          )}
        </Dialog>
      )}
    </section>
  );
}

