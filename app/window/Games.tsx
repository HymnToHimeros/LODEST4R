import { useState } from "preact/hooks";
import type { Host, Store } from "../core/host";
import { checkPack } from "../core/pack";
import { isOn } from "../core/state";
import type { Account, AppState, ConnectionDef, FeatureId, GamePack } from "../core/types";
import { available, connectionModule, homeServer, updateFor } from "../ui/catalog";
import { Dialog, Switch } from "../ui/parts";

const NAMES: Record<FeatureId, string> = { stamina: "Stamina", checklist: "Checklist", resets: "Reset timers", pulls: "Pull counter" };
const loginKey = (accountId: string, connectionId: string) => `${accountId}_${connectionId}`;

export function Games({ store, state, host }: { store: Store; state: AppState; host: Host }) {
  const [removing, setRemoving] = useState<GamePack | null>(null);
  const [warning, setWarning] = useState<{ account: Account; def: ConnectionDef } | null>(null);
  const slots = Object.values(state.packs);
  const rest = available.filter((p) => !state.packs[p.id]);

  const forget = (account: Account, id: string) =>
    host.forgetLogin(loginKey(account.id, id)).catch((e: Error) => store.say(`The login couldn't be erased. ${e.message}`));

  async function connect(account: Account, def: ConnectionDef) {
    setWarning(null);
    try {
      const module = connectionModule(def.id);
      if (!module) throw new Error("This version of LODEST4R doesn't include it.");
      await host.keepLogin(loginKey(account.id, def.id), await module.signIn());
      await store.do({ do: "connect", accountId: account.id, connectionId: def.id, warningAccepted: true });
    } catch (e) {
      store.say(`${def.name} stayed off. ${e instanceof Error ? e.message : String(e)}`);
    }
  }

  async function read(pack: GamePack, account: Account, def: ConnectionDef) {
    try {
      const got = await connectionModule(def.id)!.fetch(pack);
      await store.do(...got.map((r) => ({ do: "importStamina" as const, accountId: account.id, ...r })));
      store.say("Updated. Have a look at the game's page.");
    } catch (e) {
      store.say(`${def.name} couldn't update. ${e instanceof Error ? e.message : String(e)}`);
    }
  }

  async function remove(pack: GamePack, data: "keep" | "delete") {
    setRemoving(null);
    for (const a of state.accounts.filter((x) => x.packId === pack.id)) for (const c of pack.connections) await forget(a, c.id);
    await store.do({ do: "removePack", packId: pack.id, data });
  }

  return (
    <>
      <h1>My games</h1>
      {slots.map(({ pack, enabled }) => {
        const update = updateFor(pack);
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
                <h3>Connections</h3>
                {state.accounts.filter((a) => a.packId === pack.id).flatMap((a) => pack.connections.map((c) => {
                  const on = isOn(state, a.id, c.id);
                  return (
                    <div class="connection" key={a.id + c.id}>
                      <div><strong>{c.name}</strong> for {a.name}<p>{on ? "On. " : "Off. "}{c.gives}</p></div>
                      {on ? (
                        <div class="buttons">
                          <button type="button" onClick={() => read(pack, a, c)}>Update now</button>
                          <button type="button" class="quiet" onClick={async () => { await forget(a, c.id); await store.do({ do: "disconnect", accountId: a.id, connectionId: c.id }); }}>Turn off and forget this login</button>
                        </div>
                      ) : <button type="button" onClick={() => setWarning({ account: a, def: c })}>Turn on…</button>}
                    </div>
                  );
                }))}
              </div>
            )}
            <div class="buttons">
              {update && <button type="button" onClick={() => store.do({ do: "updatePack", pack: update })}>Update to {update.version}</button>}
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
          <p>Your login is stored encrypted on this computer. You can turn this off and erase it any time.</p>
          <div class="buttons">
            <button type="button" class="quiet" autofocus onClick={() => setWarning(null)}>Leave it off</button>
            <button type="button" onClick={() => connect(warning.account, warning.def)}>I understand, turn it on</button>
          </div>
        </Dialog>
      )}
    </>
  );
}
