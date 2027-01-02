import { useState } from "preact/hooks";
import type { Store } from "../../core/host";
import { helpNow, offsetOf } from "../../core/flow";
import type { Account, AppState } from "../../core/types";
import type { Game } from "../../../design/screens/types";
import type { Connector } from "../../ui/connections";
import { EditAccount, nameOf } from "../Accounts";

/** Every account of one game, and who looks after it. */
export function AccountsOf({ store, state, connector, game, manage }: { store: Store; state: AppState; connector: Connector; game: Game; manage: (gameId: string) => void }) {
  const [editing, edit] = useState<{ account?: Account } | null>(null);
  const { pack } = state.packs[game.content.id]!, mine = state.accounts.filter((a) => a.packId === pack.id);
  const open = async (a: Account) => { if (state.active[pack.id] !== a.id) await store.do({ do: "useAccount", packId: pack.id, accountId: a.id }); manage(pack.id); };
  return (
    <>
      <h3>{mine.length === 1 ? "Your account" : "Your accounts"}</h3>
      <ul class="rows">
        {mine.map((a) => {
          const help = state.data[a.id] && helpNow(pack, offsetOf(pack, a), state.data[a.id]!, Date.now());
          return (
            <li key={a.id}>
              <span>{nameOf(pack, a)}<small>{[a.uid && `UID ${a.uid}`, pack.rewards && (help ? `${help.who || "Somebody else"} looks after it` : "You play it yourself")].filter(Boolean).join(". ")}</small></span>
              <button type="button" class="quiet small" aria-label={`Change ${a.name} in ${pack.name}`} onClick={() => edit({ account: a })}>Change</button>
              {pack.rewards && <button type="button" class="quiet small" aria-label={`Account manager for ${a.name} in ${pack.name}`} onClick={() => void open(a)}>Account manager</button>}
            </li>
          );
        })}
      </ul>
      <button type="button" class="link" onClick={() => edit({})}>Add another account</button>
      {editing && <EditAccount store={store} connector={connector} pack={pack} account={editing.account} last={mine.length < 2} close={() => edit(null)} />}
    </>
  );
}
