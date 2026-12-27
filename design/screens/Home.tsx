import { Scene } from "./parts";
import type { Game } from "./types";

/** Every game at a glance, then the next day in order. */
export function Home({ games, day, date, open }: { games: Game[]; day: string; date: string; open: (id: string) => void }) {
  const next = games.flatMap((game) => game.content.next.map((n) => ({ ...n, game }))).sort((a, b) => a.hours - b.hours);
  return (
    <>
      <h1>{day}<small>{date}</small></h1>
      <div class="posters">
        {games.map((g) => {
          const { skin, content: { energy, headline } } = g;
          return (
            <button key={skin.id} type="button" class={`poster skin-${skin.id}`} onClick={() => open(skin.id)}>
              <Scene game={g} />
              <span class="poster-dial"><skin.Dial share={energy.now / energy.cap}><b>{energy.now}</b></skin.Dial></span>
              <span class="poster-text">
                <span class="poster-name">{skin.name}</span>
                <span>{energy.short} full in <strong>{energy.full}</strong></span>
                <span>{headline}</span>
              </span>
            </button>
          );
        })}
      </div>
      <section class="ahead">
        <h2>The next day</h2>
        <ol>
          {next.map((n) => (
            <li key={n.game.skin.id + n.what} class={`skin-${n.game.skin.id}`}>
              <time>{n.time}</time><span class="pin"><n.game.skin.Mark /></span><p>{n.what}<small>{n.game.skin.name}</small></p>
            </li>
          ))}
        </ol>
      </section>
    </>
  );
}
