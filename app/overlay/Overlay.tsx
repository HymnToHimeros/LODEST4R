import { useRef, useState } from "preact/hooks";
import type { OverlayMode, Store } from "../core/host";
import { activeAccount, visibleLeaks } from "../core/state";
import { duration, nextReset } from "../core/calc";
import { CARDS, type CardId } from "../core/types";
import { useNow, useStore } from "../ui/hooks";
import { Checklist, checks, Pulls, Resets, Ring, Stamina, staminaViews, type GameView } from "../ui/parts";
import { Today } from "../window/Today";

const TITLES: Record<CardId, string> = { stamina: "", resets: "Resets in", checklist: "Checklist", pulls: "Pulls" };

/** Draws nothing at all unless a slotted-in game is in front. */
export function Overlay({ store, mode, done }: { store: Store; mode: OverlayMode; done: () => void }) {
  const state = useStore(store);
  const now = useNow(mode.game !== null);
  const slot = Object.values(state.packs).find((p) => p.enabled && mode.game !== null && p.pack.windowTitles.includes(mode.game));
  const account = slot && activeAccount(state, slot.pack.id);
  if (!slot || !account) return null;
  const view: GameView = { store, state, pack: slot.pack, account, now };

  if (mode.deck) {
    const leaks = visibleLeaks(state).filter((l) => l.packId === slot.pack.id);
    return (
      <div class="overlay deck" data-style={state.settings.style}>
        <button type="button" class="close" onClick={done}>Back to the game</button>
        <Today key={slot.pack.id} store={store} state={state} now={now} start={slot.pack.id} />
        {leaks.map((l) => <p class="leak-line" key={l.id}><span class="tag">Leaked, unconfirmed</span> {l.name}. {l.note}</p>)}
      </div>
    );
  }
  const shown = CARDS.filter((c) => state.settings.cards[c].on && slot.pack.features[c] !== "absent");
  return (
    <div class={`overlay ${mode.moving ? "moving" : ""}`} data-style={state.settings.style}>
      {state.settings.bar && <Bar view={view} />}
      {shown.map((c) => <Card key={c} id={c} view={view} moving={mode.moving} />)}
      {mode.moving && <button type="button" class="close" onClick={done}>Done moving</button>}
    </div>
  );
}

function Bar({ view }: { view: GameView }) {
  const { pack, account, now } = view;
  const list = pack.features.checklist === "absent" ? [] : checks(view);
  const server = pack.servers.find((s) => s.id === account.server) ?? pack.servers[0]!;
  const reset = pack.features.resets === "absent" ? undefined : pack.resets[0];
  return (
    <div class="bar">
      <Ring view={view} />
      {pack.features.stamina !== "absent" && staminaViews(view).map(({ def, live }) => (
        <span key={def.id}>{def.name} <b>{live ? `${live.value}/${def.cap}` : "–"}</b>{live && !live.full ? ` full in ${duration(live.fullAt - now)}` : ""}</span>
      ))}
      {list.length > 0 && <span>Done <b>{list.filter((c) => c.done).length}/{list.length}</b></span>}
      {reset && <span>{reset.name} <b>{duration(nextReset(reset, server.utcOffset, now) - now)}</b></span>}
    </div>
  );
}

function Card({ id, view, moving }: { id: CardId; view: GameView; moving: boolean }) {
  const saved = view.state.settings.cards[id];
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
  const by = (dx: number, dy: number) => view.store.do({ do: "card", card: id, change: { x: Math.min(1, Math.max(0, x + dx)), y: Math.min(1, Math.max(0, y + dy)) } });
  return (
    <div class="card" tabIndex={moving ? 0 : undefined}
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
        void view.store.do({ do: "card", card: id, change: place(e) }).then(() => setDrag(null));
      }}
      onPointerCancel={() => setDrag(null)}>
      {TITLES[id] && <h3>{TITLES[id]}</h3>}
      {id === "stamina" && <Stamina view={view} />}
      {id === "resets" && <Resets view={view} />}
      {id === "checklist" && <Checklist view={view} still />}
      {id === "pulls" && <Pulls view={view} />}
    </div>
  );
}
