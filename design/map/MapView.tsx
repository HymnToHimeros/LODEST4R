import type { ComponentChildren } from "preact";
import { memo } from "preact/compat";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "preact/hooks";
import { isDone, marker } from "./marks";
import { slide, stretch, toMap, toScreen, zoom } from "./sheet";
import type { Area, Auto, Kind, Lay, MapActions, MapContent, Mark, More, Place, Spot } from "./types";

export type Phase = "ready" | "moving" | "lining" | "placing";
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
  /** Several maps to choose from, such as places below the ground. */
  sheets?: { id: string; name: string }[];
  sheet?: string;
  setSheet?: (id: string) => void;
  /** Looks up what is known about a place, and loads a picture. */
  more?: (p: Place) => Promise<More>;
  picture?: (url: string) => Promise<string>;
  /** Nothing can be typed over the game, because the game keeps the keyboard. */
  canType?: boolean;
  /** Start by lining up, when that was never done. */
  start?: Phase;
  watch?: (p: Phase) => void;
  /** Whether the game has the mouse right now. The shortcut takes it back. */
  passes?: boolean;
  /** Following is on, but the game's map isn't found at the moment. */
  lost?: boolean;
  /** Which extras this place can offer. */
  autos?: Auto[];
  children?: ComponentChildren;
}

const SAID: Record<Mark, string> = { open: "Not found yet", want: "On your list", found: "Found", seen: "Marked by the app", assumed: "Counted as found" };
type Load = Props["picture"];
/** The kind's own picture if there is one, and its drawn sign until then. */
const Sign = memo(function Sign({ of, load }: { of?: Kind; load?: Load }) {
  const src = usePicture(of?.icon, load);
  return src ? <img src={src} alt="" /> : <svg viewBox="0 0 24 24" aria-hidden="true"><path d={of?.sign} /></svg>;
});

function usePicture(url: string | undefined, load: Load) {
  const [src, set] = useState("");
  useEffect(() => {
    let here = true;
    set("");
    if (url && load) void load(url).then((s) => here && set(s), () => {});
    return () => { here = false; };
  }, [url, load]);
  return src;
}

/** Pins that would lie on top of each other become one, with a number. */
function gather(places: Place[], s: number, crowd: number): Place[][] {
  const cells = new Map<string, Place[]>();
  for (const p of places) {
    const key = `${p.area} ${Math.floor((p.x * s) / crowd)} ${Math.floor((p.y * s) / crowd)}`;
    const cell = cells.get(key);
    if (cell) cell.push(p);
    else cells.set(key, [p]);
  }
  return [...cells.values()];
}

const ROOMY = 26;
const CROWD = 62;
const MOST = 260;

export function MapView({ content: c, act, lay, setLay, over, letThrough, close, shortcut, sheets, sheet, setSheet, more, picture, canType = true, start = "ready", watch, passes, lost = false, autos = [], children }: Props) {
  const root = useRef<HTMLDivElement>(null);
  const [phase, setPhase] = useState<Phase>(start);
  const [picked, pick] = useState<string[]>([]);
  const [panel, setPanel] = useState<"" | "show" | "areas" | "auto">("");
  const [fresh, setFresh] = useState<Spot | null>(null);
  const [held, setHeld] = useState<string | null>(null);
  const [note, setNote] = useState("");
  useEffect(() => watch?.(phase), [phase]);
  const kinds = useMemo(() => new Map(c.kinds.map((k) => [k.id, k])), [c.kinds]);
  const kind = (id: string) => kinds.get(id);

  const mark = useMemo(() => marker(c), [c.said, c.seen, c.areas, c.kinds, c.assume]);
  const wanted = useMemo(() => c.places.filter((p) => mark(p) === "want" || !c.hidden.has(p.kind)), [c.places, c.hidden, mark]);
  const lining = phase === "lining";
  const shown = useMemo(() => (lining ? c.places.filter((p) => kinds.get(p.kind)?.landmark) : wanted.filter((p) => c.showDone || !isDone(mark(p)) || picked.includes(p.id))), [lining, wanted, kinds, c.places, c.showDone, mark, picked]);
  const w = root.current?.clientWidth ?? innerWidth;
  const h = root.current?.clientHeight ?? innerHeight;
  const inside = (p: Place) => { const x = p.x * lay.s + lay.x; const y = p.y * lay.s + lay.y; return x > -90 && y > -90 && x < w + 90 && y < h + 90; };
  const roomy = useMemo(() => gather(shown, lay.s, ROOMY), [shown, lay.s]);
  const crowded = useMemo(() => gather(shown, lay.s, CROWD), [shown, lay.s]);
  let groups = roomy.filter((g) => inside(g[0]!));
  if (lining) groups = groups.map((g) => [g[0]!]);
  else if (groups.length > MOST) groups = crowded.filter((g) => inside(g[0]!));
  const { left, want } = useMemo(() => {
    const m = wanted.map(mark);
    return { left: m.filter((x) => !isDone(x)).length, want: m.filter((x) => x === "want").length };
  }, [wanted, mark]);

  const go = (next: Phase) => {
    setPhase(next); pick([]); setPanel(""); setFresh(null); setHeld(null); setNote("");
    letThrough?.(next === "moving");
  };
  const passed = useRef(passes);
  useEffect(() => {
    if (passed.current && !passes && phase === "moving") go(c.auto.follow ? "ready" : "lining");
    passed.current = passes;
  }, [passes]);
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
      {(phase !== "moving" || (c.auto.follow && !lost)) && (
        <div class="map-pins" style={{ transform: `translate(${lay.x}px, ${lay.y}px)` }}>
          {groups.map((g) => {
            const p = g[0]!;
            const x = (g.length > 1 ? avg(g, "x") : p.x) * lay.s;
            const y = (g.length > 1 ? avg(g, "y") : p.y) * lay.s;
            const open = g.filter((x) => !isDone(mark(x)));
            const m = g.length > 1 ? (g.some((x) => mark(x) === "want") ? "want" : open.length ? "open" : "found") : mark(p);
            const on = picked.includes(p.id);
            return (
              <button key={p.id} type="button" data-pin={p.id} class={`map-pin ${m} ${g.length > 1 ? "many" : ""} ${held === p.id ? "held" : ""}`} aria-pressed={on} style={{ transform: `translate(${x}px, ${y}px)` }}
                aria-label={g.length > 1 ? `${g.length} pins, ${open.length} left` : `${p.name}, ${SAID[m]}`}
                onClick={() => phase !== "lining" && (setPanel(""), setFresh(null), pick(on ? [] : g.map((x) => x.id)))}>
                <i>{g.length > 1 ? open.length || "✓" : <Sign of={kind(p.kind)} load={picture} />}</i>
              </button>
            );
          })}
        </div>
      )}

      {spot && (
        <Anchored root={root.current} at={toScreen(lay, spot)}>
          {fresh ? <NewPin canType={canType} add={(name) => { act.add(fresh, name); go("ready"); }} cancel={() => setFresh(null)} />
            : card.length === 1 ? <One place={card[0]!} more={more} load={picture} mark={mark(card[0]!)} said={c.said[card[0]!.id]} area={c.areas.find((a) => a.id === card[0]!.area)} kind={kind(card[0]!.kind)} act={act} close={() => pick([])} />
            : <Many places={card} mark={mark} kind={kind} act={act} load={picture} pick={(id) => pick([id])} />}
        </Anchored>
      )}

      <div class="map-bar" role="toolbar" aria-label="Map">
        {phase === "ready" && lost && <><p>Looking for your map.</p><button type="button" onClick={() => go("lining")}>Line up by hand</button></>}
        {phase === "ready" && <>
          <p><b>{left}</b> left{want > 0 && <span> <b>{want}</b> on your list</span>}</p>
          <button type="button" aria-pressed={panel === "show"} onClick={() => (pick([]), setPanel(panel === "show" ? "" : "show"))}>Pins</button>
          <button type="button" aria-pressed={panel === "areas"} onClick={() => (pick([]), setPanel(panel === "areas" ? "" : "areas"))}>Areas</button>
          <button type="button" onClick={() => go("placing")}>Add a pin</button>
          {autos.length > 0 && <button type="button" aria-pressed={panel === "auto"} onClick={() => (pick([]), setPanel(panel === "auto" ? "" : "auto"))}>Automatic</button>}
          {over && <button type="button" class="main" onClick={() => go("moving")}>Move my map</button>}
        </>}
        {phase === "moving" && c.auto.follow && <><p>{lost ? "Looking for your map. Keep it open and still for a moment." : "The pins follow your map."}</p>{passes ? <p>Press <kbd>{shortcut}</kbd> to mark pins.</p> : <button type="button" class="main" onClick={() => go("ready")}>Mark pins</button>}</>}
        {phase === "moving" && !c.auto.follow && <><p>The pins are put away. Drag and zoom your own map.</p>{passes ? <p>Then press <kbd>{shortcut}</kbd>.</p> : <button type="button" class="main" onClick={() => go("lining")}>Line up the pins</button>}</>}
        {phase === "lining" && <>
          <p>{held ? "Does everything fit? If not, pull a second waypoint into place." : "Lay this map over yours: drag it, scroll to change its size, or pull a waypoint onto the same one."}</p>
          <span class="map-size"><button type="button" aria-label="Pins closer together" onClick={() => size(1 / 1.03)}>−</button><button type="button" aria-label="Pins further apart" onClick={() => size(1.03)}>+</button></span>
          {held && <button type="button" onClick={() => setHeld(null)}>Start over</button>}
          <button type="button" class="main" onClick={() => go("ready")}>It fits</button>
        </>}
        {phase === "placing" && <><p>Tap the spot where your pin should go.</p><button type="button" onClick={() => go("ready")}>Cancel</button></>}
      </div>
      {sheets && sheets.length > 1 && setSheet && phase !== "moving" && (
        <label class="map-sheet"><span>Map</span><select id="map-sheet" value={sheet} onChange={(e) => { pick([]); setSheet(e.currentTarget.value); }}>{sheets.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></label>
      )}
      {phase === "ready" && close && <button type="button" class="map-close" onClick={close}>Close map{shortcut && <kbd>{shortcut}</kbd>}</button>}
      {!over && <span class="map-size alone"><button type="button" aria-label="Closer" onClick={() => size(1.3)}>+</button><button type="button" aria-label="Further away" onClick={() => size(1 / 1.3)}>−</button></span>}

      {panel === "show" && <Show c={c} mark={mark} act={act} load={picture} canType={canType} />}
      {panel === "auto" && <Automatic c={c} act={act} autos={autos} />}
      {panel === "areas" && <Areas c={c} mark={mark} act={act} canType={canType} />}
      {(note || act.undo) && phase === "ready" && !card.length && <p class="map-note" role="status">{note || <>Saved. <button type="button" onClick={act.undo}>Undo</button></>}</p>}
    </div>
  );
}

const avg = (l: Place[], k: "x" | "y") => l.reduce((n, p) => n + p[k], 0) / l.length;

/** Keeps a card beside its pin and inside the screen. */
function Anchored({ root, at, children }: { root: HTMLElement | null; at: Spot; children: ComponentChildren }) {
  const el = useRef<HTMLDivElement>(null);
  const [box, setBox] = useState({ w: 280, h: 220 });
  // The card grows when a hint or a picture arrives.
  useLayoutEffect(() => {
    const look = new ResizeObserver(() => el.current && setBox({ w: el.current.offsetWidth, h: el.current.offsetHeight }));
    look.observe(el.current!);
    return () => look.disconnect();
  }, []);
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

function One({ place: p, mark, said, area, kind, act, close, more, load }: { place: Place; mark: Mark; said?: string; area?: Area; kind?: Kind; act: MapActions; close: () => void; more?: Props["more"]; load?: Load }) {
  const [known, setKnown] = useState<More>({});
  useEffect(() => {
    let here = true;
    setKnown({});
    if (more && kind?.id !== "own") void more(p).then((m) => here && setKnown(m), () => {});
    return () => { here = false; };
  }, [p.id, more]);
  const photo = usePicture(known.picture, load);
  const own = p.kind === "own";
  const full = (area?.percent ?? 0) >= 100 && kind?.counts && !own;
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
      {known.text && <p class="map-hint">{known.text}</p>}
      {photo && <img class="map-photo" src={photo} alt="A player's picture of the spot" />}
    </>
  );
}

function Many({ places, mark, kind, act, load, pick }: { places: Place[]; mark: (p: Place) => Mark; kind: (id: string) => Kind | undefined; act: MapActions; load?: Load; pick: (id: string) => void }) {
  const open = places.filter((p) => !isDone(mark(p)));
  return (
    <>
      <h2>{open.length ? `${open.length} left here` : "All found here"}</h2>
      <ul class="map-list">{places.slice(0, 40).map((p) => <li key={p.id}><Tick on={isDone(mark(p))} change={(on) => act.say([p.id], on ? "found" : "open")}><Sign of={kind(p.kind)} load={load} /><span>{p.name}</span>{mark(p) === "want" && <small>on your list</small>}</Tick><button type="button" class="map-go" aria-label={`More about ${p.name}`} onClick={() => pick(p.id)}>›</button></li>)}</ul>
      {places.length > 40 && <p>And {places.length - 40} more. Zoom in to see them.</p>}
      {open.length > 1 && <div class="map-choice"><button type="button" onClick={() => act.say(open.map((p) => p.id), "found")}>All {open.length} found</button></div>}
    </>
  );
}

interface PanelProps { c: MapContent; mark: (p: Place) => Mark; act: MapActions; canType: boolean }

/** Which pins to see. Families open up, because there are hundreds of kinds. */
function Show({ c, mark, act, load, canType }: PanelProps & { load?: Load }) {
  const [open, setOpen] = useState<string[]>(() => { const g = [...new Set(c.kinds.map((k) => k.group))]; return g.length < 5 ? g : []; });
  const [find, setFind] = useState("");
  const tally = useMemo(() => {
    const t = new Map<string, { of: number; done: number }>();
    for (const p of c.places) {
      const n = t.get(p.kind) ?? { of: 0, done: 0 };
      n.of++;
      if (isDone(mark(p))) n.done++;
      t.set(p.kind, n);
    }
    return t;
  }, [c.places, mark]);
  const word = find.trim().toLowerCase();
  const kinds = c.kinds.filter((k) => tally.has(k.id) && (!word || k.name.toLowerCase().includes(word)));
  return (
    <section class="map-panel" aria-label="Pins">
      <h2>Pins</h2>
      {canType && c.kinds.length > 12 && <input id="find-kind" type="search" aria-label="Find a kind of pin" placeholder="Find, such as Windwheel" value={find} onInput={(e) => setFind(e.currentTarget.value)} />}
      <ul>
        {[...new Set(kinds.map((k) => k.group))].map((g) => {
          const all = kinds.filter((k) => k.group === g);
          const on = all.filter((k) => !c.hidden.has(k.id)).length;
          const wide = word !== "" || open.includes(g);
          return (
            <li key={g}>
              <button type="button" class="map-group" aria-expanded={wide} onClick={() => setOpen(wide ? open.filter((x) => x !== g) : [...open, g])}><span>{g}</span><small>{on ? `${on} shown` : "hidden"}</small></button>
              {wide && <ul>{all.map((k) => { const n = tally.get(k.id)!; return <li key={k.id}><Tick on={!c.hidden.has(k.id)} change={(v) => act.hide(k.id, !v)}><Sign of={k} load={load} /><span>{k.name}</span><small>{k.once ? `${n.done} of ${n.of}` : n.of}</small></Tick></li>; })}</ul>}
            </li>
          );
        })}
      </ul>
      <Tick on={c.showDone} change={act.setShowDone}><span>Keep found ones in sight</span></Tick>
    </section>
  );
}

function Areas({ c, mark, act, canType }: PanelProps) {
  const [edit, setEdit] = useState("");
  const byArea = useMemo(() => {
    const counts = new Set(c.kinds.filter((k) => k.counts).map((k) => k.id));
    const t = new Map<string, Place[]>();
    for (const p of c.places) if (counts.has(p.kind)) t.set(p.area, [...(t.get(p.area) ?? []), p]);
    return t;
  }, [c.places, c.kinds]);
  return (
    <section class="map-panel" aria-label="Areas">
      <h2>Areas</h2>
      <ul>
        {c.areas.map((a) => {
          const once = byArea.get(a.id) ?? [];
          const open = once.filter((p) => !isDone(mark(p)));
          return (
            <li key={a.id} class="map-area">
              <button type="button" aria-expanded={edit === a.id} onClick={() => setEdit(edit === a.id ? "" : a.id)}>
                <span>{a.name}</span><b>{a.percent === null ? "–" : `${a.percent}%`}</b>
                <i style={{ "--at": (a.percent ?? 0) / 100 }} />
                <small>{open.length ? `${open.length} of ${once.length} pins left` : "Every pin is done"}</small>
              </button>
              {edit === a.id && (
                <form onSubmit={(e) => { e.preventDefault(); const v = (e.currentTarget.elements.namedItem("percent") as HTMLInputElement).value; if (v !== "") act.setPercent(a.id, Math.max(0, Math.min(100, Number(v)))); }}>
                  <label for={`percent-${a.id}`}>{a.percent === null ? "No percentage yet." : `Explored, ${a.from === "website" ? "read from the website" : "typed in by you"}.`}{!canType && " You can type it in the app window."}</label>
                  {canType && <div class="map-choice"><input id={`percent-${a.id}`} name="percent" type="number" inputMode="decimal" min="0" max="100" step="0.1" defaultValue={String(a.percent ?? "")} /><button type="submit">Set</button></div>}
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
function Automatic({ c, act, autos }: { c: MapContent; act: MapActions; autos: Auto[] }) {
  const [asking, ask] = useState<Auto | "">("");
  return (
    <section class="map-panel" aria-label="Automatic">
      <h2>Automatic</h2>
      <ul>
        {EXTRAS.filter((x) => autos.includes(x.id)).map((x) => (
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
      {c.seen.size > 0 ? <button type="button" onClick={act.forgetSeen}>Take back all {c.seen.size} automatic marks</button> : <p><small>Both are off until you switch them on. What you mark yourself always wins.</small></p>}
    </section>
  );
}

const QUICK = ["Come back here", "Chest", "Puzzle", "Oculus", "Something odd"];

function NewPin({ add, cancel, canType }: { add: (name: string) => void; cancel: () => void; canType: boolean }) {
  if (!canType) return (
    <>
      <h2>New pin</h2>
      <p>What is here?</p>
      <div class="map-choice">{QUICK.map((q) => <button key={q} type="button" onClick={() => add(q)}>{q}</button>)}<button type="button" onClick={cancel}>Cancel</button></div>
    </>
  );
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
