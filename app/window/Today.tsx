import { useState } from "preact/hooks";
import type { Store } from "../core/host";
import { activeAccount } from "../core/state";
import type { AppState, GamePack } from "../core/types";
import { checks, Checklist, Dialog, Pulls, Resets, Ring, Stamina } from "../ui/parts";

export function Today({ store, state, now, toGames, start }: { store: Store; state: AppState; now: number; toGames?: () => void; start?: string }) {
  const [adding, setAdding] = useState<string | null>(null);
  const [chosen, choose] = useState(start);
  const packs = Object.values(state.packs).filter((p) => p.enabled).map((p) => p.pack);
  const viewOf = (pack: GamePack) => {
    const account = activeAccount(state, pack.id);
    return account && { store, state, pack, account, now };
  };
  if (!packs.length) {
    return (
      <section class="empty">
        <h1>No game slotted in</h1>
        <p>LODEST4R is empty until you add a game. Two made-up ones are ready to try.</p>
        {toGames && <button type="button" onClick={toGames}>Add a game</button>}
      </section>
    );
  }
  const pack = packs.find((p) => p.id === chosen) ?? packs[0]!;
  return (
    <>
      <h1>{new Date(now).toLocaleDateString("en-GB", { weekday: "long" })}<small>{new Date(now).toLocaleDateString("en-GB", { day: "numeric", month: "long" })}</small></h1>
      {packs.length > 1 && (
        <div class="picker" role="group" aria-label="Game">
          {packs.map((p) => {
            const v = viewOf(p);
            return v && <button key={p.id} type="button" aria-pressed={p === pack} onClick={() => choose(p.id)}><Ring view={v} /><span>{p.name}</span></button>;
          })}
        </div>
      )}
      {(() => {
        const view = viewOf(pack);
        if (!view) return null;
        const { account } = view;
        const has = (f: keyof typeof pack.features) => pack.features[f] !== "absent";
        const list = has("checklist") ? checks(view) : [];
        return (
          <section class="game" key={account.id} aria-label={pack.name} style={pack.glow ? { "--game": pack.glow } : undefined}>
            <header>
              <h2>{pack.name}</h2>
              <select id={`acc-${pack.id}`} aria-label={`Account for ${pack.name}`} value={account.id}
                onChange={(e) => {
                  const v = e.currentTarget.value;
                  if (v === "+") {
                    e.currentTarget.value = account.id;
                    setAdding(pack.id);
                  } else void store.do({ do: "useAccount", packId: pack.id, accountId: v });
                }}>
                {state.accounts.filter((a) => a.packId === pack.id).map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
                <option value="+">Add an account…</option>
              </select>
            </header>
            <div class="panels">
              {has("stamina") && <div class="panel lead"><Stamina key={account.id} view={view} edit /></div>}
              {has("checklist") && <div class="panel"><h3>Checklist <span>{list.filter((c) => c.done).length} of {list.length}</span></h3><Checklist view={view} /></div>}
              {has("resets") && <div class="panel"><h3>Resets in</h3><Resets view={view} /></div>}
              {has("pulls") && <div class="panel wide"><h3>Pulls</h3><Pulls view={view} edit /></div>}
            </div>
          </section>
        );
      })()}
      {adding && <AddAccount store={store} state={state} packId={adding} close={() => setAdding(null)} />}
    </>
  );
}

function AddAccount({ store, state, packId, close }: { store: Store; state: AppState; packId: string; close: () => void }) {
  const { pack } = state.packs[packId]!;
  return (
    <Dialog title={`Add an account for ${pack.name}`} onClose={close}>
      <form onSubmit={(e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        const name = String(f.get("name")).trim();
        if (!name) return;
        void store.do({ do: "addAccount", account: { id: `${packId}-${Date.now().toString(36)}`, packId, name, server: String(f.get("server")) } });
        close();
      }}>
        <label for="new-name">Name</label>
        <input id="new-name" name="name" maxLength={40} required autocomplete="off" />
        <label for="new-server">Server</label>
        <select id="new-server" name="server">{pack.servers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select>
        <div class="buttons"><button type="submit">Add</button><button type="button" class="quiet" onClick={close}>Cancel</button></div>
      </form>
    </Dialog>
  );
}
