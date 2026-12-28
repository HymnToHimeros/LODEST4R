import { render } from "preact";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "preact/hooks";
import "../../look/style.css";
import "../../skins/genshin/skin.css";
import "../map.css";
import { MapView } from "../MapView";
import { isDone, marker } from "../marks";
import { content as sample } from "../sample";
import { toScreen, zoom } from "../sheet";
import type { Lay, MapActions, MapContent } from "../types";
import { Ground, HIGH, WIDE } from "./Ground";
import "./preview.css";

type Acts = MapActions & { pretend(): void };

function useMap(): [MapContent, Acts] {
  const [c, set] = useState(sample);
  const [before, setBefore] = useState<MapContent["said"] | null>(null);
  useEffect(() => {
    if (!before) return;
    const t = setTimeout(() => setBefore(null), 6000);
    return () => clearTimeout(t);
  }, [before]);
  const act: Acts = {
    say: (ids, what) => {
      setBefore(c.said);
      const said = { ...c.said };
      for (const id of ids) { if (what) said[id] = what; else delete said[id]; }
      set({ ...c, said });
    },
    undo: before ? () => { set({ ...c, said: before }); setBefore(null); } : undefined,
    setPercent: (id, percent) => set({ ...c, areas: c.areas.map((a) => (a.id === id ? { ...a, percent, from: "typed in" } : a)) }),
    setAssume: (assume) => set({ ...c, assume }),
    setAuto: (which, on) => set({ ...c, auto: { ...c.auto, [which]: on } }),
    forgetSeen: () => set({ ...c, seen: new Set() }),
    pretend: () => { const p = c.places.find((x) => x.kind === "chest" && !isDone(marker(c)(x)) && !c.said[x.id]); if (p) set({ ...c, seen: new Set([...c.seen, p.id]) }); },
    hide: (kind, on) => set({ ...c, hidden: new Set(on ? [...c.hidden, kind] : [...c.hidden].filter((k) => k !== kind)) }),
    setShowDone: (showDone) => set({ ...c, showDone }),
    add: (at, name) => set({ ...c, places: [...c.places, { ...at, id: `own-${Date.now()}`, kind: "own", area: "", name }] }),
    remove: (id) => set({ ...c, places: c.places.filter((p) => p.id !== id) }),
  };
  return [c, act];
}

const points = sample.places.filter((p) => p.kind === "waypoint");

function Preview() {
  const stage = useRef<HTMLDivElement>(null);
  const [over, setOver] = useState(true);
  const [open, setOpen] = useState(true);
  const [moving, setMoving] = useState(false);
  const [game, setGame] = useState<Lay>({ s: 1, x: 0, y: 0 });
  const [sheet, setSheet] = useState(game);
  const [own, setOwn] = useState(game);
  const [c, act] = useMap();

  useLayoutEffect(() => {
    const { clientWidth: w, clientHeight: h } = stage.current!;
    const s = Math.max(w / WIDE, h / HIGH) * 1.12;
    const first = { s, x: w / 2 - 800 * s, y: h / 2 - 510 * s };
    setGame(first); setSheet(first);
    const fit = Math.max(Math.min(w / 1300, h / 900), 0.42);
    setOwn({ s: fit, x: w / 2 - 780 * fit, y: h / 2 - 510 * fit });
  }, []);
  useEffect(() => {
    const key = (e: KeyboardEvent) => { if (e.altKey && e.code === "Digit4") { e.preventDefault(); setOpen((o) => !o); setMoving(false); } };
    addEventListener("keydown", key);
    return () => removeEventListener("keydown", key);
  }, []);

  // The pretend game answers to the mouse only while the layer lets it through.
  const free = over && (moving || !open);
  const live = useRef(game);
  live.current = game;
  const fingers = useMemo(() => new Map<number, { x: number; y: number }>(), []);
  const put = (l: Lay) => { live.current = l; setGame(l); if (c.auto.follow) setSheet(l); };
  const spot = (e: PointerEvent | WheelEvent) => { const r = stage.current!.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
  useEffect(() => {
    const el = stage.current!;
    const wheel = (e: WheelEvent) => { if (free) { e.preventDefault(); put(zoom(live.current, Math.exp(-e.deltaY * 0.0012), spot(e))); } };
    el.addEventListener("wheel", wheel, { passive: false });
    return () => el.removeEventListener("wheel", wheel);
  });
  const down = (e: PointerEvent) => { if (free && !(e.target as HTMLElement).closest("button")) { fingers.set(e.pointerId, spot(e)); stage.current!.setPointerCapture(e.pointerId); } };
  const drag = (e: PointerEvent) => {
    const was = fingers.get(e.pointerId);
    if (!was) return;
    const p = spot(e);
    const other = [...fingers].find(([id]) => id !== e.pointerId)?.[1];
    fingers.set(e.pointerId, p);
    const l = live.current;
    put(other ? zoom(l, Math.hypot(p.x - other.x, p.y - other.y) / (Math.hypot(was.x - other.x, was.y - other.y) || 1), other) : { ...l, x: l.x + p.x - was.x, y: l.y + p.y - was.y });
  };
  const up = (e: PointerEvent) => fingers.delete(e.pointerId);

  return (
    <div class="try">
      <header>
        <div role="group" aria-label="Where the map is">
          <button type="button" aria-pressed={over} onClick={() => { setOver(true); setMoving(false); }}>Over the game</button>
          <button type="button" aria-pressed={!over} onClick={() => { setOver(false); setMoving(false); }}>In the app</button>
        </div>
        {over && c.auto.collect ? <button type="button" class="pretend" onClick={act.pretend}>Pretend to open a chest</button> : <p>Invented map, sample pins and numbers</p>}
      </header>
      <div ref={stage} class={`stage own skin-genshin ${over ? "theirs-under" : "ours-under"} ${free ? "moving" : ""}`} data-style="midnight" onPointerDown={down} onPointerMove={drag} onPointerUp={up} onPointerCancel={up}>
        {over && <Ground lay={game} />}
        {over && <div class="game-points">{points.map((p) => { const s = toScreen(game, p); return <svg key={p.id} viewBox="0 0 24 24" style={{ transform: `translate(${s.x}px, ${s.y}px)` }}><path d="M12 2 16 12 12 22 8 12Z" /></svg>; })}</div>}
        {over && open && <MapView key="over" over content={c} act={act} lay={c.auto.follow ? game : sheet} setLay={setSheet} letThrough={setMoving} close={() => { setOpen(false); setMoving(false); }} shortcut="Alt+4" autos={["follow", "collect"]} />}
        {over && !open && <button type="button" class="start" onClick={() => setOpen(true)}>Show the pins (Alt+4)</button>}
        {!over && <MapView key="app" over={false} content={c} act={act} lay={own} setLay={setOwn}><Ground lay={own} own /></MapView>}
      </div>
    </div>
  );
}
render(<Preview />, document.getElementById("root")!);
