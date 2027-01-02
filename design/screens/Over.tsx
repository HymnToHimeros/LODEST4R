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

/** One number on the game's own clock: a watch lying on the game, with all it has to say on its face. */
function Watch({ game, at, of, now, name, note }: { game: Game; at: number; of?: string; now: ComponentChildren; name: string; note: ComponentChildren }) {
  const { Dial } = game.skin;
  return <div class="timepiece"><Dial share={Math.min(1, at)}><Glyph game={game} of={of} size={26} label={name} /><b class={String(now).length > 3 ? "long" : ""}>{now}</b><small>{note}</small></Dial></div>;
}

/** What a list is about, its number, and under both the line with the star where things stand. */
const Lead = ({ name, now, at }: { name: string; now?: ComponentChildren; at: number }) => <header class="on-line" style={{ "--at": Math.max(0, Math.min(1, at)) }}><h2>{name}</h2><b>{now}</b><span class="run" aria-hidden="true"><Star /></span></header>;

/** The cards. Each one is only its contents, so whoever shows it decides where it goes. */
export const FLOATS = {
  stamina: ({ game }: { game: Game }) => <>{game.content.energies.map((e) => <Watch key={e.id} game={game} at={(e.now ?? 0) / e.cap} of={e.id} now={e.now ?? "–"} name={e.short} note={e.now === null ? "not known yet" : e.full ? <>full in <b>{e.full}</b></> : e.now < e.cap ? "not filling yet" : <b>Full</b>} />)}</>,
  resets: ({ game }: { game: Game }) => {
    const [first, ...more] = game.content.timers;
    return first ? <><Lead name={first.name} now={first.left} at={first.share} /><ul class="next">{more.map((t) => <li key={t.name}><span>{t.name}</span><b>{t.left}</b></li>)}</ul></> : null;
  },
  checklist: ({ game }: { game: Game }) => {
    const all = game.content.lists.flatMap((l) => l.items), open = all.filter((i) => (i.done ?? 0) < (i.times ?? 1));
    return (
      <>
        <Lead name={open.length ? "Still to do" : "All done"} now={open.length || ""} at={all.length ? 1 - open.length / all.length : 1} />
        {open.length > 0 && (
          <ul class="todo">
            {open.slice(0, 4).map((i) => <li key={i.id}>{i.name}{(i.times ?? 1) > 1 && <b>{i.done ?? 0}/{i.times}</b>}</li>)}
            {open.length > 4 && <li class="rest">and {open.length - 4} more</li>}
          </ul>
        )}
      </>
    );
  },
  pulls: ({ game }: { game: Game }) => {
    const b = game.content.pulls?.banners[0];
    return b ? <Watch game={game} at={b.since / b.hard} of={b.pays[0]?.id} now={b.since} name={b.name} note={b.soft !== undefined && b.since < b.soft ? <>better odds from <b>{b.soft}</b></> : <>certain at <b>{b.hard}</b></>} /> : null;
  },
  print: PrintCard,
};
