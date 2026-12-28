import { Star } from "./Orbit";
import { Glyph } from "./parts";
import { PrintCard } from "./Prints";
import { Pity } from "./Pulls";
import { Energy, Timers } from "./Today";
import type { Game } from "./types";

/** The thin bar on top of the running game. */
export function Strip({ game }: { game: Game }) {
  const c = game.content;
  const [e, ...more] = c.energies;
  return (
    <div class="strip" style={{ "--at": e ? Math.min(1, (e.now ?? 0) / e.cap) : 0 }}>
      {e && <span class="fills"><Glyph game={game} of={e.id} size={26} label={e.short} /><b>{e.now ?? "–"}</b><i>/{e.cap}</i></span>}
      {e && e.now !== null && <span>{e.full ? <>Full in <b>{e.full}</b></> : e.now < e.cap ? <>Not filling yet</> : <b>Full</b>}</span>}
      {more.map((x) => <span class="more" key={x.id}><Glyph game={game} of={x.id} size={22} label={x.short} /><b>{x.now ?? "–"}/{x.cap}</b></span>)}
      {c.timers[0] && <span class="more">{c.timers[0].name} <b>{c.timers[0].left}</b></span>}
      {e && <span class="run" aria-hidden="true"><Star /></span>}
    </div>
  );
}

/** The cards. Each one is only its contents, so whoever shows it decides where it goes. */
export const FLOATS = {
  stamina: ({ game }: { game: Game }) => <>{game.content.energies.map((e) => <Energy key={e.id} game={game} energy={e} small />)}</>,
  resets: ({ game }: { game: Game }) => <><h2>Resets</h2><Timers game={game} /></>,
  checklist: ({ game }: { game: Game }) => {
    const open = game.content.lists.flatMap((l) => l.items).filter((i) => (i.done ?? 0) < (i.times ?? 1));
    return (
      <>
        <h2>Still to do</h2>
        <ul class="todo">
          {open.slice(0, 4).map((i) => <li key={i.id}>{i.name}{(i.times ?? 1) > 1 && <b>{i.done ?? 0}/{i.times}</b>}</li>)}
          {open.length > 4 && <li class="rest">and {open.length - 4} more</li>}
          {!open.length && <li class="rest">All done</li>}
        </ul>
      </>
    );
  },
  pulls: ({ game }: { game: Game }) => {
    const b = game.content.pulls?.banners[0];
    return b ? <><h2>{b.name}</h2><Pity game={game} banner={b} /><p><b>{b.since}</b> of {b.hard}</p></> : null;
  },
  print: PrintCard,
};
