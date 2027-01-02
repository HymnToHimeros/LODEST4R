import { useCallback, useEffect, useMemo, useRef, useState } from "preact/hooks";
import { fullName, isDone, marker } from "../../design/map/marks";
import type { Area, Kind, MapActions, MapContent, Place, Sheet } from "../../design/map/types";
import type { Store } from "../core/host";
import { explored, type Region } from "../core/explored";
import { noMarks, type MapChange, type MapMarks, type MapSaid } from "../core/map";
import type { AppState } from "../core/types";
import { getPicture, getText } from "./fetch";
import { load } from "./loaded";
import type { MapData, MapSource } from "./source";

const OWN: Kind = { id: "own", name: "My own pins", group: "Yours", once: true, counts: false, sign: "M7 21V4M7 4.5c4-2 6 2 11 0v8c-5 2-7-2-11 0" };
const plain = (s: string) => s.toLowerCase().normalize("NFD").replace(/[^a-z0-9]+/g, "");

type Known = { id: string; name: string; share: number; parent?: string; typed?: true };

/** What is known about each area on this map. Each one stands for itself: a region only speaks for an area that has no percentage of its own. */
export function percents(areas: MapData["areas"], known: Known[]): Area[] {
  const all = new Set(areas.flatMap((a) => [a.name, ...(a.also ?? [])]).map(plain));
  const least = (list: Known[]) => list.sort((x, y) => x.share - y.share)[0];
  // An account may have one name for several areas that differ after a colon.
  const find = (names: string[]) => least(known.filter((x) => names.map(plain).includes(plain(x.name)))) ?? least(known.filter((x) => names.some((n) => n.includes(":") && plain(n.split(":")[0]!) === plain(x.name))));
  // Some cities are called like their whole region. Then the number is the region's.
  const regions = new Set(areas.filter((a) => !a.parent).map((a) => plain(a.name)));
  const spots = new Map<string, string[]>();
  for (const a of areas) if (a.spot && !regions.has(plain(a.name))) spots.set(a.parent!, [...(spots.get(a.parent!) ?? []), a.name]);
  const done = new Map<string, Area>();
  for (const a of areas) {
    const { id, name, parent, spot } = a;
    const base = { id, name, ...(parent && { parent }), ...(spot && { spot }) };
    // If a place inside has a number of its own, the least explored one speaks for the area.
    const k = spot ? undefined : find([name, ...(spots.get(id) ?? [])]) ?? (a.also && find(a.also));
    const region = parent && a.within ? done.get(parent) : undefined;
    if (k) {
      // A part of it that this map can't place: nobody knows which pins that is about, so none count.
      const part = known.find((x) => x.parent === k.id && x.share < 1 && !all.has(plain(x.name)));
      done.set(id, { ...base, percent: Math.floor(k.share * 1000 + 1e-6) / 10, from: k.typed ? "typed in" : "website", ...(part && { unsure: `${part.name} isn't at 100%, and this map doesn't know where it begins` }) });
    } else if (region?.percent === 100 && !region.unsure) done.set(id, { ...base, percent: 100, from: "region" });
    else done.set(id, { ...base, percent: null, from: "website" });
  }
  // A region is only as finished as all of its parts.
  for (const a of done.values()) if (!a.parent && a.percent === 100) {
    const open = [...done.values()].filter((x) => x.parent === a.id && !x.spot && (x.percent !== 100 || x.unsure));
    if (open.length) a.open = open.map((x) => x.name);
  }
  return [...done.values()];
}

/** Some parts of a region are on a map of their own, or on none at all. They keep it open too. */
export function wholly(areas: Area[], all: ReturnType<typeof explored>): Area[] {
  return areas.map((a) => {
    const r = a.parent || a.percent !== 100 ? undefined : all.find((x) => plain(x.name) === plain(a.name));
    return r?.open.length ? { ...a, open: r.open.map((p) => p.name) } : a;
  });
}

/** What is left and how much there is, by area and kind. */
export function leftOf(data: Pick<MapData, "kinds" | "areas" | "places">, c: Parameters<typeof marker>[0]): MapMarks["left"] {
  const mark = marker(c);
  const counts = new Map(data.kinds.filter((k) => k.counts).map((k) => [k.id, k.name]));
  const left: MapMarks["left"] = Object.fromEntries(data.areas.filter((a) => !a.spot).map((a) => [a.name, {}]));
  const byId = new Map(data.areas.map((a) => [a.id, a]));
  for (const p of data.places) {
    const kind = counts.get(p.kind);
    if (!kind) continue;
    const done = isDone(mark(p));
    // Each area for itself, and once more for the region it is a part of.
    for (let a = byId.get(p.area); a; a = a.parent ? byId.get(a.parent) : undefined) {
      const n = (left[a.name]![kind] ??= [0, 0]);
      n[1]++;
      if (!done) n[0]++;
    }
  }
  return left;
}

/** Which region or world each area belongs to, by name. */
export function regionsOf(data: Pick<MapData, "areas">, sheet?: Sheet): Record<string, string> {
  const byId = new Map(data.areas.map((a) => [a.id, a]));
  const world = sheet?.world ?? sheet?.group;
  return Object.fromEntries(data.areas.filter((a) => !a.spot).flatMap((a) => {
    let top = a;
    while (top.parent && byId.has(top.parent)) top = byId.get(top.parent)!;
    const home = world ?? top.name;
    return home === a.name ? [] : [[a.name, home]];
  }));
}

/** Areas their region's number says nothing about. */
export const aloneIn = (data: Pick<MapData, "areas">) => data.areas.filter((a) => a.parent && !a.spot && !a.within).map((a) => a.name);

/** The same thing as before if nothing in it changed. Saving anything reads everything anew, and sorting all pins again is slow. */
function useSame<T>(value: T): T {
  const kept = useRef(value);
  if (kept.current !== value && JSON.stringify(kept.current) !== JSON.stringify(value)) kept.current = value;
  return kept.current;
}

/** Every separate map of the game, and the one that was open last. */
export function useSheets(store: Store, state: AppState, accountId: string, source: MapSource) {
  const { sheets: given } = source;
  const [asked, setAsked] = useState<Sheet[] | null>(null);
  const [problem, setProblem] = useState("");
  const [tries, again] = useState(0);
  useEffect(() => {
    if (Array.isArray(given)) return;
    let here = true;
    setProblem("");
    given(getText).then((s) => here && setAsked(s), (e: Error) => here && setProblem(e.message));
    return () => { here = false; };
  }, [given, tries]);
  const marks = state.data[accountId]?.map;
  const mine = useSame(marks?.sheets);
  const sheets = useMemo(() => { const all = Array.isArray(given) ? given : asked; return all && [...all, ...(mine ?? [])]; }, [given, asked, mine]);
  const setSheet = useCallback((last: string) => void store.do({ do: "map", accountId, change: { map: "set", change: { last } } }), [store, accountId]);
  return { sheets, sheet: sheets?.find((s) => s.id === marks?.last)?.id ?? sheets?.[0]?.id, setSheet, fresh: !marks?.last, problem, retry: () => again(tries + 1) };
}

export function useMap(store: Store, state: AppState, accountId: string, source: MapSource, sheets: Sheet[], sheet: string, regions?: Region[]) {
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
  // Where every pin is the person's own, those are all there is to line the map up by.
  const kinds = useMemo(() => (data ? [...data.kinds, source.website ? OWN : { ...OWN, landmark: true }] : []), [data, source]);
  const own = useMemo<Place[]>(() => m.own.filter((p) => p.sheet === sheet).map((p) => ({ id: p.id, x: p.x, y: p.y, name: p.name, kind: OWN.id, area: "" })), [m.own, sheet]);
  const places = useMemo(() => (data ? [...data.places, ...own] : []), [data, own]);
  const mLeft = useSame(all.left);
  const [mWithin, mAlone] = [useSame(all.within), useSame(all.alone)];
  const areas = useMemo(() => wholly(percents(data?.areas ?? [], known ?? []), explored(known ?? [], { within: mWithin, alone: mAlone, left: mLeft }, regions)), [data, known, mWithin, mAlone, mLeft, regions]);
  const maps = useMemo(() => {
    const percent = new Map(percents(sheets.map((s) => ({ id: s.id, name: fullName(s) })), known ?? []).map((s) => [s.id, s.percent]));
    return sheets.map((s) => {
      const counted = Object.values(mLeft[fullName(s)] ?? {});
      const sum = (n: 0 | 1) => counted.reduce((all, k) => all + k[n], 0);
      return { ...s, percent: percent.get(s.id) ?? null, ...(mLeft[fullName(s)] && { pins: [sum(0), sum(1)] as [number, number] }) };
    });
  }, [sheets, known, mLeft]);
  const seen = useMemo(() => new Set(m.seen), [m.seen]);
  const hidden = useMemo(() => new Set((data?.kinds ?? []).filter((k) => !(m.kinds[k.id] ?? k.first)).map((k) => k.id).concat(m.kinds.own === false ? ["own"] : [])), [data, m.kinds]);
  const content = useMemo<MapContent>(() => ({ kinds, areas, maps, places, said: m.said, seen, auto: m.auto, assume: m.assume, hidden, showDone: m.showFound }), [kinds, areas, maps, places, m, seen, hidden]);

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
    ...(!source.website && {
      addSheet: (name: string) => { const id = `own-map-${Date.now()}`; void change({ map: "sheet", id, name }); void change({ map: "set", change: { last: id } }); },
      ...(sheets[0]?.id !== sheet && { dropSheet: () => void change({ map: "dropSheet", id: sheet }) }),
    }),
  }), [m.said, before, areas, change, store, accountId, source, sheets, sheet]);

  const old = useRef(all.left);
  old.current = all.left;
  // Kept beside the marks, so the backlog can read it without loading the map.
  useEffect(() => {
    if (!data) return;
    const t = setTimeout(() => {
      const left = leftOf(data, content);
      if (Object.entries(left).some(([a, l]) => JSON.stringify(l) !== JSON.stringify(old.current[a]))) void change({ map: "left", left, within: regionsOf(data, sheets.find((s) => s.id === sheet)), alone: aloneIn(data) });
    }, 1500);
    return () => clearTimeout(t);
  }, [data, content.areas, content.said, content.seen, content.assume, change, sheets, sheet]);

  const more = useMemo(() => source.more && ((p: Place) => source.more!(getText, sheet, p)), [source, sheet]);
  return { data, own, problem, retry: () => again(tries + 1), content, act, change, more, picture: getPicture, marks: { ...m, lay: all.lay } };
}

/** Counts the maps nobody has opened yet, one after the other, so that the list of maps can say what is on each. */
export function useCounts(store: Store, accountId: string, source: MapSource, sheets: Sheet[], on = true) {
  useEffect(() => {
    const { count } = source;
    if (!count || !on) return;
    let here = true;
    const marks = () => ({ ...noMarks(), ...store.state.data[accountId]?.map });
    void (async () => {
      // Every map of a world is named right away, so that no world looks finished while some of its maps aren't counted.
      let found: MapMarks["left"] = {}, within = Object.fromEntries(sheets.flatMap((s) => { const world = s.world ?? s.group; return world && world !== fullName(s) ? [[fullName(s), world]] : []; }));
      const save = () => { if (Object.keys(found).length) void store.do({ do: "map", accountId, change: { map: "left", left: found, within } }); found = {}; within = {}; };
      let missed = 0;
      for (const s of sheets) {
        if (!here || missed > 4) break;
        if (marks().left[fullName(s)]) continue;
        // One that can't be fetched is simply not counted this time.
        const data = await count(getText, s.id).catch(() => null);
        missed = data ? 0 : missed + 1;
        const m = marks();
        if (data) Object.assign(within, regionsOf(data, s));
        if (data) Object.assign(found, leftOf(data, { said: m.said, seen: new Set(m.seen), assume: false, areas: [], kinds: data.kinds }));
        if (Object.keys(found).length >= 12) save();
        await new Promise((r) => setTimeout(r, 300));
      }
      save();
    })();
    return () => { here = false; };
  }, [store, accountId, source, sheets, on]);
}
