import type { ComponentChildren } from "preact";
import { useState } from "preact/hooks";
import { Cover, Scene } from "./parts";
import type { Game } from "./types";

/** Every game at a glance, then the next day in order. */
export function Home({ games, day, date, open: enter, children }: { games: Game[]; day: string; date: string; open: (id: string) => void; children?: ComponentChildren }) {
  const next = games.flatMap((game) => game.content.next.map((n) => ({ ...n, game }))).sort((a, b) => a.hours - b.hours);
  // Whatever was ticked here stays in sight, so a slip can be taken back.
  const [ticked, remember] = useState<string[]>([]);
  const [all, show] = useState(false);
  const open = games.flatMap((game) => game.content.lists.filter((l) => l.daily).flatMap((l) => l.items).filter((i) => (i.done ?? 0) < (i.times ?? 1) || ticked.includes(game.content.id + i.id)).map((i) => ({ i, game, whole: (i.done ?? 0) >= (i.times ?? 1) })));
  const known = games.some((g) => g.content.lists.some((l) => l.daily));
  return (
    <>
      <h1>{day}<small>{date}</small></h1>
      <div class={`posters ${games.length > 3 ? "many" : games.length === 2 ? "two" : ""}`}>
        {games.map((g) => {
          const { skin, content: { id, name, energies: [energy], headline, pulls } } = g;
          return (
            <button key={id} type="button" class={`poster skin-${skin.id}`} onClick={() => enter(id)}>
              <Scene game={g} />
              <Cover game={g} />
              {energy && <span class="poster-dial"><skin.Dial share={(energy.now ?? 0) / energy.cap}><b>{energy.now ?? "–"}</b></skin.Dial></span>}
              <span class="poster-text">
                <span class="poster-name">{name}</span>
                {energy && (energy.now === null ? <span>{energy.short} not typed in yet</span> : energy.full ? <span>{energy.short} full in <strong>{energy.full}</strong></span> : energy.now < energy.cap ? <span>{energy.short} isn't filling yet</span> : <span><strong>{energy.short} is full</strong></span>)}
                {headline && <span>{headline}</span>}
                {pulls && pulls.banners[0]!.saved > 0 && <span>{pulls.banners[0]!.saved} {(pulls.banners[0]!.saved === 1 ? pulls.one : pulls.many).toLowerCase()} saved</span>}
              </span>
            </button>
          );
        })}
      </div>
      {children}
      <div class="panels ahead-of-you">
      {known && <section class="ahead">
        <h2>Still to do today</h2>
        {open.length > 0 ? (
          <ul class="checks">
            {open.slice(0, all ? open.length : 8).map(({ i, game, whole }) => (
              <li key={game.content.id + i.id} class={`skin-${game.skin.id}`}>
                <button type="button" class="tick" aria-pressed={whole} onClick={() => { remember([...ticked, game.content.id + i.id]); game.act.tick(i.id, whole ? 0 : (i.done ?? 0) + 1); }}>
                  <i style={{ "--at": (i.done ?? 0) / (i.times ?? 1) }} />
                  <span>{i.name}{i.note && <small>{i.note}</small>}</span>
                  {(i.times ?? 1) > 1 && <small>{i.done ?? 0} of {i.times}</small>}
                  <span class="pin" title={game.content.name}><game.skin.Mark /></span>
                </button>
              </li>
            ))}
          </ul>
        ) : <p class="note">Everything is done. Enjoy your day.</p>}
        {open.length > 8 && <button type="button" class="link" onClick={() => show(!all)}>{all ? "Show fewer" : `Show all ${open.length}`}</button>}
      </section>}
      {next.length > 0 && <section class="ahead">
        <h2>The next day</h2>
        <ol>
          {next.map((n) => (
            <li key={n.game.content.id + n.what} class={`skin-${n.game.skin.id}`}>
              <time>{n.time}</time><span class="pin"><n.game.skin.Mark /></span><p>{n.what}<small>{n.game.content.name}</small></p>
            </li>
          ))}
        </ol>
      </section>}
      </div>
    </>
  );
}
