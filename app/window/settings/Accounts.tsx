import { useState } from "preact/hooks";
import type { Store } from "../../core/host";
import { helpNow, offsetOf } from "../../core/flow";
import type { Account, AppState, GamePack } from "../../core/types";
import { Glyph } from "../../../design/screens/parts";
import type { Game } from "../../../design/screens/types";
import type { Connector } from "../../ui/connections";
import { EditAccount, nameOf } from "../Accounts";

/** Every account of every game, and who looks after it. */
export function AccountList({ store, state, connector, games, manage }: { store: Store; state: AppState; connector: Connector; games: Game[]; manage: (gameId: string) => void }) {
  const [editing, edit] = useState<{ pack: GamePack; account?: Account } | null>(null);
  const open = async (pack: GamePack, a: Account) => { if (state.active[pack.id] !== a.id) await store.do({ do: "useAccount", packId: pack.id, accountId: a.id }); manage(pack.id); };
  return (
    <>
      <h2>Accounts</h2>
      {games.map((game) => {
        const { pack } = state.packs[game.content.id]!;
        const mine = state.accounts.filter((a) => a.packId === pack.id);
        return (
          <section key={pack.id} class="of-game" aria-label={pack.name}>
            <header><Glyph game={game} of="game" size={44} /><h3>{pack.name}</h3><button type="button" class="link" onClick={() => edit({ pack })}>Add an account</button></header>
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
          </section>
        );
      })}
      {editing && <EditAccount store={store} connector={connector} pack={editing.pack} account={editing.account} last={state.accounts.filter((a) => a.packId === editing.pack.id).length < 2} close={() => edit(null)} />}
    </>
  );
}

