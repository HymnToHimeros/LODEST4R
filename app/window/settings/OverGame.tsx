import { useMemo, useState } from "preact/hooks";
import type { Store } from "../../core/host";
import { newState } from "../../core/state";
import { CARDS, type AppState, type CardId, type Settings } from "../../core/types";
import { useApart } from "../../overlay/apart";
import { Card } from "../../overlay/Overlay";
import { Strip } from "../../../design/screens/Over";
import { Glyph } from "../../../design/screens/parts";
import type { Game } from "../../../design/screens/types";
import { dress, solid, wear } from "../../ui/games";
import { Slide, Switch } from "../../ui/parts";

const NAMES: Record<CardId, string> = { stamina: "Stamina", resets: "Resets", checklist: "Checklist", pulls: "Pulls", print: "Blueprint" };

/** The game's screen in small, with the real bar and the real cards on it. Whatever is changed here shows at once. */
export function OverGame({ store, state, games }: { store: Store; state: AppState; games: Game[] }) {
  const s = state.settings;
  const [id, look] = useState("");
  const game = games.find((g) => g.content.id === id) ?? games[0];
  const set = (change: Partial<Settings>) => void store.do({ do: "settings", change });
  const first = useMemo(() => newState().settings.cards, []);
  const moved = CARDS.some((c) => s.cards[c].x !== first[c].x || s.cards[c].y !== first[c].y);
  const back = () => void store.do(...CARDS.map((card) => ({ do: "card" as const, card, change: { x: first[card].x, y: first[card].y } })));
  const pinned = game?.content.works?.pinned !== undefined;
  const has = (c: CardId) => (c === "print" ? pinned : game !== undefined && state.packs[game.content.id]?.pack.features[c] !== "absent");
  const shown = CARDS.filter((c) => s.cards[c].on && has(c));
  const worn = dress(state, game);
  const lies = useApart(`${game?.content.id} ${JSON.stringify([s.cards, s.size.over])}`);
  return (
    <>
      <section>
        <h2>Over the game</h2>
        {game && (
          <figure class="screen">
            <div class="glass">
              <img src={game.skin.scene} alt="" />
              <div ref={lies} class={`overlay moving ${worn.class}`} data-style={worn["data-style"]}>
                {s.bar && <Strip game={game} />}
                {shown.map((c) => <Card key={c} id={c} game={game} store={store} state={state} moving />)}
              </div>
            </div>
            <figcaption>
              <p>{shown.length ? <>Drag a card to where you want it. In the game itself, <b>{s.hotkeys.move}</b> does the same.</> : "No card lies over your game right now."}</p>
              {moved && <button type="button" class="link" onClick={back}>Back to where they were at first</button>}
              {games.length > 1 && <div class="which" role="group" aria-label="Shown for">{games.map((g) => <button key={g.content.id} type="button" aria-pressed={g === game} title={g.content.name} aria-label={g.content.name} onClick={() => look(g.content.id)}><Glyph game={g} of="game" size={30} /></button>)}</div>}
            </figcaption>
          </figure>
        )}
        <div class="chips many" role="group" aria-label="What lies there">
          <button type="button" id="bar-on" aria-pressed={s.bar} onClick={() => set({ bar: !s.bar })}>Thin bar</button>
          {CARDS.map((c) => <button key={c} type="button" id={`card-${c}`} aria-pressed={s.cards[c].on} title={c === "print" && !pinned ? "It shows once a blueprint is put over the game" : undefined} onClick={() => store.do({ do: "card", card: c, change: { on: !s.cards[c].on } })}>{NAMES[c]}</button>)}
        </div>
      </section>
      <section>
        <h2>How it lies there</h2>
        <Slide id="over-size" label="Size of the bar and the cards" value={s.size.over} from={70} to={150} says={(n) => `${n}%`} now={(over) => wear({ motion: s.motion, size: { ...s.size, over } })} set={(over) => set({ size: { ...s.size, over } })} />
        <Slide id="solid-over" label="Shade behind the words" value={s.solid.over} says={(n) => (n === 0 ? "Only the words" : `${n}%`)} now={(over) => solid({ over })} set={(over) => set({ solid: { ...s.solid, over } })} />
        <ul class="rows">
          <li><span>Show it on the desktop too<small>Without a game, on the main screen</small></span><Switch id="desktop-on" on={s.onDesktop} label="Show it on the desktop too" onChange={(onDesktop) => set({ onDesktop })} /></li>
        </ul>
      </section>
    </>
  );
}
