import { Toggle } from "./parts";
import type { Game } from "./types";

export function Leaks({ game }: { game: Game }) {
  const { skin: { Mark }, content: { leaksOn: on, leaks }, act } = game;
  return (
    <>
      <Toggle id="leaks" label="Show leaks" on={on} change={act.showLeaks} />
      {!on ? <p class="quiet-line">Leaks are hidden everywhere, the overlay included. Turn this on to see upcoming versions, characters and banners here, always marked as leaked.</p> : !leaks.length ? <p class="quiet-line">Nothing has come in yet. Upcoming versions, characters and banners appear here once the leak server is running.</p> : (
        <ol class="coming">
          {leaks.map((v) => (
            <li key={v.version}>
              <header><span class="pin"><Mark /></span><h2>{v.version}</h2>{v.when && <p>{v.when}</p>}</header>
              <ul>{v.items.map((i) => <li key={i.name} class="panel"><small>{i.kind}</small><h3>{i.name}</h3><p>{i.note}</p>{i.source && <small>{i.source}</small>}<span class="tag">Leaked, unconfirmed</span></li>)}</ul>
            </li>
          ))}
        </ol>
      )}
    </>
  );
}
