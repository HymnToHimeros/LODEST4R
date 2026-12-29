import { useEffect, useState } from "preact/hooks";
import type { Host, Store } from "../../core/host";
import type { AppState } from "../../core/types";
import { calm } from "../../../design/screens/move";
import { showOpening } from "../../../design/screens/Opening";
import { Star } from "../../../design/screens/Orbit";
import { Glyph } from "../../../design/screens/parts";
import type { Game } from "../../../design/screens/types";
import { Switch } from "../../ui/parts";

/** What happens before anybody has pressed anything. */
export function Starting({ host, store, state, games }: { host: Host; store: Store; state: AppState; games: Game[] }) {
  const { start, opening } = state.settings;
  const [along, know] = useState<boolean | null>(null);
  // Windows has a switch for this as well, so it is asked each time.
  useEffect(() => { void host.startsAlong?.().then(know, () => {}); }, [host]);
  const change = (on: boolean) => void host.startAlong!(on).then(() => know(on), (e: Error) => store.say(e.message));
  const at = games.some((g) => g.content.id === start) ? start : "home";
  const pick = (id: string) => void store.do({ do: "settings", change: { start: id } });
  return (
    <>
      {games.length > 1 && (
        <section>
          <h2>It opens on</h2>
          <div class="opens-on" role="radiogroup" aria-label="It opens on">
            <button type="button" role="radio" aria-checked={at === "home"} onClick={() => pick("home")}><span class="glyph all"><Star /></span>All games</button>
            {games.map((g) => <button key={g.content.id} type="button" role="radio" aria-checked={at === g.content.id} onClick={() => pick(g.content.id)}><Glyph game={g} of="game" size={64} />{g.content.name}</button>)}
          </div>
        </section>
      )}
      <section>
        <h2>With every start</h2>
        <ul class="rows">
          {along !== null && <li><span>Start together with Windows<small>It waits quietly in the tray, so reminders and listening are there before the first game is</small></span><Switch id="along-on" on={along} label="Start together with Windows" onChange={change} /></li>}
          <li>
            <span>The opening<small>The star draws its orbit and your games light up on it</small></span>
            <button type="button" class="quiet small" onClick={() => (calm() ? store.say("Movement is switched off, so there is no opening to show.") : showOpening())}>Show it</button>
            <Switch id="opening-on" on={opening} label="The opening" onChange={(on) => store.do({ do: "settings", change: { opening: on } })} />
          </li>
        </ul>
        <p class="note">Closing the window leaves LODEST4R in the tray beside the clock. Quit it from there.</p>
      </section>
    </>
  );
}
