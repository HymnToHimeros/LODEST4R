import type { Area, Auto, Kind, More, Place, Sheet, Words } from "../../design/map/types";

/** Gets a text from the web, or the copy on this PC if it is younger than `days`. A few websites want to be asked with an empty `form`. */
export type Get = (name: string, url: string, days: number, form?: boolean) => Promise<string>;

/** Reads an answer. If the copy on this PC is no good, such as a refusal that was kept by accident, the website is asked once more. */
export async function sure<T>(get: Get, name: string, url: string, days: number, read: (text: string) => T): Promise<T> {
  try { return read(await get(name, url, days)); } catch { return read(await get(name, url, 0)); }
}

export interface Picture {
  /** Size of the whole picture and where it starts, in the map's own units. */
  width: number;
  height: number;
  x: number;
  y: number;
  /** The colour around the land, where the picture isn't see-through there. The page then goes on in it. */
  back?: string;
  /** How much of it is empty, on both sides and above and below. */
  margin?: [x: number, y: number];
  /** Side of one square in dots, and how often the picture is offered at half the size. */
  tile: number;
  halvings: number;
  /** It comes in one piece. `at` then gives that piece, in any size. */
  whole?: true;
  /** The squares always show the same land. Halved ones are only less sharp. */
  fixed?: true;
  /** The address of one square of the picture, or nothing where there is none, halved `halved` times. */
  at(halved: number, column: number, row: number): string;
}

/** A region, an area in it, or a named place in an area. */
export interface MapArea extends Pick<Area, "id" | "name" | "parent" | "spot"> {
  /** The region's percentage speaks for this area too. */
  within?: boolean;
  /** Another name an account may use for it. */
  also?: string[];
}

export interface MapData {
  kinds: (Kind & { /** Shown until the person chooses otherwise. */ first?: boolean })[];
  areas: MapArea[];
  places: Place[];
  /** Left out where nobody offers one. Pins then lie on an empty sheet inside the app, and on the game's own map over the game. */
  picture?: Picture;
}

/** Shares of the screen's width and height. */
interface Part { left: number; top: number; right: number; bottom: number }

/** What the extras need to know to recognise this game's screen. */
export interface Look {
  /** The one map this works for. */
  sheet: string;
  /** How often the picture is halved before comparing. */
  halved: number;
  /** Where the game shows its map, and how small and large it can be: dots for a map unit, for each dot of the screen's height. */
  part: Part;
  smallest: number;
  largest: number;
  /** Left out where nothing can be read off the screen. */
  signs?: {
    /** The names of kinds, as the game writes them beside something that can be opened, and where. */
    words: string[];
    part: Part;
    /** Any of these on the screen means it was opened. */
    proof: string[];
    /** The round map in the corner. All in shares of the screen's height. */
    small: { x: number; y: number; radius: number; scale: number };
  };
}

export const autosOf = (look?: Look): Auto[] => (look ? ["follow", ...(look.signs ? ["collect" as const] : [])] : []);

export interface MapSource {
  look?: Look;
  packId: string;
  /** For messages. Left out if there is no website, and every pin is the person's own. */
  website?: string;
  /** How sure the pins are, if that needs saying. */
  note?: string;
  /** The game's own words for the texts around the map. */
  words?: Partial<Words>;
  /** Every separate map. A game that adds some often is asked each time. Without a website this is the first one, and the person adds more. */
  sheets: Sheet[] | ((get: Get) => Promise<Sheet[]>);
  /** How the addresses begin that a browser isn't allowed to read, because the website only lets its own pages do so. The program on the PC has no such limit. */
  closed?: string[];
  load(get: Get, sheet: string): Promise<MapData>;
  more?(get: Get, sheet: string, place: Place): Promise<More>;
  /** The pins of one map alone, where there are many small maps. All of them are then counted, so their list can say what is left on each. */
  count?(get: Get, sheet: string): Promise<Pick<MapData, "kinds" | "areas" | "places">>;
}

const modules = import.meta.glob<MapSource>("../../connections/*/map.ts", { eager: true, import: "default" });
export const mapFor = (packId: string) => Object.values(modules).find((m) => m.packId === packId);
export const isClosed = (url: string) => Object.values(modules).some((m) => m.closed?.some((c) => url.startsWith(c)));
