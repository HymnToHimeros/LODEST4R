import { Energy } from "./Today";
import { Line, Tick } from "./parts";
import type { Game } from "./types";

/** What sits on top of the running game: a thin bar, and cards if you want them. */
export function Over({ game, cards }: { game: Game; cards: boolean }) {
  const { skin, content: c } = game;
  const b = c.pulls.banners[0]!;
  const daily = c.lists[0]!;
  return (
    <div class="over">
      <div class="strip">
        <span class="pin"><skin.Mark /></span>
        <span>{c.energy.short} <b>{c.energy.now}/{c.energy.cap}</b></span>
        <span>Full in <b>{c.energy.full}</b></span>
        <span class="more">Reset <b>{daily.ends.replace("ends in ", "")}</b></span>
      </div>
      {cards && (
        <div class="cards">
          <section class="float"><Energy game={game} small /></section>
          <section class="float"><h2>{daily.name}</h2><ul class="checks">{daily.items.slice(0, 3).map((i) => <Tick key={i.name} id={`${skin.id}/${daily.name}/${i.name}`} {...i} />)}</ul></section>
          <section class="float"><h2>{b.name}</h2><Line game={game} at={b.since / b.hard} soft={b.soft / b.hard} /><p><b>{b.since}</b> of {b.hard}</p></section>
        </div>
      )}
    </div>
  );
}
