import { useEffect, useMemo, useRef, useState } from "preact/hooks";
import { Desk } from "../../design/screens/Desk";
import { Frame } from "../../design/screens/Frame";
import { Icon } from "../../design/screens/Icons";
import { GamePage } from "../../design/screens/GamePage";
import { PictureLoader } from "../../design/screens/Picture";
import { FLOATS, Strip } from "../../design/screens/Over";
import { ToolsHere, type Tools } from "../../design/screens/Prints";
import type { Game } from "../../design/screens/types";
import type { GuideWindow, OverlayMode, Reader, Speaker, Store } from "../core/host";
import { CARDS, type AppState, type CardId } from "../core/types";
import { Collect } from "../map/Collect";
import { MapOver } from "../map/MapOver";
import { hold, mouse } from "../map/look";
import { useApart } from "./apart";
import { Glance } from "./Glance";
import { LookUp } from "./LookUp";
import { Voice } from "./Voice";
import { mapFor } from "../map/source";
import { dress, openGames, solid, wear } from "../ui/games";
import type { Lists } from "../ui/lists";
import type { Teams } from "../ui/teams";
import { stepNow } from "../ui/whole";
import { useNow, useStore } from "../ui/hooks";
import { loadOwn, loadPicture, usePictures } from "../ui/pictures";

/** Draws nothing at all unless a slotted-in game is in front, or the person wants it on the desktop too. */
export function Overlay({ store, mode, done, copy, reader, guide: pages, speaker, teams, lists, inGame }: { store: Store; mode: OverlayMode; done: () => void; copy?: Tools["copy"]; /** Reads the screen. Missing where nothing can. */ reader?: Reader; /** The small window with a website. */ guide?: GuideWindow; speaker?: Speaker; /** The teams the window worked out. */ teams?: Teams; lists?: Lists; /** On Windows. The preview page can't reach a map. */ inGame?: boolean }) {
  const state = useStore(store);
  const now = useNow(mode.game !== null);
  const [page, go] = useState("today");
  useEffect(() => solid(state.settings.solid), [state.settings.solid]);
  useEffect(() => wear(state.settings), [state.settings.motion, state.settings.size]);
  const cards = useApart(`${mode.game} ${mode.deck} ${mode.map} ${mode.desk} ${JSON.stringify([state.settings.cards, state.settings.size.over])}`);
  const tools = useMemo<Tools>(() => ({ copy }), [copy]);
  // Only the big views show pictures of things, so nothing is looked up for the thin bar and the cards.
  const pictures = usePictures(Object.keys(state.packs).filter((id) => state.packs[id]!.enabled), state.settings.pictures, !mode.deck && !mode.desk);
  const { turn } = store;
  // Teams, events and rewards are only on the big view.
  const games = useMemo(() => (mode.game === null ? [] : openGames(store, state, now, pictures, undefined, mode.deck ? teams : undefined, mode.deck ? lists : undefined)), [store, state, now, pictures, mode.game === null, mode.deck, teams, lists, turn]);
  const game = games.find((g) => mode.game === "" || g.pack.windowTitles.includes(mode.game!));
  if (!game) return null;
  const look = dress(state, game), step = stepNow(state);
  const load = state.settings.pictures ? loadPicture : loadOwn;
  const source = inGame && mapFor(game.pack.id);
  // Never on the desktop: only while the game itself is in front.
  const collects = source && mode.game && <Collect store={store} accountId={game.account.id} source={source} />;

  const voice = mode.voice && speaker && <Voice key={game.pack.id} pack={game.pack} speaker={speaker} settings={state.settings} />;

  if (mode.deck) {
    return (
      <div class="overlay deck">
        <PictureLoader.Provider value={load}><ToolsHere.Provider value={tools}>
          <Frame games={[game]} at={{ game: game.content.id, page }} go={(to) => go(to.page)} look={`solo ${look.class}`} style={look["data-style"]}
            end={<button type="button" class="back-to-game" onClick={done}>{mode.game ? "Back to the game" : "Close"}</button>}>
            {step && (
              <aside class="step-line" aria-label="Your route">
                <Icon of="route" /><p><strong>{step.name}</strong><small>{step.packId === game.pack.id ? `Step ${step.at} of ${step.of}` : `Step ${step.at} of ${step.of}, in ${step.game}`}</small></p>
                <button type="button" onClick={() => void store.do({ do: "step", how: "yes" })}>Done</button>
                <button type="button" class="quiet" onClick={() => void store.do({ do: "step", how: "left" })}>Leave it out</button>
              </aside>
            )}
            <GamePage key={game.account.id} game={game} page={page} go={go} />
          </Frame>
        </ToolsHere.Provider></PictureLoader.Provider>
        {collects}{voice}
      </div>
    );
  }
  if (mode.map && source) {
    return (
      <div class={`overlay map ${look.class}`} data-style={look["data-style"]}>
        <MapOver key={game.account.id} store={store} state={state} accountId={game.account.id} source={source} regions={game.pack.collection?.regions} close={done} />
        {collects}{voice}
      </div>
    );
  }
  const { works, guide } = game.content;
  const desk = mode.desk && (works?.sharing || guide);
  const has = (c: CardId) => (c === "print" ? works?.pinned !== undefined : game.pack.features[c] !== "absent");
  // Beside the open panel only the blueprint stays, so nothing lies on top of anything.
  // While gear is looked at, the cards make room for it.
  const shown = CARDS.filter((c) => !mode.look && !mode.find && !mode.bare && state.settings.cards[c].on && has(c) && (!desk || c === "print"));
  return (
    <div ref={cards} class={`overlay ${mode.moving ? "moving" : ""} ${look.class}`} data-style={look["data-style"]}>
      {collects}
      <PictureLoader.Provider value={load}><ToolsHere.Provider value={tools}>
        {mode.look && reader && <Glance key={game.account.id} game={game} store={store} state={state} reader={reader} keys={state.settings.hotkeys.look} />}
        {state.settings.bar && !desk && !mode.find && !mode.bare && <Strip game={game} step={step && (step.packId === game.pack.id ? step.name : `Next: ${step.game}`)} />}
        {shown.map((c) => <Card key={c} id={c} game={game} store={store} state={state} moving={mode.moving} />)}
        {desk && <Desk key={game.account.id} game={game} close={done} shortcut={state.settings.hotkeys.desk} {...(inGame && { mouse, hold })} />}
      </ToolsHere.Provider></PictureLoader.Provider>
      {pages && game.pack.lookup && <LookUp key={`find ${game.pack.id}`} store={store} state={state} pack={game.pack} guide={pages} on={mode.find} close={done} />}
      {voice}
      {mode.moving && <button type="button" class="close" onClick={done}>Done moving</button>}
    </div>
  );
}

/** How wide the blueprint over the game can be. */
const WIDTHS = [260, 360, 520];

export function Card({ id, game, store, state, moving }: { id: CardId; game: Game; store: Store; state: AppState; moving: boolean }) {
  const Float = FLOATS[id];
  const saved = state.settings.cards[id];
  const [drag, setDrag] = useState<{ x: number; y: number } | null>(null);
  const grab = useRef({ dx: 0, dy: 0 });
  const { x, y } = drag ?? saved;
  const { works } = game.content;
  const place = (e: PointerEvent) => {
    const el = e.currentTarget as HTMLElement;
    // As they are seen, because the cards can be made larger and Settings shows the whole screen in small.
    const box = el.parentElement!.getBoundingClientRect(), own = el.getBoundingClientRect();
    const free = (size: number, own: number, at: number) => (size > own ? Math.min(1, Math.max(0, at / (size - own))) : 0);
    return {
      x: free(box.width, own.width, e.clientX - box.left - grab.current.dx),
      y: free(box.height, own.height, e.clientY - box.top - grab.current.dy),
    };
  };
  const by = (dx: number, dy: number) => store.do({ do: "card", card: id, change: { x: Math.min(1, Math.max(0, x + dx)), y: Math.min(1, Math.max(0, y + dy)) } });
  return (
    <div class={`card float is-${id}`} tabIndex={moving ? 0 : undefined}
      // The same share of the card and of the screen line up, so a card can never leave the screen.
      style={{ left: `${x * 100}%`, top: `${y * 100}%`, transform: `translate(${-x * 100}%, ${-y * 100}%)`, ...(id === "print" && works && { width: `${WIDTHS[works.wide - 1] ?? WIDTHS[1]}px`, "--solid": `${works.solid}%` }) }}
      onKeyDown={(e) => {
        const step = { ArrowLeft: [-0.02, 0], ArrowRight: [0.02, 0], ArrowUp: [0, -0.02], ArrowDown: [0, 0.02] }[e.key];
        if (moving && step) { e.preventDefault(); void by(step[0]!, step[1]!); }
      }}
      onPointerDown={(e) => {
        if (!moving) return;
        const r = e.currentTarget.getBoundingClientRect();
        grab.current = { dx: e.clientX - r.left, dy: e.clientY - r.top };
        e.currentTarget.setPointerCapture(e.pointerId);
        // It may have made room for another card. From here on it is where the hand is.
        e.currentTarget.dataset.held = "yes";
        e.currentTarget.style.translate = "none";
        setDrag(place(e));
      }}
      onPointerMove={(e) => drag && setDrag(place(e))}
      onPointerUp={(e) => {
        delete e.currentTarget.dataset.held;
        if (!drag) return;
        void store.do({ do: "card", card: id, change: place(e) }).then(() => setDrag(null));
      }}
      onPointerCancel={(e) => { delete e.currentTarget.dataset.held; setDrag(null); }}>
      <Float game={game} />
    </div>
  );
}
