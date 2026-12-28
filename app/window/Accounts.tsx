import { useState } from "preact/hooks";
import type { Store } from "../core/host";
import type { Account, AppState, GamePack } from "../core/types";
import { homeServer } from "../ui/catalog";
import type { Connector } from "../ui/connections";
import { Dialog } from "../ui/parts";

/** Which account a game shows, and the way to add or change one. */
export function Accounts({ store, state, pack, account, connector }: { store: Store; state: AppState; pack: GamePack; account: Account; connector: Connector }) {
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
      {editing && <EditAccount store={store} connector={connector} pack={pack} account={editing.account} last={mine.length < 2} close={() => setEditing(null)} />}
    </>
  );
}

function EditAccount({ store, connector, pack, account, last, close }: { store: Store; connector: Connector; pack: GamePack; account?: Account; last: boolean; close: () => void }) {
  const [sure, setSure] = useState(false);
  return (
    <Dialog title={account ? account.name : `Add an account for ${pack.name}`} onClose={close}>
      <form onSubmit={(e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        const name = String(f.get("name")).trim();
        const server = String(f.get("server"));
        const uid = String(f.get("uid") ?? "").replace(/\D/g, "");
        if (!name) return;
        if (account) void store.do({ do: "editAccount", accountId: account.id, name, server, uid });
        else void store.do({ do: "addAccount", account: { id: `${pack.id}-${Date.now().toString(36)}`, packId: pack.id, name, server, uid } });
        close();
      }}>
        <label for="acc-name">Name</label>
        <input id="acc-name" name="name" maxLength={40} required autocomplete="off" defaultValue={account?.name} />
        <label for="acc-server">Server</label>
        <select id="acc-server" name="server" defaultValue={account?.server ?? homeServer(pack)}>{pack.servers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select>
        {pack.connections.some((c) => connector.kind(c.id).needsUid) && <><label for="acc-uid">UID, only needed for your public profile</label><input id="acc-uid" name="uid" inputMode="numeric" maxLength={12} autocomplete="off" defaultValue={account?.uid} /></>}
        <div class="buttons"><button type="submit">{account ? "Save" : "Add"}</button><button type="button" class="quiet" onClick={close}>Cancel</button></div>
      </form>
      {account && !last && (sure
        ? <button type="button" class="danger" onClick={() => { void connector.forgetAll(pack, [account]).then(() => store.do({ do: "removeAccount", accountId: account.id }), (e: Error) => store.say(`The account is still here, because its login couldn't be erased. ${e.message}`)); close(); }}>Yes, delete {account.name} and its numbers</button>
        : <button type="button" class="danger" onClick={() => setSure(true)}>Remove this account…</button>)}
    </Dialog>
  );
}
