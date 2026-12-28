import { useCallback, useEffect, useMemo, useRef, useState } from "preact/hooks";
import { isDone, marker } from "../../design/map/marks";
import type { Area, Kind, MapActions, MapContent, Place } from "../../design/map/types";
import type { Store } from "../core/host";
import { noMarks, type MapChange, type MapSaid } from "../core/map";
import type { AppState } from "../core/types";
import { getPicture, getText } from "./fetch";
import { load } from "./loaded";
import type { MapData, MapSource } from "./source";

const OWN: Kind = { id: "own", name: "My own pins", group: "Yours", once: true, counts: false, sign: "M7 21V4M7 4.5c4-2 6 2 11 0v8c-5 2-7-2-11 0" };
const plain = (s: string) => s.toLowerCase().normalize("NFD").replace(/[^a-z0-9]+/g, "");

type Known = { id: string; name: string; share: number; parent?: string; typed?: true };

/** What the person's account knows about each area on this map. */
export function percents(areas: MapData["areas"], known: Known[]): Area[] {
  const names = (a: MapData["areas"][number]) => [a.name, ...(a.also ?? [])].map(plain);
  const all = new Set(areas.flatMap(names));
  return areas.map((a) => {
    const own = names(a);
    // An area may be split in parts. Then the least explored one speaks for it.
    const k = known.filter((x) => own.includes(plain(x.name))).sort((x, y) => x.share - y.share)[0];
    // A part of it that this map can't place: nobody knows which pins that is about, so none count.
    const part = k && known.find((x) => x.parent === k.id && x.share < 1 && !all.has(plain(x.name)));
    return { id: a.id, name: a.name, percent: k ? Math.floor(k.share * 1000 + 1e-6) / 10 : null, from: k?.typed ? "typed in" : "website", ...(part && { unsure: `${part.name} isn't at 100%, and this map doesn't know where it begins` }) };
  });
}

/** The same thing as before if nothing in it changed. Saving anything reads everything anew, and sorting all pins again is slow. */
function useSame<T>(value: T): T {
  const kept = useRef(value);
  if (kept.current !== value && JSON.stringify(kept.current) !== JSON.stringify(value)) kept.current = value;
  return kept.current;
}

export function useMap(store: Store, state: AppState, accountId: string, source: MapSource, sheet: string) {
  const [data, setData] = useState<MapData | null>(null);
  const [problem, setProblem] = useState("");
  const [tries, again] = useState(0);
  useEffect(() => {
    let here = true;
    setData(null);
    setProblem("");
    load(source, sheet).then((d) => here && setData(d), (e: Error) => here && setProblem(e.message));
    return () => { here = false; };
  }, [source, sheet, tries]);

  const saved = state.data[accountId];
  const marks = saved?.map;
  const all = { ...noMarks(), ...marks };
  const [mSaid, mOwn, mKinds, mSeen, mAuto] = [useSame(all.said), useSame(all.own), useSame(all.kinds), useSame(all.seen), useSame(all.auto)];
  const m = useMemo(() => ({ ...all, said: mSaid, own: mOwn, kinds: mKinds, seen: mSeen, auto: mAuto }), [mSaid, mOwn, mKinds, mSeen, mAuto, all.assume, all.showFound, all.asked]);
  const [before, setBefore] = useState<Record<string, MapSaid | null> | null>(null);
  useEffect(() => {
    if (!before) return;
    const t = setTimeout(() => setBefore(null), 6000);
    return () => clearTimeout(t);
  }, [before]);

  const known = useSame(saved?.about.areas);
  const kinds = useMemo(() => (data ? [...data.kinds, OWN] : []), [data]);
  const own = useMemo<Place[]>(() => m.own.filter((p) => p.sheet === sheet).map((p) => ({ id: p.id, x: p.x, y: p.y, name: p.name, kind: OWN.id, area: "" })), [m.own, sheet]);
  const places = useMemo(() => (data ? [...data.places, ...own] : []), [data, own]);
  const areas = useMemo(() => percents(data?.areas ?? [], known ?? []), [data, known]);
  const seen = useMemo(() => new Set(m.seen), [m.seen]);
  const hidden = useMemo(() => new Set((data?.kinds ?? []).filter((k) => !(m.kinds[k.id] ?? k.first)).map((k) => k.id).concat(m.kinds.own === false ? ["own"] : [])), [data, m.kinds]);
  const content = useMemo<MapContent>(() => ({ kinds, areas, places, said: m.said, seen, auto: m.auto, assume: m.assume, hidden, showDone: m.showFound }), [kinds, areas, places, m, seen, hidden]);

  const change = useCallback((c: MapChange) => store.do({ do: "map", accountId, change: c }), [store, accountId]);
  const act = useMemo<MapActions>(() => ({
    say: (ids, what) => { setBefore(Object.fromEntries(ids.map((id) => [id, m.said[id] ?? null]))); void change({ map: "say", ids, what }); },
    undo: before ? () => { setBefore(null); void change({ map: "restore", said: before }); } : undefined,
    setPercent: (id, percent) => { const a = areas.find((x) => x.id === id); if (a) void store.do({ do: "setArea", accountId, name: a.name, share: percent / 100 }); },
    setAssume: (assume) => void change({ map: "set", change: { assume } }),
    setShowDone: (showDone) => void change({ map: "set", change: { showFound: showDone } }),
    setAuto: (which, on) => void change({ map: "auto", which, on }),
    forgetSeen: () => void change({ map: "forgetSeen" }),
    hide: (id, off) => void change({ map: "kind", id, on: !off }),
    add: (at, name) => void change({ map: "add", pin: { ...at, id: `own-${Date.now()}`, sheet, name } }),
    remove: (id) => void change({ map: "remove", id }),
  }), [m.said, before, areas, change, store, accountId, sheet]);

  const old = useRef(all.left);
  old.current = all.left;
  // Kept beside the marks, so the backlog can read it without loading the map.
  useEffect(() => {
    if (!data) return;
    const t = setTimeout(() => {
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
      if (Object.entries(left).some(([a, l]) => JSON.stringify(l) !== JSON.stringify(old.current[a]))) void change({ map: "left", left });
    }, 1500);
    return () => clearTimeout(t);
  }, [data, content.areas, content.said, content.seen, content.assume, change]);

  const more = useCallback((p: Place) => source.more(getText, sheet, p), [source, sheet]);
  return { data, problem, retry: () => again(tries + 1), content, act, change, more, picture: getPicture, marks: { ...m, lay: all.lay } };
}
