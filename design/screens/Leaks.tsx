import { useKept } from "./parts";
import type { Game } from "./types";

export function Leaks({ game }: { game: Game }) {
  const [on, set] = useKept("leaks", true);
  const { Mark } = game.skin;
  return (
    <>
      <div class="big-switch">
        <label for="leaks">Show leaks</label>
        <button id="leaks" type="button" role="switch" aria-checked={on} aria-label="Show leaks" class="switch" onClick={() => set(!on)}><i /></button>
      </div>
      {on ? (
        <ol class="coming">
          {game.content.leaks.map((v) => (
            <li key={v.version}>
              <header><span class="pin"><Mark /></span><h2>{v.version}</h2><p>{v.when}</p></header>
              <ul>{v.items.map((i) => <li key={i.name} class="panel"><small>{i.kind}</small><h3>{i.name}</h3><p>{i.note}</p><span class="tag">Leaked, unconfirmed</span></li>)}</ul>
            </li>
          ))}
        </ol>
      ) : <p class="quiet-line">Leaks are hidden everywhere, the overlay included.</p>}
    </>
  );
}
