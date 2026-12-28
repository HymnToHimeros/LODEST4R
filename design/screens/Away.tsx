import { useEffect, useRef, useState } from "preact/hooks";
import { Icon } from "./Icons";
import { Star } from "./Orbit";
import { Glyph } from "./parts";
import { Picture } from "./Picture";
import type { AwayView, Game } from "./types";

/** One line about what happened by itself. Pressed, it tells all of it, and then it is gone. */
export function Away({ away, games, read, open }: { away: AwayView; games: Game[]; read: () => void; open: (game: string) => void }) {
  const [telling, tell] = useState(false);
  return (
    <>
      <button type="button" class="away-line" onClick={() => tell(true)}><Star /><span>Since {away.since}</span><strong>{away.line}</strong><em>See all<Icon of="on" /></em></button>
      {telling && <Told away={away} games={games} open={open} close={() => { tell(false); read(); }} />}
    </>
  );
}

function Told({ away, games, open, close }: { away: AwayView; games: Game[]; open: (game: string) => void; close: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  // It stays as it was when it was opened.
  const [{ since, games: parts }] = useState(away);
  useEffect(() => { dialog.current?.showModal(); }, []);
  return (
    <dialog class="told" ref={dialog} aria-label="While you were away" onClose={close} onClick={(e) => e.target === dialog.current && dialog.current?.close()}>
      <header><h2>While you were away</h2><p>Since {since}</p></header>
      <div class="told-games">{parts.map((p) => {
        const game = games.find((g) => g.content.id === p.game);
        return game && (
          <section key={p.game} class={`told-game skin-${game.skin.id}`}>
            <header><Glyph game={game} of="game" size={40} /><h3>{game.content.name}</h3>{p.pulls && <p><span>{p.pulls.was}</span><Icon of="on" /><b>{p.pulls.now}</b> {p.pulls.words}</p>}</header>
            <ul>{p.news.map((x) => (
              <li key={x.id} class={x.bad ? "bad" : ""}>
                {x.face && <Picture of={x.face} width={44} class="round" />}
                <p>{x.text}{x.note && <small>{x.note}</small>}</p>
                {x.gives && <b>{x.gives}</b>}
                <small class="certain">{x.sure}</small>
              </li>
            ))}</ul>
            <button type="button" class="link" onClick={() => { dialog.current?.close(); open(p.game); }}>Open {game.content.short}</button>
          </section>
        );
      })}</div>
      <div class="buttons"><button type="button" onClick={() => dialog.current?.close()}>Got it</button></div>
    </dialog>
  );
}
