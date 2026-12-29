import type { ComponentChildren } from "preact";
import { Icon } from "./Icons";
import { Star } from "./Orbit";
import { Glyph } from "./parts";
import { PrintCard } from "./Prints";
import type { Game } from "./types";

/** The thin bar on top of the running game. */
export function Strip({ game, step }: { game: Game; /** What comes next on the way through the games. */ step?: string }) {
  const c = game.content;
  const [e, ...more] = c.energies;
  return (
    <div class="strip" style={{ "--at": e ? Math.min(1, (e.now ?? 0) / e.cap) : 0 }}>
      {e && <span class="fills"><Glyph game={game} of={e.id} size={26} label={e.short} /><b>{e.now ?? "–"}</b><i>/{e.cap}</i></span>}
      {e && e.now !== null && <span>{e.full ? <>Full in <b>{e.full}</b></> : e.now < e.cap ? <>Not filling yet</> : <b>Full</b>}</span>}
      {more.map((x) => <span class="more" key={x.id}><Glyph game={game} of={x.id} size={22} label={x.short} /><b>{x.now ?? "–"}/{x.cap}</b></span>)}
      {c.timers[0] && <span class="more">{c.timers[0].name} <b>{c.timers[0].left}</b></span>}
      {step && <span class="step"><Icon of="route" /><b>{step}</b></span>}
      {e && <span class="run" aria-hidden="true"><Star /></span>}
    </div>
  );
}

/** One number on the game's own clock, small enough to float. */
function Small({ game, at, of, now, name, note }: { game: Game; at: number; of?: string; now: ComponentChildren; name: string; note: ComponentChildren }) {
  const { Dial } = game.skin;
  return <div class="small-clock"><Dial share={Math.min(1, at)}><b class={String(now).length > 3 ? "long" : ""}>{now}</b></Dial><div><h2><Glyph game={game} of={of} size={22} />{name}</h2><p>{note}</p></div></div>;
}

/** The cards. Each one is only its contents, so whoever shows it decides where it goes. */
export const FLOATS = {
  stamina: ({ game }: { game: Game }) => <>{game.content.energies.map((e) => <Small key={e.id} game={game} at={(e.now ?? 0) / e.cap} of={e.id} now={e.now ?? "–"} name={e.short} note={e.now === null ? "Type it in or connect it" : e.full ? <>Full in <b>{e.full}</b></> : e.now < e.cap ? "Not filling yet" : <b>Full</b>} />)}</>,
  resets: ({ game }: { game: Game }) => <><h2>Resets</h2><ul class="next">{game.content.timers.map((t) => <li key={t.name}><span>{t.name}</span><b>{t.left}</b></li>)}</ul></>,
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
    return b ? <Small game={game} at={b.since / b.hard} of={b.pays[0]?.id} now={b.since} name={b.name} note={b.soft !== undefined && b.since < b.soft ? <>Better odds from <b>{b.soft}</b></> : <>Certain at <b>{b.hard}</b></>} /> : null;
  },
  print: PrintCard,
};
