import type { Store } from "../core/host";
import { visibleLeaks } from "../core/state";
import type { AppState } from "../core/types";
import { Switch } from "../ui/parts";

export function Leaks({ store, state }: { store: Store; state: AppState }) {
  const on = state.settings.showLeaks;
  const leaks = visibleLeaks(state);
  return (
    <>
      <h1>Leaks</h1>
      <div class="big-switch">
        <label for="leaks-on">Show leaks everywhere in LODEST4R</label>
        <Switch id="leaks-on" on={on} label="Show leaks" onChange={(v) => store.do({ do: "settings", change: { showLeaks: v } })} />
      </div>
      {!on && <p>Leaks are hidden in the app, the overlay and any connected app.</p>}
      {on && !leaks.length && <p>Nothing leaked for the games you have switched on.</p>}
      {leaks.map((l) => (
        <article class="leak" key={l.id}>
          <span class="tag">Leaked, unconfirmed</span>
          <h2>{l.name}</h2>
          <p>{l.note}</p>
          <p class="source">{l.kind} for {state.packs[l.packId]!.pack.name}, version {l.version}. {l.url ? <a href={l.url}>{l.source}</a> : l.source}, {l.fetched}.</p>
        </article>
      ))}
    </>
  );
}
