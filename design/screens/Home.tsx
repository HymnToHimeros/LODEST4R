import { Cover, Scene } from "./parts";
import type { ComponentChildren } from "preact";
import type { Game } from "./types";

/** Every game at a glance, then the next day in order. */
export function Home({ games, day, date, open, children }: { games: Game[]; day: string; date: string; open: (id: string) => void; children?: ComponentChildren }) {
  const next = games.flatMap((game) => game.content.next.map((n) => ({ ...n, game }))).sort((a, b) => a.hours - b.hours);
  return (
    <>
      <h1>{day}<small>{date}</small></h1>
      <div class="posters">
        {games.map((g) => {
          const { skin, content: { id, name, energies: [energy], headline, pulls } } = g;
          return (
            <button key={id} type="button" class={`poster skin-${skin.id}`} onClick={() => open(id)}>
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
    </>
  );
}
