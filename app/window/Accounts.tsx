import { useState } from "preact/hooks";
import type { Store } from "../core/host";
import type { Account, AppState, GamePack } from "../core/types";
import { homeServer } from "../ui/catalog";
import { Dialog } from "../ui/parts";

/** Which account a game shows, and the way to add or change one. */
export function Accounts({ store, state, pack, account }: { store: Store; state: AppState; pack: GamePack; account: Account }) {
  const [editing, setEditing] = useState<{ account?: Account } | null>(null);
  const mine = state.accounts.filter((a) => a.packId === pack.id);
  return (
    <>
      <select id={`acc-${pack.id}`} class="account" aria-label={`Account for ${pack.name}`} value={account.id}
        onChange={(e) => {
          const v = e.currentTarget.value;
          if (v === "+" || v === "edit") {
            e.currentTarget.value = account.id;
            setEditing({ account: v === "edit" ? account : undefined });
          } else void store.do({ do: "useAccount", packId: pack.id, accountId: v });
        }}>
        {mine.map((a) => <option key={a.id} value={a.id}>{a.name}, {pack.servers.find((s) => s.id === a.server)?.name}</option>)}
        <option value="edit">Name and server…</option>
        <option value="+">Add an account…</option>
      </select>
      {editing && <EditAccount store={store} pack={pack} account={editing.account} last={mine.length < 2} close={() => setEditing(null)} />}
    </>
  );
}

function EditAccount({ store, pack, account, last, close }: { store: Store; pack: GamePack; account?: Account; last: boolean; close: () => void }) {
  const [sure, setSure] = useState(false);
  return (
    <Dialog title={account ? account.name : `Add an account for ${pack.name}`} onClose={close}>
      <form onSubmit={(e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        const name = String(f.get("name")).trim();
        const server = String(f.get("server"));
        if (!name) return;
        if (account) void store.do({ do: "editAccount", accountId: account.id, name, server });
        else void store.do({ do: "addAccount", account: { id: `${pack.id}-${Date.now().toString(36)}`, packId: pack.id, name, server } });
        close();
      }}>
        <label for="acc-name">Name</label>
        <input id="acc-name" name="name" maxLength={40} required autocomplete="off" defaultValue={account?.name} />
        <label for="acc-server">Server</label>
        <select id="acc-server" name="server" defaultValue={account?.server ?? homeServer(pack)}>{pack.servers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select>
        <div class="buttons"><button type="submit">{account ? "Save" : "Add"}</button><button type="button" class="quiet" onClick={close}>Cancel</button></div>
      </form>
      {account && !last && (sure
        ? <button type="button" class="danger" onClick={() => { void store.do({ do: "removeAccount", accountId: account.id }); close(); }}>Yes, delete {account.name} and its numbers</button>
        : <button type="button" class="danger" onClick={() => setSure(true)}>Remove this account…</button>)}
    </Dialog>
  );
}
