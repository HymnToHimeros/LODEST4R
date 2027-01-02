/** Where a sheet lies: a place on the map times `s`, moved by `x` and `y`, is a place on the screen. */
export interface Lay { s: number; x: number; y: number }
export interface Spot { x: number; y: number }

export interface Kind {
  id: string;
  name: string;
  /** One line drawing in a 24 by 24 box. */
  sign: string;
  /** The family it is listed under. */
  group: string;
  /** A picture to use in place of the sign. */
  icon?: string;
  /** Is it found once and for all, or does it grow back? */
  once: boolean;
  /** Taken as found when its area is at 100%. */
  counts: boolean;
  /** Easy to see on the game's own map, so good for lining up. */
  landmark?: boolean;
}

export interface Place extends Spot {
  id: string;
  kind: string;
  area: string;
  /** The named place inside the area, if it lies in one. */
  spot?: string;
  /** Other areas it could belong to just as well. */
  near?: string[];
  name: string;
  /** Another map this one is a door to. */
  leads?: string;
}

/** One of the separate maps a game has. */
export interface Sheet {
  id: string;
  name: string;
  /** The world or region it is a part of, if there are many. */
  group?: string;
  /** The world it is counted under, if that isn't the group. */
  world?: string;
  /** Which storey of a place with several. */
  floor?: string;
}

/** What a game calls things, for the texts around its map. */
export interface Words {
  /** One sentence for a map nobody offers any pins for. */
  empty?: string;
  /** An example for the search. */
  find: string;
  /** Names for a new pin where nothing can be typed. */
  quick: string[];
  /** What is counted as found at 100%, in plain words. */
  counts: string;
  /** What to line the map up by, such as "waypoint". */
  landmark: string;
  /** Something that "Mark what I open" notices, such as "chest". */
  opens: string;
}

/** What is known about one place, looked up only when it is tapped. */
export interface More { text?: string; picture?: string }

export interface Area {
  id: string;
  name: string;
  /** Explored, 0 to 100. Null when nobody has said. */
  percent: number | null;
  /** "region": nobody gave a percentage for this area, but its whole region is at 100%. */
  from: "website" | "typed in" | "region";
  /** What it is a part of. It still counts towards that. */
  parent?: string;
  /** Only a named place. The game gives no percentage for these. */
  spot?: boolean;
  /** Parts of it that aren't finished, or that nobody knows about. It then isn't finished either, whatever its number says. */
  open?: string[];
  /** Why its pins stay open although it is at 100%. */
  unsure?: string;
}

/** What the person said about a place. "open" is said too: it holds against an area that is at 100%. */
export type Said = "open" | "want" | "found";
/** "assumed" is worked out from the area, and is never saved. "seen" was marked by the app while playing. */
export type Mark = Said | "seen" | "assumed";
/** Both look at the screen. Off until switched on, each on its own. */
export type Auto = "follow" | "collect";

/** "on" has found the game's map, "looking" searches for it, "waiting" sees nothing like it. */
export type Following = "on" | "looking" | "waiting";
/** The last thing "Mark what I open" did, in words. */
export interface Watching { text: string }

export interface MapContent {
  kinds: Kind[];
  areas: Area[];
  /** The other separate maps, such as places below the ground or on the Moon. `pins` is what is left of what there is, once somebody counted. */
  maps?: (Sheet & { percent: number | null; pins?: [left: number, all: number] })[];
  places: Place[];
  said: Record<string, Said>;
  /** What the app marked by itself, kept apart from what the person said. */
  seen: ReadonlySet<string>;
  auto: Record<Auto, boolean>;
  /** Take everything in an area at 100% as found. */
  assume: boolean;
  hidden: ReadonlySet<string>;
  showDone: boolean;
}

export interface MapActions {
  /** Null takes back what the person said. */
  say(ids: string[], what: Said | null): void;
  undo?: () => void;
  setPercent(area: string, percent: number): void;
  setAssume(on: boolean): void;
  setAuto(which: Auto, on: boolean): void;
  forgetSeen(): void;
  hide(kind: string, hidden: boolean): void;
  setShowDone(on: boolean): void;
  add(at: Spot, name: string): void;
  remove(id: string): void;
  /** Only where the person makes their own maps. */
  addSheet?(name: string): void;
  dropSheet?(): void;
}
