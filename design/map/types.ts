/** Where a sheet lies: a place on the map times `s`, moved by `x` and `y`, is a place on the screen. */
export interface Lay { s: number; x: number; y: number }
export interface Spot { x: number; y: number }

export interface Kind {
  id: string;
  name: string;
  /** One line drawing in a 24 by 24 box. */
  sign: string;
  /** Is it found once and for all? Things that grow back never count towards an area. */
  once: boolean;
  /** Easy to see on the game's own map, so good for lining up. */
  landmark?: boolean;
}

export interface Place extends Spot { id: string; kind: string; area: string; name: string }

export interface Area {
  id: string;
  name: string;
  /** Explored, 0 to 100. Null when nobody has said. */
  percent: number | null;
  from: "HoYoLAB" | "typed in";
}

/** What the person said about a place. "open" is said too: it holds against an area that is at 100%. */
export type Said = "open" | "want" | "found";
/** "assumed" is worked out from the area, and is never saved. */
export type Mark = Said | "assumed";

export interface MapContent {
  kinds: Kind[];
  areas: Area[];
  places: Place[];
  said: Record<string, Said>;
  /** Take everything in an area at 100% as found. */
  assume: boolean;
  hidden: string[];
  showDone: boolean;
}

export interface MapActions {
  /** Null takes back what the person said. */
  say(ids: string[], what: Said | null): void;
  undo?: () => void;
  setPercent(area: string, percent: number): void;
  setAssume(on: boolean): void;
  hide(kind: string, hidden: boolean): void;
  setShowDone(on: boolean): void;
  add(at: Spot, name: string): void;
  remove(id: string): void;
}
