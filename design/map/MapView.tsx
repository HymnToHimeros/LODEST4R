import type { ComponentChildren } from "preact";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "preact/hooks";
import { isDone, markOf } from "./marks";
import { slide, stretch, toMap, toScreen, zoom } from "./sheet";
import type { Area, Auto, Kind, Lay, MapActions, MapContent, Mark, Place, Spot } from "./types";

type Phase = "ready" | "moving" | "lining" | "placing";
interface Props {
  content: MapContent;
  act: MapActions;
  lay: Lay;
  setLay: (l: Lay) => void;
  /** Over the game the map underneath is the game's own. In the app it is ours and can simply be dragged. */
  over: boolean;
  /** Lets the mouse through to the game while the person moves their map. */
  letThrough?: (on: boolean) => void;
  close?: () => void;
  shortcut?: string;
  children?: ComponentChildren;
}

const SAID: Record<Mark, string> = { open: "Not found yet", want: "On your list", found: "Found", seen: "Marked by the app", assumed: "Counted as found" };
const Sign = ({ of }: { of?: Kind }) => <svg viewBox="0 0 24 24" aria-hidden="true"><path d={of?.sign} /></svg>;
const CROWD = 62;

/** Pins that would lie on top of each other become one, with a number. */
function gather(places: Place[], lay: Lay): Place[][] {
  if (lay.s >= 0.75) return places.map((p) => [p]);
  const cells = new Map<string, Place[]>();
  for (const p of places) {
    const key = `${p.area} ${Math.floor((p.x * lay.s) / CROWD)} ${Math.floor((p.y * lay.s) / CROWD)}`;
    cells.set(key, [...(cells.get(key) ?? []), p]);
  }
  return [...cells.values()];
}

export function MapView({ content: c, act, lay, setLay, over, letThrough, close, shortcut, children }: Props) {
  const root = useRef<HTMLDivElement>(null);
  const [phase, setPhase] = useState<Phase>("ready");
  const [picked, pick] = useState<string[]>([]);
  const [panel, setPanel] = useState<"" | "show" | "areas" | "auto">("");
  const [fresh, setFresh] = useState<Spot | null>(null);
  const [held, setHeld] = useState<string | null>(null);
  const [note, setNote] = useState("");
  const kind = (id: string) => c.kinds.find((k) => k.id === id);

  const marks = useMemo(() => new Map(c.places.map((p) => [p.id, markOf(c, p)])), [c]);
  const shown = c.places.filter((p) => (phase === "lining" ? kind(p.kind)?.landmark : !c.hidden.includes(p.kind) && (c.showDone || !isDone(marks.get(p.id)!) || picked.includes(p.id))));
  const groups = phase === "lining" ? shown.map((p) => [p]) : gather(shown, lay);
  const left = c.places.filter((p) => !c.hidden.includes(p.kind) && !isDone(marks.get(p.id)!)).length;
  const want = c.places.filter((p) => marks.get(p.id) === "want").length;

  const go = (next: Phase) => {
    setPhase(next); pick([]); setPanel(""); setFresh(null); setHeld(null); setNote("");
    letThrough?.(next === "moving");
  };
  const escape = () => (picked.length || fresh || panel ? (pick([]), setFresh(null), setPanel("")) : phase !== "ready" ? go("ready") : close?.());
  useEffect(() => {
    const key = (e: KeyboardEvent) => e.key === "Escape" && escape();
    addEventListener("keydown", key);
    return () => removeEventListener("keydown", key);
  });
  useEffect(() => {
    if (!note) return;
    const t = setTimeout(() => setNote(""), 3500);
    return () => clearTimeout(t);
  }, [note]);

  const at = (e: PointerEvent | WheelEvent): Spot => {
    const r = root.current!.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };

  // Fingers or the mouse on the empty map, or on a landmark while lining up.
  const now = useRef(lay);
  now.current = lay;
  const put = (l: Lay) => { now.current = l; setLay(l); };
  const down = useRef(new Map<number, Spot>());
  const grip = useRef<{ place?: Place; from: Spot; far: boolean } | null>(null);
  const free = !over || phase === "lining";
  const press = (e: PointerEvent) => {
    const el = e.target as HTMLElement;
    const pin = el.closest<HTMLElement>("[data-pin]");
    if (phase === "moving" || (el.closest("button, form, .map-card, .map-panel, .map-bar") && !(phase === "lining" && pin))) return;
    down.current.set(e.pointerId, at(e));
    grip.current = { place: pin ? c.places.find((p) => p.id === pin.dataset.pin) : undefined, from: at(e), far: false };
    root.current!.setPointerCapture(e.pointerId);
  };
  const move = (e: PointerEvent) => {
    const was = down.current.get(e.pointerId);
    if (!was) return;
    const p = at(e);
    const g = grip.current!;
    if (Math.hypot(p.x - g.from.x, p.y - g.from.y) > 5) g.far = true;
    const other = [...down.current].find(([id]) => id !== e.pointerId)?.[1];
    down.current.set(e.pointerId, p);
    if (!g.far || !free) return;
    const l = now.current;
    const pinned = held && c.places.find((x) => x.id === held);
    if (other) put(zoom({ ...l, x: l.x + (p.x - was.x) / 2, y: l.y + (p.y - was.y) / 2 }, Math.hypot(p.x - other.x, p.y - other.y) / (Math.hypot(was.x - other.x, was.y - other.y) || 1), other));
    else if (g.place && pinned && pinned !== g.place) put(stretch(l, pinned, g.place, p));
    else if (g.place) put(slide(l, g.place, p));
    else put({ ...l, x: l.x + p.x - was.x, y: l.y + p.y - was.y });
  };
  const lift = (e: PointerEvent) => {
    if (!down.current.delete(e.pointerId)) return;
    const g = grip.current!;
    if (phase === "lining") { if (g.place && g.far && !held) setHeld(g.place.id); return; }
    if (g.far) { if (!free) setNote("Your map is held still while the pins are on it. Press Move my map first."); return; }
    if (e.type === "pointercancel") return;
    if (phase === "placing") { setFresh(toMap(lay, at(e))); return; }
    pick([]); setPanel("");
  };
  useEffect(() => {
    const el = root.current!;
    const wheel = (e: WheelEvent) => {
      if (!free || (e.target as HTMLElement).closest(".map-panel, .map-card")) return;
      e.preventDefault();
      const pinned = held && c.places.find((x) => x.id === held);
      put(zoom(now.current, Math.exp(-e.deltaY * 0.0012), pinned ? toScreen(now.current, pinned) : at(e)));
    };
    el.addEventListener("wheel", wheel, { passive: false });
    return () => el.removeEventListener("wheel", wheel);
  });
  const size = (by: number) => {
    const r = root.current!;
    const pinned = held && c.places.find((x) => x.id === held);
    put(zoom(lay, by, pinned ? toScreen(lay, pinned) : { x: r.clientWidth / 2, y: r.clientHeight / 2 }));
  };

  const card = picked.map((id) => c.places.find((p) => p.id === id)!).filter(Boolean);
  const spot = fresh ?? (card[0] && { x: avg(card, "x"), y: avg(card, "y") });

  return (
    <div class={`map-view is-${phase} ${over ? "over-game" : "in-app"}`} ref={root} onPointerDown={press} onPointerMove={move} onPointerUp={lift} onPointerCancel={lift}>
      {children}
      {(phase !== "moving" || c.auto.follow) && (
        <div class="map-pins">
          {groups.map((g) => {
            const p = g[0]!;
            const s = toScreen(lay, g.length > 1 ? { x: avg(g, "x"), y: avg(g, "y") } : p);
            const w = root.current?.clientWidth ?? 9999;
            const h = root.current?.clientHeight ?? 9999;
            if (s.x < -40 || s.y < -40 || s.x > w + 40 || s.y > h + 40) return null;
            const open = g.filter((x) => !isDone(marks.get(x.id)!));
            const m = g.length > 1 ? (g.some((x) => marks.get(x.id) === "want") ? "want" : open.length ? "open" : "found") : marks.get(p.id)!;
            const on = picked.includes(p.id);
            return (
              <button key={p.id} type="button" data-pin={p.id} class={`map-pin ${m} ${g.length > 1 ? "many" : ""} ${held === p.id ? "held" : ""}`} aria-pressed={on} style={{ transform: `translate(${s.x}px, ${s.y}px)` }}
                aria-label={g.length > 1 ? `${g.length} pins, ${open.length} left` : `${p.name}, ${SAID[m]}`}
                onClick={() => phase !== "lining" && (setPanel(""), setFresh(null), pick(on ? [] : g.map((x) => x.id)))}>
                <i>{g.length > 1 ? open.length || "✓" : <Sign of={kind(p.kind)} />}</i>
              </button>
            );
          })}
        </div>
      )}

      {spot && (
        <Anchored root={root.current} at={toScreen(lay, spot)}>
          {fresh ? <NewPin add={(name) => { act.add(fresh, name); go("ready"); }} cancel={() => setFresh(null)} />
            : card.length === 1 ? <One place={card[0]!} mark={marks.get(card[0]!.id)!} said={c.said[card[0]!.id]} area={c.areas.find((a) => a.id === card[0]!.area)} kind={kind(card[0]!.kind)} act={act} close={() => pick([])} />
            : <Many places={card} marks={marks} kind={kind} act={act} />}
        </Anchored>
      )}

      <div class="map-bar" role="toolbar" aria-label="Map">
        {phase === "ready" && <>
          <p><b>{left}</b> left{want > 0 && <span> <b>{want}</b> on your list</span>}</p>
          <button type="button" aria-pressed={panel === "show"} onClick={() => (pick([]), setPanel(panel === "show" ? "" : "show"))}>Pins</button>
          <button type="button" aria-pressed={panel === "areas"} onClick={() => (pick([]), setPanel(panel === "areas" ? "" : "areas"))}>Areas</button>
          <button type="button" onClick={() => go("placing")}>Add a pin</button>
          {over && <button type="button" aria-pressed={panel === "auto"} onClick={() => (pick([]), setPanel(panel === "auto" ? "" : "auto"))}>Automatic</button>}
          {over && <button type="button" class="main" onClick={() => go("moving")}>Move my map</button>}
        </>}
        {phase === "moving" && c.auto.follow && <><p>The pins follow your map.</p><button type="button" class="main" onClick={() => go("ready")}>Mark pins</button></>}
        {phase === "moving" && !c.auto.follow && <><p>The pins are put away. Drag and zoom your own map.</p><button type="button" class="main" onClick={() => go("lining")}>Line up the pins</button></>}
        {phase === "lining" && <>
          <p>{held ? "Does everything fit? If not, pull a second waypoint into place." : "Pull one waypoint onto the same one on your map."}</p>
          <span class="map-size"><button type="button" aria-label="Pins closer together" onClick={() => size(1 / 1.03)}>−</button><button type="button" aria-label="Pins further apart" onClick={() => size(1.03)}>+</button></span>
          {held && <button type="button" onClick={() => setHeld(null)}>Start over</button>}
          <button type="button" class="main" onClick={() => go("ready")}>It fits</button>
        </>}
        {phase === "placing" && <><p>Tap the spot where your pin should go.</p><button type="button" onClick={() => go("ready")}>Cancel</button></>}
      </div>
      {phase === "ready" && close && <button type="button" class="map-close" onClick={close}>Close map{shortcut && <kbd>{shortcut}</kbd>}</button>}
      {!over && <span class="map-size alone"><button type="button" aria-label="Closer" onClick={() => size(1.3)}>+</button><button type="button" aria-label="Further away" onClick={() => size(1 / 1.3)}>−</button></span>}

      {panel === "show" && (
        <section class="map-panel" aria-label="Pins">
          <h2>Pins</h2>
          <ul>
            {c.kinds.map((k) => {
              const of = c.places.filter((p) => p.kind === k.id);
              const done = of.filter((p) => isDone(marks.get(p.id)!)).length;
              return of.length > 0 && <li key={k.id}><Tick on={!c.hidden.includes(k.id)} change={(on) => act.hide(k.id, !on)}><Sign of={k} /><span>{k.name}</span><small>{k.once ? `${done} of ${of.length}` : "grow back"}</small></Tick></li>;
            })}
          </ul>
          <Tick on={c.showDone} change={act.setShowDone}><span>Keep found ones in sight</span></Tick>
        </section>
      )}
      {panel === "auto" && <Automatic c={c} act={act} />}
      {panel === "areas" && <Areas c={c} marks={marks} act={act} />}
      {(note || act.undo) && phase === "ready" && !card.length && <p class="map-note" role="status">{note || <>Saved. <button type="button" onClick={act.undo}>Undo</button></>}</p>}
    </div>
  );
}

const avg = (l: Place[], k: "x" | "y") => l.reduce((n, p) => n + p[k], 0) / l.length;

/** Keeps a card beside its pin and inside the screen. */
function Anchored({ root, at, children }: { root: HTMLElement | null; at: Spot; children: ComponentChildren }) {
  const el = useRef<HTMLDivElement>(null);
  const [box, setBox] = useState({ w: 280, h: 220 });
  useLayoutEffect(() => {
    const { offsetWidth: w, offsetHeight: h } = el.current!;
    if (w !== box.w || h !== box.h) setBox({ w, h });
  });
  const W = root?.clientWidth ?? 800;
  const H = root?.clientHeight ?? 600;
  const right = at.x + 26 + box.w < W - 10;
  const x = right ? at.x + 26 : at.x - 26 - box.w > 10 ? at.x - 26 - box.w : (W - box.w) / 2;
  const beside = right || at.x - 26 - box.w > 10;
  const y = beside ? at.y - 40 : at.y + 28 + box.h < H - 90 ? at.y + 28 : at.y - 28 - box.h;
  return <div class="map-card" ref={el} style={{ transform: `translate(${x}px, ${Math.max(64, Math.min(H - box.h - 90, y))}px)` }}>{children}</div>;
}

function Tick({ on, change, children }: { on: boolean; change: (on: boolean) => void; children: ComponentChildren }) {
  return <button type="button" class="map-tick" role="checkbox" aria-checked={on} onClick={() => change(!on)}><i />{children}</button>;
}

function One({ place: p, mark, said, area, kind, act, close }: { place: Place; mark: Mark; said?: string; area?: Area; kind?: Kind; act: MapActions; close: () => void }) {
  const own = p.kind === "own";
  const full = (area?.percent ?? 0) >= 100 && kind?.once && !own;
  return (
    <>
      <h2>{p.name}</h2>
      <p>{area?.name ?? "Your own pin"}. {mark === "assumed" ? "Counted as found, because this area is at 100%." : full && said === "open" ? "You said it isn't found, so it stays open even at 100%." : `${SAID[mark]}.`}</p>
      <div class="map-choice">
        <button type="button" class={isDone(mark) ? "" : "main"} onClick={() => { act.say([p.id], isDone(mark) ? "open" : "found"); if (!isDone(mark)) close(); }}>{isDone(mark) ? "Not found yet" : "Found it"}</button>
        {!isDone(mark) && <button type="button" onClick={() => act.say([p.id], mark === "want" ? "open" : "want")}>{mark === "want" ? "Take off my list" : "Check this later"}</button>}
        {full && said && <button type="button" onClick={() => act.say([p.id], null)}>Go by the area</button>}
        {own && <button type="button" onClick={() => { act.remove(p.id); close(); }}>Remove pin</button>}
      </div>
    </>
  );
}

function Many({ places, marks, kind, act }: { places: Place[]; marks: Map<string, Mark>; kind: (id: string) => Kind | undefined; act: MapActions }) {
  const open = places.filter((p) => !isDone(marks.get(p.id)!));
  return (
    <>
      <h2>{open.length ? `${open.length} left here` : "All found here"}</h2>
      <ul class="map-list">{places.map((p) => <li key={p.id}><Tick on={isDone(marks.get(p.id)!)} change={(on) => act.say([p.id], on ? "found" : "open")}><Sign of={kind(p.kind)} /><span>{p.name}</span>{marks.get(p.id) === "want" && <small>on your list</small>}</Tick></li>)}</ul>
      {open.length > 1 && <div class="map-choice"><button type="button" onClick={() => act.say(open.map((p) => p.id), "found")}>All {open.length} found</button></div>}
    </>
  );
}

function Areas({ c, marks, act }: { c: MapContent; marks: Map<string, Mark>; act: MapActions }) {
  const [edit, setEdit] = useState("");
  return (
    <section class="map-panel" aria-label="Areas">
      <h2>Areas</h2>
      <ul>
        {c.areas.map((a) => {
          const once = c.places.filter((p) => p.area === a.id && c.kinds.find((k) => k.id === p.kind)?.once);
          const open = once.filter((p) => !isDone(marks.get(p.id)!));
          return (
            <li key={a.id} class="map-area">
              <button type="button" aria-expanded={edit === a.id} onClick={() => setEdit(edit === a.id ? "" : a.id)}>
                <span>{a.name}</span><b>{a.percent === null ? "–" : `${a.percent}%`}</b>
                <i style={{ "--at": (a.percent ?? 0) / 100 }} />
                <small>{open.length ? `${open.length} of ${once.length} pins left` : "Every pin is done"}</small>
              </button>
              {edit === a.id && (
                <form onSubmit={(e) => { e.preventDefault(); const v = (e.currentTarget.elements.namedItem("percent") as HTMLInputElement).value; if (v !== "") act.setPercent(a.id, Math.max(0, Math.min(100, Number(v)))); }}>
                  <label for={`percent-${a.id}`}>Explored, {a.from === "HoYoLAB" ? "from HoYoLAB" : "typed in by you"}</label>
                  <div class="map-choice"><input id={`percent-${a.id}`} name="percent" type="number" inputMode="decimal" min="0" max="100" step="0.1" defaultValue={String(a.percent ?? "")} /><button type="submit">Set</button></div>
                  <div class="map-choice">
                    {open.length > 0 && <button type="button" onClick={() => act.say(open.map((p) => p.id), "found")}>Mark all found</button>}
                    <button type="button" onClick={() => act.say(once.map((p) => p.id), null)}>Clear my marks here</button>
                  </div>
                </form>
              )}
            </li>
          );
        })}
      </ul>
      <Tick on={c.assume} change={act.setAssume}><span>At 100%, count everything as found<small>Waypoints, chests, oculi and puzzles. What you mark yourself always wins.</small></span></Tick>
    </section>
  );
}

const EXTRAS: { id: Auto; name: string; gives: string; catch: string }[] = [
  { id: "follow", name: "Follow my map", gives: "The pins move along when you drag or zoom.", catch: "It compares pictures of your screen with a map while your map is open. That takes some computer power, and it can slip." },
  { id: "collect", name: "Mark what I open", gives: "Chests get marked while you play.", catch: "It reads the chest's name off your screen and marks the nearest one of that type. It can pick the wrong one, so check now and then. This runs while you play, not only on the map." },
];

/** The two extras that look at the screen. Each asks before it is switched on. */
function Automatic({ c, act }: { c: MapContent; act: MapActions }) {
  const [asking, ask] = useState<Auto | "">("");
  return (
    <section class="map-panel" aria-label="Automatic">
      <h2>Automatic</h2>
      <ul>
        {EXTRAS.map((x) => (
          <li key={x.id}>
            <Tick on={c.auto[x.id]} change={(on) => (on ? ask(x.id) : (ask(""), act.setAuto(x.id, false)))}><span>{x.name}<small>{x.gives}</small></span></Tick>
            {asking === x.id && !c.auto[x.id] && (
              <div class="map-ask">
                <p>{x.catch}</p>
                <p>The pictures stay on your PC and are not kept. The game itself is never touched, but its makers haven't approved this, so nobody can promise it is free of risk.</p>
                <div class="map-choice"><button type="button" class="main" onClick={() => { act.setAuto(x.id, true); ask(""); }}>Switch on</button><button type="button" onClick={() => ask("")}>Leave off</button></div>
              </div>
            )}
          </li>
        ))}
      </ul>
      {c.seen.length > 0 ? <button type="button" onClick={act.forgetSeen}>Take back all {c.seen.length} automatic marks</button> : <p><small>Both are off until you switch them on. What you mark yourself always wins.</small></p>}
    </section>
  );
}

function NewPin({ add, cancel }: { add: (name: string) => void; cancel: () => void }) {
  return (
    <form onSubmit={(e) => { e.preventDefault(); add((e.currentTarget.elements.namedItem("name") as HTMLInputElement).value.trim() || "My pin"); }}>
      <h2>New pin</h2>
      <label for="pin-name">What is here?</label>
      <input id="pin-name" name="name" maxLength={40} autoComplete="off" ref={focus} />
      <div class="map-choice"><button type="submit" class="main">Save pin</button><button type="button" onClick={cancel}>Cancel</button></div>
    </form>
  );
}
const focus = (el: HTMLInputElement | null) => el?.focus({ preventScroll: true });
