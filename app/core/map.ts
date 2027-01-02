// What a person marked on a map. Like the rest of the base, this knows no game.

export type MapSaid = "open" | "want" | "found";
export interface MapLay { s: number; x: number; y: number }

export interface MapMarks {
  said: Record<string, MapSaid>;
  /** Marked by the app while playing. Never mixed with what the person said. */
  seen: string[];
  own: { id: string; sheet: string; x: number; y: number; name: string }[];
  /** Kinds switched on or off by hand. The others follow the map's own suggestion. */
  kinds: Record<string, boolean>;
  assume: boolean;
  showFound: boolean;
  /** The person was asked how the pins should find their map. */
  asked?: boolean;
  /** Extras that look at the screen. */
  auto: { follow: boolean; collect: boolean };
  /** The map that was open last. */
  last?: string;
  /** Maps the person named themselves, for a game nobody offers any for. */
  sheets?: { id: string; name: string }[];
  /** How the pins last lay over the game, by map. */
  lay: Record<string, MapLay>;
  /** What is left and how much there is, by area and kind. For the backlog. */
  left: Record<string, Record<string, [left: number, all: number]>>;
  /** The region or world an area is a part of, by name. */
  within?: Record<string, string>;
  /** Areas their region's percentage says nothing about, by name. */
  alone?: string[];
  counted?: number;
}

export const noMarks = (): MapMarks => ({ said: {}, seen: [], own: [], kinds: {}, assume: true, showFound: false, auto: { follow: false, collect: false }, lay: {}, left: {} });

/** Goes up when the borders between areas change, because older numbers then count the wrong pins. */
export const COUNTED = 5;
export const withFreshCounts = <T extends { map?: MapMarks }>(d: T): T => (d.map && d.map.counted !== COUNTED ? { ...d, map: { ...d.map, left: {} } } : d);

export type MapChange =
  | { map: "say"; ids: string[]; what: MapSaid | null }
  | { map: "restore"; said: Record<string, MapSaid | null> }
  | { map: "saw"; ids: string[] }
  | { map: "forgetSeen" }
  | { map: "add"; pin: MapMarks["own"][number] }
  | { map: "remove"; id: string }
  | { map: "kind"; id: string; on: boolean }
  | { map: "set"; change: Partial<Pick<MapMarks, "assume" | "showFound" | "asked" | "last">> }
  | { map: "sheet"; id: string; name: string }
  | { map: "dropSheet"; id: string }
  | { map: "auto"; which: keyof MapMarks["auto"]; on: boolean }
  | { map: "lay"; sheet: string; lay: MapLay }
  | { map: "left"; left: MapMarks["left"]; within?: Record<string, string>; alone?: string[] };

export function changeMap(old: MapMarks | undefined, c: MapChange): MapMarks {
  const m = { ...noMarks(), ...old };
  const say = (list: [string, MapSaid | null][]) => {
    const said = { ...m.said };
    for (const [id, what] of list) {
      if (what) said[id] = what;
      else delete said[id];
    }
    return { ...m, said };
  };
  switch (c.map) {
    case "say": return say(c.ids.map((id) => [id, c.what]));
    case "restore": return say(Object.entries(c.said));
    // It never touches a place the person said something about.
    case "saw": {
      const known = new Set(m.seen);
      const fresh = c.ids.filter((id) => !m.said[id] && !known.has(id));
      return fresh.length ? { ...m, seen: [...m.seen, ...fresh] } : m;
    }
    case "forgetSeen": return { ...m, seen: [] };
    case "add": return { ...m, own: [...m.own.filter((p) => p.id !== c.pin.id), c.pin] };
    case "remove": {
      const said = { ...m.said };
      delete said[c.id];
      return { ...m, said, own: m.own.filter((p) => p.id !== c.id) };
    }
    case "kind": return { ...m, kinds: { ...m.kinds, [c.id]: c.on } };
    case "set": return { ...m, ...c.change };
    case "sheet": return { ...m, sheets: [...(m.sheets ?? []).filter((x) => x.id !== c.id), { id: c.id, name: c.name }] };
    case "dropSheet": {
      // Its pins go with it, and what was said about them.
      const gone = new Set(m.own.filter((p) => p.sheet === c.id).map((p) => p.id));
      const { [c.id]: _, ...lay } = m.lay;
      return { ...m, lay, own: m.own.filter((p) => !gone.has(p.id)), said: Object.fromEntries(Object.entries(m.said).filter(([id]) => !gone.has(id))), sheets: (m.sheets ?? []).filter((x) => x.id !== c.id), ...(m.last === c.id && { last: undefined }) };
    }
    case "auto": return { ...m, auto: { ...m.auto, [c.which]: c.on } };
    case "lay": return { ...m, lay: { ...m.lay, [c.sheet]: c.lay } };
    case "left": return { ...m, left: { ...m.left, ...c.left }, within: { ...m.within, ...c.within }, alone: [...new Set([...(m.alone ?? []).filter((n) => !(n in (c.within ?? {}))), ...(c.alone ?? [])])], counted: COUNTED };
  }
}

/** For backups, so that restoring one never switches on something that looks at the screen. */
export const withoutAuto = <T extends { map?: MapMarks }>(d: T): T => (d.map ? { ...d, map: { ...d.map, auto: noMarks().auto } } : d);
