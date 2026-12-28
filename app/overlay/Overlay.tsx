import { useRef, useState } from "preact/hooks";
import { Frame } from "../../design/screens/Frame";
import { GamePage } from "../../design/screens/GamePage";
import { PictureLoader } from "../../design/screens/Picture";
import { FLOATS, Strip } from "../../design/screens/Over";
import type { Game } from "../../design/screens/types";
import type { OverlayMode, Store } from "../core/host";
import { CARDS, type AppState, type CardId } from "../core/types";
import { Collect } from "../map/Collect";
import { MapOver } from "../map/MapOver";
import { mapFor } from "../map/source";
import { dress, openGames } from "../ui/games";
import { useNow, useStore } from "../ui/hooks";
import { loadPicture, usePictures } from "../ui/pictures";

/** Draws nothing at all unless a slotted-in game is in front, or the person wants it on the desktop too. */
export function Overlay({ store, mode, done, letThrough }: { store: Store; mode: OverlayMode; done: () => void; letThrough?: (on: boolean) => void }) {
  const state = useStore(store);
  const now = useNow(mode.game !== null);
  const [page, go] = useState("today");
  // Only the full view shows pictures, so nothing is fetched for the thin bar.
  const pictures = usePictures(Object.keys(state.packs).filter((id) => state.packs[id]!.enabled), mode.deck && state.settings.pictures);
  const game = mode.game === null ? undefined : openGames(store, state, now, pictures).find((g) => mode.game === "" || g.pack.windowTitles.includes(mode.game!));
  if (!game) return null;
  const look = dress(state, game);
  const source = letThrough && mapFor(game.pack.id);
  // Never on the desktop: only while the game itself is in front.
  const collects = source && mode.game && <Collect store={store} accountId={game.account.id} source={source} />;

  if (mode.deck) {
    return (
      <div class="overlay deck">
        <PictureLoader.Provider value={state.settings.pictures ? loadPicture : null}>
          <Frame games={[game]} at={{ game: game.content.id, page }} go={(to) => go(to.page)} look={`solo ${look.class}`} style={look["data-style"]}
            end={<button type="button" class="back-to-game" onClick={done}>{mode.game ? "Back to the game" : "Close"}</button>}>
            <GamePage key={game.account.id} game={game} page={page} go={go} />
          </Frame>
        </PictureLoader.Provider>
        {collects}
      </div>
    );
  }
  if (mode.map && source) {
    return (
      <div class={`overlay map ${look.class}`} data-style={look["data-style"]}>
        <MapOver key={game.account.id} store={store} state={state} accountId={game.account.id} source={source} letThrough={letThrough} passes={mode.passes} close={done} />
        {collects}
      </div>
    );
  }
  const shown = CARDS.filter((c) => state.settings.cards[c].on && game.pack.features[c] !== "absent");
  return (
    <div class={`overlay ${mode.moving ? "moving" : ""} ${look.class}`} data-style={look["data-style"]}>
      {state.settings.bar && <Strip game={game} />}
      {collects}
      {shown.map((c) => <Card key={c} id={c} game={game} store={store} state={state} moving={mode.moving} />)}
      {mode.moving && <button type="button" class="close" onClick={done}>Done moving</button>}
    </div>
  );
}

function Card({ id, game, store, state, moving }: { id: CardId; game: Game; store: Store; state: AppState; moving: boolean }) {
  const Float = FLOATS[id];
  const saved = state.settings.cards[id];
  const [drag, setDrag] = useState<{ x: number; y: number } | null>(null);
  const grab = useRef({ dx: 0, dy: 0 });
  const { x, y } = drag ?? saved;
  const place = (e: PointerEvent) => {
    const el = e.currentTarget as HTMLElement;
    const box = el.parentElement!.getBoundingClientRect();
    const free = (size: number, own: number, at: number) => (size > own ? Math.min(1, Math.max(0, at / (size - own))) : 0);
    return {
      x: free(box.width, el.offsetWidth, e.clientX - box.left - grab.current.dx),
      y: free(box.height, el.offsetHeight, e.clientY - box.top - grab.current.dy),
    };
  };
  const by = (dx: number, dy: number) => store.do({ do: "card", card: id, change: { x: Math.min(1, Math.max(0, x + dx)), y: Math.min(1, Math.max(0, y + dy)) } });
  return (
    <div class="card float" tabIndex={moving ? 0 : undefined}
      // The same share of the card and of the screen line up, so a card can never leave the screen.
      style={{ left: `${x * 100}%`, top: `${y * 100}%`, transform: `translate(${-x * 100}%, ${-y * 100}%)` }}
      onKeyDown={(e) => {
        const step = { ArrowLeft: [-0.02, 0], ArrowRight: [0.02, 0], ArrowUp: [0, -0.02], ArrowDown: [0, 0.02] }[e.key];
        if (moving && step) { e.preventDefault(); void by(step[0]!, step[1]!); }
      }}
      onPointerDown={(e) => {
        if (!moving) return;
        const r = e.currentTarget.getBoundingClientRect();
        grab.current = { dx: e.clientX - r.left, dy: e.clientY - r.top };
        e.currentTarget.setPointerCapture(e.pointerId);
        setDrag({ x, y });
      }}
      onPointerMove={(e) => drag && setDrag(place(e))}
      onPointerUp={(e) => {
        if (!drag) return;
        void store.do({ do: "card", card: id, change: place(e) }).then(() => setDrag(null));
      }}
      onPointerCancel={() => setDrag(null)}>
      <Float game={game} />
    </div>
  );
}
