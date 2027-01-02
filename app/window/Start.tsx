import { useState } from "preact/hooks";
import { Star } from "../../design/screens/Orbit";
import { Picture } from "../../design/screens/Picture";
import { skinFor } from "../../design/skins";
import type { Store } from "../core/host";
import type { AppState } from "../core/types";
import { available, homeServer } from "../ui/catalog";

/** The first thing anybody sees: which games are yours? */
export function Start({ store, state, icons, own, signIn }: { store: Store; state: AppState; icons: (id: string) => string | undefined; /** Opens the page where a game can come from a file. */ own: () => void; /** For somebody who has an account. Their games then come by themselves. */ signIn?: () => void }) {
  const [mine, pick] = useState<string[]>([]);
  const games = available.filter((p) => !p.madeUp).map((pack) => ({ pack, skin: skinFor(pack.id) })).sort((a, b) => a.skin.order - b.skin.order);
  async function begin() {
    for (const { pack } of games.filter((g) => mine.includes(g.pack.id))) {
      await store.do(state.packs[pack.id] ? { do: "togglePack", packId: pack.id, on: true } : { do: "addPack", pack, server: homeServer(pack) });
    }
  }
  return (
    <div class="first">
      <header><Star /><h1>Which games do you play?</h1><p>Pick yours. You can add or remove one at any time.</p></header>
      <div class="choose" role="group" aria-label="Games">
        {games.map(({ pack, skin }) => {
          const on = mine.includes(pack.id);
          return (
            <button key={pack.id} type="button" class={`pick own skin-${skin.id}`} aria-pressed={on} onClick={() => pick(on ? mine.filter((x) => x !== pack.id) : [...mine, pack.id])}>
              <img class="scene" src={skin.scene} alt="" style={{ objectPosition: `${skin.focus}% 40%` }} />
              <span class="badge"><i class="pin"><skin.Mark /></i><Picture of={icons(pack.id)} width={60} /></span>
              <strong>{pack.name}</strong>
              <i class="yes"><Star /></i>
            </button>
          );
        })}
      </div>
      <footer><button type="button" disabled={!mine.length} onClick={() => void begin()}>{mine.length > 1 ? `Begin with ${mine.length} games` : "Begin"}</button>{signIn && <button type="button" class="link" onClick={signIn}>I have a LODEST4R account</button>}<button type="button" class="link" onClick={own}>Add a game from a file</button></footer>
    </div>
  );
}
