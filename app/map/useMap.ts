import { useCallback, useEffect, useMemo, useState } from "preact/hooks";
import { isDone, marker } from "../../design/map/marks";
import type { Area, Kind, MapActions, MapContent, Place } from "../../design/map/types";
import type { Store } from "../core/host";
import { noMarks, type MapChange, type MapSaid } from "../core/map";
import type { AppState } from "../core/types";
import { getPicture, getText } from "./fetch";
import type { MapData, MapSource } from "./source";

const OWN: Kind = { id: "own", name: "My own pins", group: "Yours", once: true, counts: false, sign: "M7 21V4M7 4.5c4-2 6 2 11 0v8c-5 2-7-2-11 0" };
const plain = (s: string) => s.toLowerCase().normalize("NFD").replace(/[^a-z0-9]+/g, "");

/** What the person's account knows about each area on this map. */
export function percents(areas: MapData["areas"], known: { name: string; share: number; parent?: string; typed?: true }[]): Area[] {
  return areas.map((a) => {
    const k = known.find((x) => plain(x.name) === plain(a.name));
    return { id: a.id, name: a.name, percent: k ? Math.floor(k.share * 1000 + 1e-6) / 10 : null, from: k?.typed ? "typed in" : "website" };
  });
}

export function useMap(store: Store, state: AppState, accountId: string, source: MapSource, sheet: string) {
  const [data, setData] = useState<MapData | null>(null);
  const [problem, setProblem] = useState("");
  const [tries, again] = useState(0);
  useEffect(() => {
    let here = true;
    setData(null);
    setProblem("");
    source.load(getText, sheet).then((d) => here && setData(d), (e: Error) => here && setProblem(e.message));
    return () => { here = false; };
  }, [source, sheet, tries]);

  const saved = state.data[accountId];
  const marks = saved?.map;
  const m = useMemo(() => ({ ...noMarks(), ...marks }), [marks]);
  const [before, setBefore] = useState<Record<string, MapSaid | null> | null>(null);
  useEffect(() => {
    if (!before) return;
    const t = setTimeout(() => setBefore(null), 6000);
    return () => clearTimeout(t);
  }, [before]);

  const known = saved?.about.areas;
  const kinds = useMemo(() => (data ? [...data.kinds, OWN] : []), [data]);
  const own = useMemo<Place[]>(() => m.own.filter((p) => p.sheet === sheet).map((p) => ({ id: p.id, x: p.x, y: p.y, name: p.name, kind: OWN.id, area: "" })), [m.own, sheet]);
  const places = useMemo(() => (data ? [...data.places, ...own] : []), [data, own]);
  const areas = useMemo(() => percents(data?.areas ?? [], known ?? []), [data, known]);
  const seen = useMemo(() => new Set(m.seen), [m.seen]);
  const hidden = useMemo(() => new Set((data?.kinds ?? []).filter((k) => !(m.kinds[k.id] ?? k.first)).map((k) => k.id).concat(m.kinds.own === false ? ["own"] : [])), [data, m.kinds]);
  const content = useMemo<MapContent>(() => ({ kinds, areas, places, said: m.said, seen, auto: m.auto, assume: m.assume, hidden, showDone: m.showDone }), [kinds, areas, places, m, seen, hidden]);

  const change = useCallback((c: MapChange) => store.do({ do: "map", accountId, change: c }), [store, accountId]);
  const act = useMemo<MapActions>(() => ({
    say: (ids, what) => { setBefore(Object.fromEntries(ids.map((id) => [id, m.said[id] ?? null]))); void change({ map: "say", ids, what }); },
    undo: before ? () => { setBefore(null); void change({ map: "restore", said: before }); } : undefined,
    setPercent: (id, percent) => { const a = areas.find((x) => x.id === id); if (a) void store.do({ do: "setArea", accountId, name: a.name, share: percent / 100 }); },
    setAssume: (assume) => void change({ map: "set", change: { assume } }),
    setShowDone: (showDone) => void change({ map: "set", change: { showDone } }),
    setAuto: (which, on) => void change({ map: "auto", which, on }),
    forgetSeen: () => void change({ map: "forgetSeen" }),
    hide: (id, off) => void change({ map: "kind", id, on: !off }),
    add: (at, name) => void change({ map: "add", pin: { ...at, id: `own-${Date.now()}`, sheet, name } }),
    remove: (id) => void change({ map: "remove", id }),
  }), [m.said, before, areas, change, store, accountId, sheet]);

  // Kept beside the marks, so the backlog can read it without loading the map.
  useEffect(() => {
    if (!data) return;
    const mark = marker(content);
    const counts = new Map(data.kinds.filter((k) => k.counts).map((k) => [k.id, k.name]));
    const left: Record<string, Record<string, [number, number]>> = Object.fromEntries(data.areas.map((a) => [a.name, {}]));
    const names = new Map(data.areas.map((a) => [a.id, a.name]));
    for (const p of data.places) {
      const kind = counts.get(p.kind);
      const area = names.get(p.area);
      if (!kind || !area) continue;
      const n = (left[area]![kind] ??= [0, 0]);
      n[1]++;
      if (!isDone(mark(p))) n[0]++;
    }
    if (Object.entries(left).some(([a, l]) => JSON.stringify(l) !== JSON.stringify(m.left[a]))) void change({ map: "left", left });
  }, [data, content, change]);

  const more = useCallback((p: Place) => source.more(getText, sheet, p), [source, sheet]);
  return { data, problem, retry: () => again(tries + 1), content, act, change, more, picture: getPicture, marks: m };
}
