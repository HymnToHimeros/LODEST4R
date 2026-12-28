import { render } from "preact";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "preact/hooks";
import "../../look/style.css";
import "../../skins/genshin/skin.css";
import "../map.css";
import { live } from "../live";
import { MapView, type Phase } from "../MapView";
import { isDone, marker } from "../marks";
import { content as sample } from "../sample";
import { toScreen, zoom } from "../sheet";
import type { Following, Lay, MapActions, MapContent, Watching } from "../types";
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

const START: Lay = { s: 1, x: 0, y: 0 };

function Preview() {
  const stage = useRef<HTMLDivElement>(null);
  const [over, setOver] = useState(true);
  const [open, setOpen] = useState(true);
  const [phase, setPhase] = useState<Phase>("ready");
  const [asked, setAsked] = useState(false);
  const [game, setGame] = useState(START);
  const [own, setOwn] = useState(START);
  const [following, setFollowing] = useState<Following>("looking");
  const [watching, setWatching] = useState<Watching>();
  const pins = useMemo(() => live(START), []);
  const sheet = useMemo(() => live(START), []);
  const [c, act] = useMap();

  useLayoutEffect(() => {
    const { clientWidth: w, clientHeight: h } = stage.current!;
    const s = Math.max(w / WIDE, h / HIGH) * 1.12;
    const first = { s, x: w / 2 - 800 * s, y: h / 2 - 510 * s };
    setGame(first);
    pins.put({ s: s * 0.8, x: first.x + 160 * s, y: first.y + 60 * s });
    const fit = Math.max(Math.min(w / 1300, h / 900), 0.42);
    sheet.put({ s: fit, x: w / 2 - 780 * fit, y: h / 2 - 510 * fit });
    return sheet.watch(setOwn);
  }, []);
  useEffect(() => setOwn(sheet.now()), []);
  // The real one takes a moment to find the map too.
  useEffect(() => {
    if (!c.auto.follow || phase === "lining") return;
    setFollowing("looking");
    const t = setTimeout(() => { setFollowing("on"); pins.put(at.current); }, 1200);
    return () => clearTimeout(t);
  }, [c.auto.follow, phase, open]);
  useEffect(() => {
    const key = (e: KeyboardEvent) => { if (e.altKey && e.code === "Digit4") { e.preventDefault(); setOpen((o) => !o); } };
    addEventListener("keydown", key);
    return () => removeEventListener("keydown", key);
  }, []);

  // The pretend game gets the mouse wherever the real one would.
  const free = over && (!open || (asked && phase === "ready"));
  const at = useRef(game);
  at.current = game;
  const fingers = useMemo(() => new Map<number, { x: number; y: number }>(), []);
  const put = (l: Lay) => { at.current = l; setGame(l); if (c.auto.follow && following === "on") pins.put(l); };
  const spot = (e: PointerEvent | WheelEvent) => { const r = stage.current!.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
  useEffect(() => {
    const el = stage.current!;
    const wheel = (e: WheelEvent) => { if (free && !(e.target as HTMLElement).closest(".map-panel, .map-card")) { e.preventDefault(); put(zoom(at.current, Math.exp(-e.deltaY * 0.0012), spot(e))); } };
    el.addEventListener("wheel", wheel, { passive: false });
    return () => el.removeEventListener("wheel", wheel);
  });
  const down = (e: PointerEvent) => { if (free && !(e.target as HTMLElement).closest("button, .map-panel, .map-card")) { fingers.set(e.pointerId, spot(e)); stage.current!.setPointerCapture(e.pointerId); } };
  const drag = (e: PointerEvent) => {
    const was = fingers.get(e.pointerId);
    if (!was) return;
    const p = spot(e);
    const other = [...fingers].find(([id]) => id !== e.pointerId)?.[1];
    fingers.set(e.pointerId, p);
    const l = at.current;
    put(other ? zoom(l, Math.hypot(p.x - other.x, p.y - other.y) / (Math.hypot(was.x - other.x, was.y - other.y) || 1), other) : { ...l, x: l.x + p.x - was.x, y: l.y + p.y - was.y });
  };
  const up = (e: PointerEvent) => fingers.delete(e.pointerId);

  return (
    <div class="try">
      <header>
        <div role="group" aria-label="Where the map is">
          <button type="button" aria-pressed={over} onClick={() => { setOver(true); }}>Over the game</button>
          <button type="button" aria-pressed={!over} onClick={() => { setOver(false); }}>In the app</button>
        </div>
        {over && c.auto.collect ? <button type="button" class="pretend" onClick={() => { act.pretend(); setWatching({ text: `Common Chest marked at ${new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}.` }); }}>Pretend to open a chest</button> : <p>Invented map, sample pins and numbers</p>}
      </header>
      <div ref={stage} class={`stage own skin-genshin ${over ? "theirs-under" : "ours-under"} ${free ? "moving" : ""}`} data-style="midnight" onPointerDown={down} onPointerMove={drag} onPointerUp={up} onPointerCancel={up}>
        {over && <Ground lay={game} />}
        {over && <div class="game-points">{points.map((p) => { const s = toScreen(game, p); return <svg key={p.id} viewBox="0 0 24 24" style={{ transform: `translate(${s.x}px, ${s.y}px)` }}><path d="M12 2 16 12 12 22 8 12Z" /></svg>; })}</div>}
        {!over && <Ground lay={own} own />}
        {over && open && <MapView key="over" over content={c} act={act} live={pins} watch={setPhase} close={() => setOpen(false)} shortcut="Alt+4" autos={["follow", "collect"]}
          following={c.auto.follow ? following : undefined} watching={watching} ask={asked ? undefined : (follow) => { setAsked(true); if (follow) act.setAuto("follow", true); }} />}
        {over && !open && <button type="button" class="start" onClick={() => setOpen(true)}>Show the pins (Alt+4)</button>}
        {!over && <MapView key="app" over={false} content={c} act={act} live={sheet} />}
      </div>
    </div>
  );
}
render(<Preview />, document.getElementById("root")!);
