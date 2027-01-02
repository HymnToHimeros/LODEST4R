import type { ComponentChildren } from "preact";
import { memo } from "preact/compat";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "preact/hooks";
import type { Live } from "./live";
import { Chunks } from "./chunks";
import { fullName, isDone, marker } from "./marks";
import { Grid, Painter, under, type Scene } from "./pins";
import { slide, stretch, toMap, toScreen, zoom } from "./sheet";
import type { Area, Auto, Following, Kind, Lay, MapActions, MapContent, Mark, More, Place, Sheet, Spot, Watching, Words } from "./types";

export type Phase = "ready" | "lining" | "placing";
/** Says whether a part of the picture is still on its way. */
export type DrawGround = (g: OffscreenCanvasRenderingContext2D, lay: Lay, w: number, h: number, dots: number) => boolean;
interface Props {
  content: MapContent;
  act: MapActions;
  live: Live;
  /** Over the game the map underneath is the game's own. In the app it is ours and can simply be dragged. */
  over: boolean;
  close?: () => void;
  shortcut?: string;
  /** Several maps to choose from, such as places below the ground. */
  sheets?: Sheet[];
  sheet?: string;
  setSheet?: (id: string) => void;
  /** What this game calls things. */
  words?: Partial<Words>;
  /** Looks up what is known about a place, and loads a picture. */
  more?: (p: Place) => Promise<More>;
  picture?: (url: string) => Promise<string>;
  /** Nothing can be typed over the game, because the game keeps the keyboard. */
  canType?: boolean;
  watch?: (p: Phase) => void;
  /** Which extras this place can offer. */
  autos?: Auto[];
  /** Over the game: how following is doing. Left out when it is off. */
  following?: Following;
  /** No map was ever picked, so the list opens by itself where there are many. */
  choose?: boolean;
  /** What "Mark what I open" last did. */
  watching?: Watching;
  /** The person hasn't said yet how the pins should find their map. */
  ask?: (follow: boolean) => void;
  /** Tells where the mouse is, also while the game has it. */
  mouse?: (cb: (at: Spot) => void) => () => void;
  /** Takes the mouse from the game, or gives it back. */
  hold?: (on: boolean) => void;
  /** Draws the map picture under the pins. It gets told how to ask for another go when more of it has arrived. */
  ground?: (again: () => void) => DrawGround;
}

const PLAIN: Words = { find: "Chest", quick: ["Come back here", "Chest", "Puzzle", "Something odd"], counts: "Whatever is found once and for all", landmark: "waypoint", opens: "chest" };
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

const FLOATS = ".map-name, .map-bar, .map-floors, .map-card, .map-panel, .map-note, .map-size";

export function MapView({ content: c, act, live, over, close, choose, shortcut, sheets, sheet, setSheet, words, more, picture, canType = true, watch, autos = [], following, watching, ask, mouse, hold, ground }: Props) {
  const w = { ...PLAIN, ...words };
  const root = useRef<HTMLDivElement>(null);
  const sheetEl = useRef<HTMLDivElement>(null);
  const tip = useRef<HTMLParagraphElement>(null);
  const [phase, setPhase] = useState<Phase>("ready");
  const [picked, pick] = useState<string[]>([]);
  const [panel, setPanel] = useState<"" | "show" | "areas" | "auto" | "maps">(choose && sheets && sheets.length > 12 ? "maps" : "");
  const [fresh, setFresh] = useState<Spot | null>(null);
  const [held, setHeld] = useState<string | null>(null);
  useEffect(() => watch?.(phase), [phase]);
  const kinds = useMemo(() => new Map(c.kinds.map((k) => [k.id, k])), [c.kinds]);
  const kind = (id: string) => kinds.get(id);
  const byId = useMemo(() => new Map(c.places.map((p) => [p.id, p])), [c.places]);

  const mark = useMemo(() => marker(c), [c.said, c.seen, c.areas, c.kinds, c.assume]);
  const wanted = useMemo(() => c.places.filter((p) => !c.hidden.has(p.kind) || c.said[p.id] === "want"), [c.places, c.hidden, c.said]);
  const lining = phase === "lining";
  // Without the game's map underneath, pins would lie on nothing.
  const blind = over && phase === "ready" && (Boolean(ask) || (following !== undefined && following !== "on"));
  const shown = useMemo(() => (lining ? c.places.filter((p) => kinds.get(p.kind)?.landmark) : wanted.filter((p) => c.showDone || !isDone(mark(p)) || picked.includes(p.id))), [lining, wanted, kinds, c.showDone, lining ? null : mark, lining ? null : picked]);
  const grid = useMemo(() => new Grid(blind ? [] : shown), [shown, blind]);
  const { left, want } = useMemo(() => {
    let left = 0;
    let want = 0;
    // Waypoints and what grows back are never finished, so they aren't "left". The lists count the same way.
    for (const p of wanted) { const m = mark(p); if (!isDone(m) && (kinds.get(p.kind)?.counts || p.kind === "own")) left++; if (m === "want") want++; }
    return { left, want };
  }, [wanted, mark, kinds]);

  // The same object as long as nothing on the map looks different, because a new one means painting everything again.
  const scene = useMemo<Scene>(() => ({ grid, mark, kind: (id) => kinds.get(id), picked: new Set(picked), lining, held }), [grid, mark, kinds, picked, lining, held]);
  const now = useRef(scene);
  now.current = scene;

  // Moved once per frame at most, straight from where the sheet lies, without going through the screens.
  const again = useRef(() => {});
  useLayoutEffect(() => {
    const [el, view] = [sheetEl.current!, root.current!];
    let due = 0;
    let slow: ReturnType<typeof setTimeout> | undefined;
    let [w, h] = [view.clientWidth, view.clientHeight];
    const step = () => {
      due = 0;
      const l = live.now();
      // Read by the checks, which can't see into a drawing.
      el.dataset.lay = `${l.s} ${l.x} ${l.y}`;
      if (chunks.frame(l, w, h, devicePixelRatio, now.current)) soon();
    };
    const soon = () => { due ||= requestAnimationFrame(step); };
    // Pictures arrive by the dozen, so they are waited for a moment and painted together.
    const arrived = (all: boolean) => { slow ??= setTimeout(() => { slow = undefined; chunks.arrived(all); soon(); }, all ? 30 : 90); };
    const pins = new Painter(view, picture, () => arrived(true));
    const land = ground?.(() => arrived(false));
    const chunks = new Chunks(el, (g, l, side, dots) => {
      const lacks = (!over || now.current.lining) && land ? land(g, l, side, side, dots) : false;
      pins.draw(g, l, side, side, dots, now.current);
      return lacks;
    });
    again.current = soon;
    const off = live.watch(soon);
    const size = new ResizeObserver(() => { [w, h] = [view.clientWidth, view.clientHeight]; soon(); });
    size.observe(view);
    soon();
    return () => { off(); size.disconnect(); cancelAnimationFrame(due); clearTimeout(slow); chunks.clear(); };
  }, [live, ground, picture, over]);
  useLayoutEffect(() => again.current(), [scene]);

  const go = (next: Phase) => { setPhase(next); pick([]); setPanel(""); setFresh(null); setHeld(null); };
  const escape = () => (picked.length || fresh || panel ? (pick([]), setFresh(null), setPanel("")) : phase !== "ready" ? go("ready") : close?.());
  useEffect(() => {
    const key = (e: KeyboardEvent) => e.key === "Escape" && escape();
    addEventListener("keydown", key);
    return () => removeEventListener("keydown", key);
  });

  const hits = (at: Spot) => under(now.current, live.now(), at);
  const name = (at: Spot | null) => {
    const el = tip.current!;
    const p = at && !lining ? hits(at) : [];
    el.hidden = !p.length;
    if (!p.length) return false;
    el.textContent = p.length > 1 ? `${p.length} pins here` : p[0]!.name;
    el.style.transform = `translate(${at!.x + 16}px, ${at!.y + 14}px)`;
    return true;
  };

  // Over the game the mouse belongs to the game, except on a pin or on something of ours.
  const always = phase !== "ready" || Boolean(ask);
  const wheeled = useRef<Spot | null>(null);
  useEffect(() => {
    if (!mouse || !hold) return;
    let holds = always;
    let last: Spot = { x: -1, y: -1 };
    hold(holds);
    const settle = (on: boolean) => { if (on !== holds) hold(holds = on); };
    const off = mouse((at) => {
      last = at;
      if (always) return;
      // Someone who turns the wheel wants to zoom their map, not touch the pin that happens to be there.
      const w = wheeled.current;
      if (w && Math.hypot(w.x - at.x, w.y - at.y) < 14) return settle(false);
      wheeled.current = null;
      const ours = document.elementFromPoint(at.x, at.y)?.closest(FLOATS);
      const pin = !ours && name(at);
      if (ours) name(null);
      settle(Boolean(ours || pin));
    });
    const wheel = (e: WheelEvent) => {
      if (always || (e.target as HTMLElement).closest(FLOATS)) return;
      wheeled.current = last;
      settle(false);
    };
    root.current!.addEventListener("wheel", wheel, { passive: true });
    const el = root.current!;
    return () => { off(); el.removeEventListener("wheel", wheel); };
  }, [mouse, hold, always]);

  const at = (e: MouseEvent): Spot => {
    const r = root.current!.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };

  // Fingers or the mouse on the map, or on a landmark while lining up.
  const down = useRef(new Map<number, Spot>());
  const grip = useRef<{ place?: Place; from: Spot; far: boolean } | null>(null);
  const free = !over || lining;
  const press = (e: PointerEvent) => {
    if (e.button || (e.target as HTMLElement).closest(FLOATS)) return;
    down.current.set(e.pointerId, at(e));
    grip.current = { place: lining ? hits(at(e))[0] : undefined, from: at(e), far: false };
    root.current!.setPointerCapture(e.pointerId);
  };
  const move = (e: PointerEvent) => {
    const was = down.current.get(e.pointerId);
    if (!was) {
      if (!mouse && e.pointerType === "mouse") root.current!.classList.toggle("on-pin", !(e.target as HTMLElement).closest(FLOATS) && name(at(e)));
      return;
    }
    const p = at(e);
    const g = grip.current!;
    if (Math.hypot(p.x - g.from.x, p.y - g.from.y) > 5) g.far = true;
    const other = [...down.current].find(([id]) => id !== e.pointerId)?.[1];
    down.current.set(e.pointerId, p);
    if (!g.far || !free) return;
    name(null);
    const l = live.now();
    const pinned = held && byId.get(held);
    if (other) live.put(zoom({ ...l, x: l.x + (p.x - was.x) / 2, y: l.y + (p.y - was.y) / 2 }, Math.hypot(p.x - other.x, p.y - other.y) / (Math.hypot(was.x - other.x, was.y - other.y) || 1), other));
    else if (g.place && pinned && pinned !== g.place) live.put(stretch(l, pinned, g.place, p));
    else if (g.place) live.put(slide(l, g.place, p));
    else live.put({ ...l, x: l.x + p.x - was.x, y: l.y + p.y - was.y });
  };
  const lift = (e: PointerEvent) => {
    if (!down.current.delete(e.pointerId)) return;
    const g = grip.current!;
    if (lining) { if (g.place && g.far && !held) setHeld(g.place.id); return; }
    if (g.far || e.type === "pointercancel") return;
    if (phase === "placing") { setFresh(toMap(live.now(), at(e))); return; }
    const hit = hits(at(e)).map((p) => p.id);
    setPanel(""); setFresh(null);
    pick(hit.length && hit.join() !== picked.join() ? hit : []);
  };
  /** The quick way: the other mouse button marks a pin found, or takes that back. */
  const quick = (e: MouseEvent) => {
    e.preventDefault();
    if (phase !== "ready" || (e.target as HTMLElement).closest(FLOATS)) return;
    const p = hits(at(e))[0];
    if (p) act.say([p.id], isDone(mark(p)) ? "open" : "found");
  };
  useEffect(() => {
    const el = root.current!;
    const wheel = (e: WheelEvent) => {
      if (!free || (e.target as HTMLElement).closest(".map-panel, .map-card")) return;
      e.preventDefault();
      const pinned = held && byId.get(held);
      live.put(zoom(live.now(), Math.exp(-e.deltaY * 0.0012), pinned ? toScreen(live.now(), pinned) : at(e)));
    };
    el.addEventListener("wheel", wheel, { passive: false });
    return () => el.removeEventListener("wheel", wheel);
  });
  const size = (by: number) => {
    const r = root.current!;
    const pinned = held && byId.get(held);
    live.put(zoom(live.now(), by, pinned ? toScreen(live.now(), pinned) : { x: r.clientWidth / 2, y: r.clientHeight / 2 }));
  };

  /** Brings a part of the map into sight, beside the open panel. */
  const show = (places: Place[]) => {
    const { clientWidth: w, clientHeight: h } = root.current!;
    const [xs, ys] = [places.map((p) => p.x).sort((a, b) => a - b), places.map((p) => p.y).sort((a, b) => a - b)];
    const [left, right, top, bottom] = [xs[0]!, xs.at(-1)!, ys[0]!, ys.at(-1)!];
    const beside = w > 700 ? 340 : 0;
    const s = Math.min(3, 0.8 * Math.min((w - beside) / (right - left + 60), (h - 80) / (bottom - top + 60)));
    live.put({ s, x: beside + (w - beside) / 2 - s * (left + right) / 2, y: (h - 60) / 2 - s * (top + bottom) / 2 });
  };

  const card = picked.map((id) => byId.get(id)!).filter(Boolean);
  const spot = blind ? null : fresh ?? (card[0] && { x: avg(card, "x"), y: avg(card, "y") });
  const here = sheets?.find((x) => x.id === sheet);
  const toggle = (p: "show" | "areas" | "auto" | "maps") => { pick([]); setPanel(panel === p ? "" : p); };

  return (
    <div class={`map-view is-${phase} ${over ? "over-game" : "in-app"}`} ref={root} onPointerDown={press} onPointerMove={move} onPointerUp={lift} onPointerCancel={lift} onContextMenu={quick}>
      <div class="map-pins" ref={sheetEl} role="img" data-pins={shown.length} aria-label={`${left} pins left. The Pins and Areas buttons list them.`} />
      <p class="map-tip" ref={tip} hidden />

      {spot && !ask && (
        <Anchored root={root.current} live={live} spot={spot}>
          {fresh ? <NewPin quick={w.quick} canType={canType} add={(name) => { act.add(fresh, name); go("ready"); }} cancel={() => setFresh(null)} />
            : card.length === 1 ? <One place={card[0]!} more={more} load={picture} mark={mark(card[0]!)} said={c.said[card[0]!.id]} area={c.areas.find((a) => a.id === card[0]!.area)} spot={c.areas.find((a) => a.id === card[0]!.spot)?.name} kind={kind(card[0]!.kind)} act={act} leads={sheets?.find((s) => s.id === card[0]!.leads)} go={setSheet} close={() => pick([])} />
            : <Many places={card} mark={mark} kind={kind} act={act} load={picture} pick={(id) => pick([id])} />}
        </Anchored>
      )}

      {ask ? <Ask choose={(follow) => { ask(follow); if (!follow) go("lining"); }} close={close} /> : (
        <div class="map-bar" role="toolbar" aria-label="Map">
          {phase === "ready" && <>
            <p><b>{left.toLocaleString("en-GB")}</b> left{want > 0 && <span> <b>{want}</b> on your list</span>}</p>
            <button type="button" aria-pressed={panel === "show"} onClick={() => toggle("show")}>Pins</button>
            <button type="button" aria-pressed={panel === "areas"} onClick={() => toggle("areas")}>Areas</button>
            <button type="button" disabled={blind} onClick={() => go("placing")}>Add a pin</button>
            {over && <button type="button" onClick={() => go("lining")}>Line up by hand</button>}
            {autos.length > 0 && <button type="button" aria-pressed={panel === "auto"} onClick={() => toggle("auto")}>Automatic</button>}
            {close && <button type="button" onClick={close}>Close{shortcut && <kbd>{shortcut}</kbd>}</button>}
          </>}
          {lining && <>
            <p>{held ? `Does everything fit? If not, pull a second ${w.landmark} into place.` : `Lay this map over yours: drag it, scroll to change its size, or pull a ${w.landmark} onto the same one.`}</p>
            <span class="map-steps"><button type="button" aria-label="Pins closer together" onClick={() => size(1 / 1.03)}>−</button><button type="button" aria-label="Pins further apart" onClick={() => size(1.03)}>+</button></span>
            {held && <button type="button" onClick={() => setHeld(null)}>Start over</button>}
            <button type="button" class="main" onClick={() => go("ready")}>It fits</button>
          </>}
          {phase === "placing" && <><p>Tap the spot where your pin should go.</p><button type="button" onClick={() => go("ready")}>Cancel</button></>}
        </div>
      )}
      {/* Beside the bar, not in it: a changing text would push the buttons away from under the mouse. */}
      {following && !ask && phase === "ready" && <p class={`map-state ${following}`} role="status">{following === "on" ? "Following your map" : following === "looking" ? "Looking for your map. Keep it still for a moment." : "Open your map in the game. The pins appear on it."}</p>}
      {!over && <span class="map-size"><button type="button" aria-label="Closer" onClick={() => size(1.3)}>+</button><button type="button" aria-label="Further away" onClick={() => size(1 / 1.3)}>−</button></span>}

      {here && setSheet && phase === "ready" && !ask && (sheets!.length > 1 || act.addSheet) && (
        <button type="button" class="map-name" aria-expanded={panel === "maps"} onClick={() => toggle("maps")}>
          <span><b>{fullName(here)}</b><small>{here.group ?? `${sheets!.length} ${sheets!.length === 1 ? "map" : "maps"}`}</small></span><i>Change map</i>
        </button>
      )}
      {act.addSheet && !c.places.length && phase === "ready" && !panel && !card.length && <p class="map-empty">{w.empty ?? "There is no official map of this game to take pins from, so this one starts empty."} Press "Add a pin" to place your first one.</p>}
      {setSheet && phase === "ready" && !ask && <Floors sheets={sheets} sheet={sheet} set={setSheet} />}
      {panel === "show" && <Show c={c} mark={mark} act={act} load={picture} canType={canType} find={w.find} />}
      {panel === "maps" && c.maps && setSheet && <Maps maps={c.maps} sheet={sheet} set={setSheet} canType={canType}>{act.addSheet && <OwnMaps act={act} canType={canType} />}</Maps>}
      {panel === "auto" && <Automatic c={c} act={act} autos={autos} following={following} watching={watching} over={over} opens={w.opens} />}
      {panel === "areas" && <Areas c={c} mark={mark} act={act} canType={canType} counts={w.counts} others={sheets && sheets.length > 1 && setSheet ? () => toggle("maps") : undefined} show={over ? undefined : show} />}
      {act.undo && phase === "ready" && !card.length && !blind && <p class="map-note" role="status">Saved. <button type="button" onClick={act.undo}>Undo</button></p>}
    </div>
  );
}

const avg = (l: Place[], k: "x" | "y") => l.reduce((n, p) => n + p[k], 0) / l.length;

/** Keeps a card beside its pin and inside the screen, also while the map moves. */
function Anchored({ root, live, spot, children }: { root: HTMLElement | null; live: Live; spot: Spot; children: ComponentChildren }) {
  const el = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const put = () => {
      const card = el.current;
      if (!card) return;
      const at = toScreen(live.now(), spot);
      const [W, H, w, h] = [root?.clientWidth ?? 800, root?.clientHeight ?? 600, card.offsetWidth, card.offsetHeight];
      const right = at.x + 26 + w < W - 10;
      const left = at.x - 26 - w > 10;
      const x = right ? at.x + 26 : left ? at.x - 26 - w : (W - w) / 2;
      const y = right || left ? at.y - 40 : at.y + 28 + h < H - 90 ? at.y + 28 : at.y - 28 - h;
      card.style.transform = `translate(${Math.max(12, x)}px, ${Math.max(12, Math.min(H - h - 90, y))}px)`;
    };
    put();
    // The card grows when a hint or a picture arrives.
    const look = new ResizeObserver(put);
    look.observe(el.current!);
    const off = live.watch(put);
    return () => { look.disconnect(); off(); };
  }, [root, live, spot.x, spot.y]);
  return <div class="map-card" ref={el}>{children}</div>;
}

/** Asked once, because the pins can't do anything useful before it is settled. */
function Ask({ choose, close }: { choose: (follow: boolean) => void; close?: () => void }) {
  return (
    <section class="map-panel map-first" aria-label="First time">
      <h2>How should the pins find your map?</h2>
      <button type="button" class="map-way" onClick={() => choose(true)}><b>By themselves</b><small>Open your map and the pins lie down on it. They stay on it while you drag and zoom.</small><small>For this, LODEST4R looks at pictures of your screen while the pins are open. They stay on your PC and are not kept. The game itself is never touched, but its makers haven't approved this, so nobody can promise it is free of risk.</small></button>
      <button type="button" class="map-way" onClick={() => choose(false)}><b>I line them up by hand</b><small>No pictures of your screen. You line the pins up again whenever you move or zoom your map.</small></button>
      <p><small>You can change this later under Automatic.</small></p>
      {close && <div class="map-choice"><button type="button" onClick={close}>Not now</button></div>}
    </section>
  );
}

function Tick({ on, change, children }: { on: boolean; change: (on: boolean) => void; children: ComponentChildren }) {
  return <button type="button" class="map-tick" role="checkbox" aria-checked={on} onClick={() => change(!on)}><i />{children}</button>;
}

function One({ place: p, mark, said, area, spot, kind, act, leads, go, close, more, load }: { leads?: Sheet; go?: (sheet: string) => void; place: Place; mark: Mark; said?: string; area?: Area; spot?: string; kind?: Kind; act: MapActions; close: () => void; more?: Props["more"]; load?: Load }) {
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
      <p>{[spot, area?.name].filter((n, i, all) => n && all.indexOf(n) === i).join(", ") || "Your own pin"}. {mark === "assumed" ? "Counted as found, because this area is at 100%." : full && said === "open" ? "You said it isn't found, so it stays open even at 100%." : `${SAID[mark]}.`}</p>
      <div class="map-choice">
        <button type="button" class={isDone(mark) ? "" : "main"} onClick={() => { act.say([p.id], isDone(mark) ? "open" : "found"); if (!isDone(mark)) close(); }}>{isDone(mark) ? "Not found yet" : "Found it"}</button>
        {!isDone(mark) && <button type="button" onClick={() => act.say([p.id], mark === "want" ? "open" : "want")}>{mark === "want" ? "Take off my list" : "Check this later"}</button>}
        {leads && go && <button type="button" onClick={() => go(leads.id)}>Open {fullName(leads)}</button>}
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
function Show({ c, mark, act, load, canType, find: example }: PanelProps & { load?: Load; find: string }) {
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
      <Tick on={c.showDone} change={act.setShowDone}><span>Show found ones too</span></Tick>
      {canType && c.kinds.length > 12 && <input id="find-kind" type="search" aria-label="Find a kind of pin" placeholder={`Find, such as ${example}`} value={find} onInput={(e) => setFind(e.currentTarget.value)} />}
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
    </section>
  );
}

/** Every region, the areas in it and the named places in those. Each has its own count, and all of it adds up to the region. */
function Areas({ c, mark, act, canType, counts: counted, show, others }: PanelProps & { counts: string; show?: (places: Place[]) => void; others?: () => void }) {
  const regions = c.areas.filter((a) => !a.parent);
  const [open, setOpen] = useState<string[]>(() => (regions.length === 1 ? [regions[0]!.id] : []));
  const parts = useMemo(() => {
    const t = new Map<string, Area[]>();
    for (const a of c.areas) if (a.parent) t.set(a.parent, [...(t.get(a.parent) ?? []), a]);
    return t;
  }, [c.areas]);
  const tally = useMemo(() => {
    const counts = new Set(c.kinds.filter((k) => k.counts).map((k) => k.id));
    const up = new Map(c.areas.map((a) => [a.id, a.parent]));
    const t = new Map(c.areas.map((a) => [a.id, { all: [] as Place[], left: [] as Place[] }]));
    for (const p of c.places) {
      if (!counts.has(p.kind)) continue;
      const done = isDone(mark(p));
      for (let id = p.spot ?? p.area as string | undefined; id; id = up.get(id)) { const n = t.get(id); n?.all.push(p); if (!done) n?.left.push(p); }
    }
    return t;
  }, [c.places, c.kinds, c.areas, mark]);
  const row = (a: Area) => {
    const { all, left } = tally.get(a.id)!;
    const inside = parts.get(a.id) ?? [];
    const on = open.includes(a.id);
    const rest = all.length - inside.reduce((n, x) => n + tally.get(x.id)!.all.length, 0);
    const share = a.spot || a.percent === null || a.open ? (all.length ? 1 - left.length / all.length : 0) : a.percent / 100;
    return (
      <li key={a.id} class="map-area">
        <button type="button" aria-expanded={on} onClick={() => setOpen(on ? open.filter((x) => x !== a.id) : [...open, a.id])}>
          <span>{a.name}</span>{!a.spot && <b>{a.open ? `${a.open.length} open` : a.percent === null ? "–" : `${a.percent}%`}</b>}
          <i style={{ "--at": share }} />
          <small>{!all.length ? "Nothing to collect here" : left.length ? `${left.length} of ${all.length} pins left` : "Every pin is done"}{a.unsure && `. ${a.unsure}`}{a.open && `. Still open: ${a.open.slice(0, 3).join(", ")}${a.open.length > 3 ? ` and ${a.open.length - 3} more` : ""}`}</small>
        </button>
        {on && (
          <form onSubmit={(e) => { e.preventDefault(); const v = (e.currentTarget.elements.namedItem("percent") as HTMLInputElement).value; if (v !== "") act.setPercent(a.id, Math.max(0, Math.min(100, Number(v)))); }}>
            {!a.spot && <label for={`percent-${a.id}`}>{a.open ? `The website says 100% for ${a.name}, but that number leaves some of its areas out. It is finished once all of them are.` : a.from === "region" ? `The 100% of its region covers this area. If that is wrong, type in its own percentage.` : a.percent === null ? a.parent ? "There is no percentage for this one, and its region's number doesn't cover it. So its pins stay open." : "Nobody has given a percentage for this one, so its pins stay open." : `Explored, ${a.from === "website" ? "read from the website" : "typed in by you"}.`}{a.parent && a.percent === 100 && !a.unsure && left.length > 0 && " What is still open lies where two areas meet, or was opened again by you."}{!canType && " You can type it in the app window."}</label>}
            {canType && !a.spot && <div class="map-choice"><input id={`percent-${a.id}`} name="percent" type="number" inputMode="decimal" min="0" max="100" step="0.1" defaultValue={String(a.percent ?? "")} /><button type="submit">Set</button></div>}
            {all.length > 0 && <div class="map-choice">
              {show && <button type="button" onClick={() => show(all)}>Show it</button>}
              {left.length > 0 && <button type="button" onClick={() => act.say(left.map((p) => p.id), "found")}>Mark all found</button>}
              <button type="button" onClick={() => act.say(all.map((p) => p.id), null)}>Clear my marks here</button>
            </div>}
          </form>
        )}
        {on && inside.length > 0 && <ul>
          {inside.map(row)}
          {rest > 0 && <li class="map-rest"><small>{rest} more {rest === 1 ? "pin lies" : "pins lie"} outside every {a.parent ? "named place" : "named area"} here. {rest === 1 ? "It counts" : "They count"} for {a.name}.</small></li>}
        </ul>}
      </li>
    );
  };
  return (
    <section class="map-panel" aria-label="Areas">
      <h2>Areas</h2>
      {regions.length ? <ul>{regions.map(row)}</ul> : <p class="map-hint">This map has no areas of its own. Your pins count for the whole map.</p>}
      {others && <div class="map-choice"><button type="button" onClick={others}>Other maps</button></div>}
      {regions.length > 0 && <Tick on={c.assume} change={act.setAssume}><span>At 100%, count everything as found<small>{counted}. Each area goes by its own percentage first. What you mark yourself always wins.</small></span></Tick>}
    </section>
  );
}

/** The storeys of the place that is open, always one press away. */
function Floors({ sheets = [], sheet, set }: { sheets?: Sheet[]; sheet?: string; set: (id: string) => void }) {
  const here = sheets.find((s) => s.id === sheet);
  const all = here?.floor ? sheets.filter((s) => s.floor && s.name === here.name && s.group === here.group) : [];
  if (all.length < 2) return null;
  return <div class="map-floors" role="group" aria-label={`Floors of ${here!.name}`}>{all.map((s) => <button key={s.id} type="button" aria-pressed={s.id === sheet} onClick={() => set(s.id)}>{s.floor}</button>)}</div>;
}

/** Where nobody offers a map, the person names their own. */
function OwnMaps({ act, canType }: { act: MapActions; canType: boolean }) {
  if (!canType) return <p><small>You can add more maps in the app window.</small></p>;
  return (
    <form class="map-choice" onSubmit={(e) => { e.preventDefault(); const f = e.currentTarget.elements.namedItem("map") as HTMLInputElement; if (f.value.trim()) act.addSheet!(f.value.trim()); f.value = ""; }}>
      <input name="map" maxLength={40} aria-label="Name of a new map" placeholder="Name of a new map" autoComplete="off" />
      <button type="submit">Add</button>
      {act.dropSheet && <button type="button" onClick={act.dropSheet}>Remove this map and its pins</button>}
    </form>
  );
}

/** Every separate map with its own progress, under the world it is a part of. A drop-down list can't open over a game, because that needs the keyboard. */
function Maps({ maps, sheet, set, canType, children }: { maps: NonNullable<MapContent["maps"]>; sheet?: string; set: (id: string) => void; canType: boolean; children?: ComponentChildren }) {
  const here = maps.find((m) => m.id === sheet)?.group;
  const [open, setOpen] = useState(here ?? "");
  const [find, setFind] = useState("");
  const mine = useRef<HTMLLIElement>(null);
  // The open map in sight, without moving anything outside the list. It opens at the top wherever that is enough.
  useLayoutEffect(() => { const [el, list] = [mine.current, mine.current?.closest<HTMLElement>(".map-panel")]; if (el && list && el.offsetTop + el.offsetHeight > list.clientHeight) list.scrollTop = el.offsetTop - list.clientHeight / 2; }, []);
  const word = find.trim().toLowerCase();
  const said = (left: number, all: number) => (!all ? "Nothing to collect here" : left ? `${left} of ${all} pins left` : "Every pin is done");
  const one = (m: (typeof maps)[number], world?: boolean) => (
    <li key={m.id} class="map-area" ref={m.id === sheet ? mine : undefined}><button type="button" aria-current={m.id === sheet} onClick={() => set(m.id)}>
      <span>{fullName(m)}</span>{m.percent !== null && <b>{m.percent}%</b>}
      <i style={{ "--at": m.percent !== null ? m.percent / 100 : m.pins?.[1] ? 1 - m.pins[0] / m.pins[1] : 0 }} />
      <small>{[m.id === sheet && "Open now", world && m.group, m.pins && said(...m.pins)].filter(Boolean).join(". ") || "Open this map"}</small>
    </button></li>
  );
  const groups = [...new Set(maps.flatMap((m) => m.group ?? []))];
  const hits = word ? maps.filter((m) => `${fullName(m)} ${m.group ?? ""}`.toLowerCase().includes(word)) : [];
  return (
    <section class="map-panel" aria-label="Maps">
      <div class="map-top"><h2>Maps</h2>{canType && maps.length > 12 && <input id="find-map" type="search" aria-label="Find a map" placeholder={`Find one of ${maps.length} maps`} value={find} onInput={(e) => setFind(e.currentTarget.value)} />}</div>
      {children}
      <ul>
        {word ? <>{hits.slice(0, 60).map((m) => one(m, true))}{!hits.length && <li><small>No map is called that.</small></li>}{hits.length > 60 && <li><small>And {hits.length - 60} more. Type a little more of the name.</small></li>}</> : <>
          {groups.map((g) => {
            const all = maps.filter((m) => m.group === g);
            const counted = all.filter((m) => m.pins);
            const [left, of] = counted.reduce(([l, n], m) => [l + m.pins![0], n + m.pins![1]], [0, 0]);
            const on = open === g;
            return (
              <li key={g} class="map-area">
                <button type="button" aria-expanded={on} onClick={() => setOpen(on ? "" : g)}>
                  <span>{g}</span><i style={{ "--at": of && counted.length === all.length ? 1 - left / of : 0 }} />
                  <small>{all.length} {all.length === 1 ? "map" : "maps"}{counted.length === all.length ? `. ${said(left, of)}` : counted.length > 0 && `, ${counted.length} counted so far`}</small>
                </button>
                {on && <ul>{all.map((m) => one(m))}</ul>}
              </li>
            );
          })}
          {maps.filter((m) => !m.group).map((m) => one(m))}
        </>}
      </ul>
    </section>
  );
}

const EXTRAS: { id: Auto; name: string; gives: string; catch: string }[] = [
  { id: "follow", name: "Follow my map", gives: "The pins find your in-game map by themselves and stay on it.", catch: "It compares pictures of your screen with a map while the pins are open. That takes some computer power." },
  { id: "collect", name: "Mark what I open", gives: "Open something while you play, and its pin gets marked.", catch: "While you play, it reads the name beside you and finds the spot from the small round map. It can pick the wrong one, so check now and then." },
];
const HOW: Record<Following, string> = { on: "Working. The pins are on your map.", looking: "Looking for your map right now.", waiting: "Waiting. It can't see your in-game map." };

/** The two extras that look at the screen. Each asks before it is switched on, and says how it is doing. */
function Automatic({ c, act, autos, following, watching, over, opens }: { c: MapContent; act: MapActions; autos: Auto[]; following?: Following; watching?: Watching; over: boolean; opens: string }) {
  const [asking, ask] = useState<Auto | "">("");
  const state = (id: Auto) => {
    if (!c.auto[id]) return "Off.";
    if (!over) return "On. It works over the running game.";
    if (id === "follow") return following ? HOW[following] : "Doesn't work on this map, only on the main one.";
    return watching?.text ?? `Ready. It starts as soon as you walk up to a ${opens}.`;
  };
  return (
    <section class="map-panel" aria-label="Automatic">
      <h2>Automatic</h2>
      <ul>
        {EXTRAS.filter((x) => autos.includes(x.id)).map((x) => (
          <li key={x.id}>
            <Tick on={c.auto[x.id]} change={(on) => (on ? ask(x.id) : (ask(""), act.setAuto(x.id, false)))}><span>{x.name}<small>{x.gives}</small></span></Tick>
            {asking === x.id && !c.auto[x.id] ? (
              <div class="map-ask">
                <p>{x.catch}</p>
                <p>The pictures stay on your PC and are not kept. The game itself is never touched, but its makers haven't approved this, so nobody can promise it is free of risk.</p>
                <div class="map-choice"><button type="button" class="main" onClick={() => { act.setAuto(x.id, true); ask(""); }}>Switch on</button><button type="button" onClick={() => ask("")}>Leave off</button></div>
              </div>
            ) : <p class={`map-how ${c.auto[x.id] ? "on" : ""}`} role="status">{state(x.id)}</p>}
          </li>
        ))}
      </ul>
      {autos.includes("collect") && <p><small>"Mark what I open" needs the game in English, and its small round map with north at the top. It doesn't work underground. What you mark yourself always wins.</small></p>}
      {c.seen.size > 0 && <button type="button" onClick={act.forgetSeen}>Take back all {c.seen.size} automatic marks</button>}
    </section>
  );
}

function NewPin({ add, cancel, canType, quick }: { quick: string[]; add: (name: string) => void; cancel: () => void; canType: boolean }) {
  if (!canType) return (
    <>
      <h2>New pin</h2>
      <p>What is here?</p>
      <div class="map-choice">{quick.map((q) => <button key={q} type="button" onClick={() => add(q)}>{q}</button>)}<button type="button" onClick={cancel}>Cancel</button></div>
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
