import { useState } from "preact/hooks";
import type { Host, Store } from "../core/host";
import { checkPack } from "../core/pack";
import { activeAccount, isOn } from "../core/state";
import type { Account, AppState, ConnectionDef, FeatureId, GamePack } from "../core/types";
import { available, homeServer } from "../ui/catalog";
import type { Connector } from "../ui/connections";
import { Dialog, Switch } from "../ui/parts";

const NAMES: Record<FeatureId, string> = { stamina: "Stamina", checklist: "Checklist", resets: "Reset timers", pulls: "Pull counter" };

export function Games({ store, state, connector, host }: { store: Store; state: AppState; connector: Connector; host: Host }) {
  const [removing, setRemoving] = useState<GamePack | null>(null);
  const [heard, hear] = useState("");
  const [warning, setWarning] = useState<{ pack: GamePack; account: Account; def: ConnectionDef } | null>(null);
  const slots = Object.values(state.packs);
  const rest = available.filter((p) => !state.packs[p.id]);

  const trying = (what: string, job: Promise<unknown>) => job.catch((e: Error) => store.say(`${what} ${e.message}`));

  function connect(pack: GamePack, account: Account, def: ConnectionDef) {
    setWarning(null);
    void trying(`${def.name} stayed off.`, connector.turnOn(pack, account, def.id).then(() => (connector.kind(def.id).asks ? read(pack, account, def) : undefined)));
  }

  function read(pack: GamePack, account: Account, def: ConnectionDef) {
    return trying(`${def.name} couldn't update.`, connector.run(pack, account, def.id).then(() => store.say(`${def.name} is up to date.`)));
  }

  function listen(pack: GamePack, account: Account, def: ConnectionDef) {
    hear("Getting ready.");
    void trying(`${def.name} couldn't listen.`, connector.listen(pack, account, def.id, hear).then((got) => { if (got) store.say(`${def.name} is up to date.`); })).finally(() => hear(""));
  }

  async function remove(pack: GamePack, data: "keep" | "delete") {
    setRemoving(null);
    await trying("A login couldn't be erased.", connector.forgetAll(pack, state.accounts.filter((a) => a.packId === pack.id)));
    await store.do({ do: "removePack", packId: pack.id, data });
  }

  return (
    <>
      <h1>My games</h1>
      {slots.map(({ pack, enabled }) => {
        const shown = activeAccount(state, pack.id);
        return (
          <section class={`slot ${enabled ? "" : "off"}`} key={pack.id} aria-label={pack.name}>
            <header>
              <span class="badge">{pack.badge}</span>
              <div><h2>{pack.name}</h2><p>Version {pack.version}{enabled ? "" : ", switched off"}</p></div>
              <Switch id={`on-${pack.id}`} on={enabled} label={`${pack.name} on`} onChange={(on) => store.do({ do: "togglePack", packId: pack.id, on })} />
            </header>
            <p class="can">
              {(Object.keys(NAMES) as FeatureId[]).filter((f) => pack.features[f] !== "absent").map((f) => NAMES[f] + (pack.features[f] === "manual" ? " (you type it in)" : "")).join(", ")}
            </p>
            {pack.connections.length > 0 && enabled && (
              <div class="connections">
                <h3>Connections for {shown?.name}</h3>
                {state.accounts.filter((a) => a.packId === pack.id).length > 1 && <p>Each account has its own. Choose another account on the game's page to see that one's.</p>}
                {shown && pack.connections.map((c) => {
                  const a = shown;
                  const on = isOn(state, a.id, c.id);
                  const wrong = on ? connector.trouble.get(`${a.id}/${c.id}`) : undefined;
                  const { site, file, helper, asks } = connector.kind(c.id);
                  const listening = connector.listening === `${a.id}/${c.id}`;
                  return (
                    <div class="connection" key={a.id + c.id}>
                      <div><strong>{c.name}</strong><p>{on ? "On. " : "Off. "}{c.gives}</p>{listening && <p role="status">{heard}</p>}{wrong && <p class="wrong" role="alert">{wrong.text}</p>}</div>
                      {on ? (
                        <div class="buttons">
                          {wrong?.signIn || !asks ? null : <button type="button" onClick={() => read(pack, a, c)}>Update now</button>}
                          {helper && (listening
                            ? <button type="button" onClick={() => void host.stopHelper()}>Stop listening</button>
                            : <button type="button" disabled={connector.listening !== ""} onClick={() => listen(pack, a, c)}>Listen</button>)}
                          {file && (
                            <label class="file">Choose a file
                              <input type="file" accept=".json,application/json" onChange={async (e) => {
                                const box = e.currentTarget;
                                const f = box.files?.[0];
                                if (!f) return;
                                const text = await f.text();
                                box.value = "";
                                void trying("Nothing was read.", connector.readFile(pack, a, c.id, text).then(() => store.say("The file was read.")));
                              }} />
                            </label>
                          )}
                          {site && <button type="button" class={wrong?.signIn ? "" : "quiet"} onClick={() => trying(`${site} didn't open.`, connector.openSite(pack, a, c.id))}>{wrong?.signIn ? "Sign in again" : `Open ${site}`}</button>}
                          <button type="button" class="quiet" onClick={() => trying(`${c.name} is still on.`, connector.turnOff(pack, a, c.id))}>Turn off</button>
                        </div>
                      ) : <button type="button" onClick={() => setWarning({ pack, account: a, def: c })}>Turn on…</button>}
                    </div>
                  );
                })}
              </div>
            )}
            <div class="buttons">
              <button type="button" class="quiet" onClick={() => setRemoving(pack)}>Remove</button>
            </div>
          </section>
        );
      })}

      <section class="shelf">
        <h2>{rest.length ? "Ready to slot in" : "Everything is slotted in"}</h2>
        {[...rest].sort((a, b) => Number(a.madeUp ?? false) - Number(b.madeUp ?? false)).map((p) => (
          <div class="connection" key={p.id}>
            <span class="badge">{p.badge}</span>
            <div><strong>{p.name}</strong><p>{p.madeUp ? "A made-up game for testing." : `Version ${p.version}`}</p></div>
            <button type="button" onClick={() => store.do({ do: "addPack", pack: p, server: homeServer(p) })}>Add</button>
          </div>
        ))}
        <label class="file" for="pack-file">Add a game from a file
          <input id="pack-file" type="file" accept=".json,application/json" onChange={async (e) => {
            const box = e.currentTarget;
            const f = box.files?.[0];
            if (!f) return;
            let raw: unknown = null;
            try { raw = JSON.parse(await f.text()); } catch { /* checkPack explains it */ }
            const r = checkPack(raw);
            box.value = "";
            if ("problems" in r) store.say(`That game wasn't added. ${r.problems.join(" ")}`);
            else if (store.state.packs[r.pack.id]) await store.do({ do: "updatePack", pack: r.pack });
            else await store.do({ do: "addPack", pack: r.pack, server: homeServer(r.pack) });
          }} />
        </label>
      </section>

      {removing && (
        <Dialog title={`Remove ${removing.name}?`} onClose={() => setRemoving(null)}>
          <p>Your other games stay as they are. Any saved login for this game is erased.</p>
          <div class="buttons column">
            <button type="button" onClick={() => remove(removing, "keep")}>Remove, but keep what I saved</button>
            <button type="button" class="danger" onClick={() => remove(removing, "delete")}>Remove and delete everything</button>
            <button type="button" class="quiet" onClick={() => setRemoving(null)}>Cancel</button>
          </div>
        </Dialog>
      )}
      {warning && (
        <Dialog title={`Before you turn on ${warning.def.name}`} onClose={() => setWarning(null)}>
          <p class={`risk ${warning.def.risk}`}>{{ low: "Low risk", medium: "Some risk", high: "High risk" }[warning.def.risk]}</p>
          <dl>
            <dt>What it uses</dt><dd>{warning.def.uses}</dd>
            <dt>Where it goes</dt><dd>{warning.def.sentTo}</dd>
            <dt>What could go wrong</dt><dd>{warning.def.couldGoWrong}</dd>
            <dt>What you get</dt><dd>{warning.def.gives}</dd>
            <dt>Without it</dt><dd>{warning.def.instead}</dd>
          </dl>
          <p>{connector.kind(warning.def.id).site ? "Your login is stored encrypted on this computer. You can turn this off and erase it any time." : "You can turn this off any time."}</p>
          <div class="buttons">
            <button type="button" class="quiet" autofocus onClick={() => setWarning(null)}>Leave it off</button>
            <button type="button" onClick={() => connect(warning.pack, warning.account, warning.def)}>I understand, turn it on</button>
          </div>
        </Dialog>
      )}
    </>
  );
}
