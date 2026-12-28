import type { Area, Kind, More, Place } from "../../design/map/types";

/** Gets a text from the web, or the copy on this PC if it is younger than `days`. */
export type Get = (name: string, url: string, days: number) => Promise<string>;

export interface Picture {
  /** Size of the whole picture and where it starts, in the map's own units. */
  width: number;
  height: number;
  x: number;
  y: number;
  /** Side of one square in dots, and how often the picture is offered at half the size. */
  tile: number;
  halvings: number;
  /** The address of one square of the picture halved `halved` times. */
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
  picture: Picture;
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
  signs: {
    /** The names of kinds, as the game writes them beside something that can be opened, and where. */
    words: string[];
    part: Part;
    /** Any of these on the screen means it was opened. */
    proof: string[];
    /** The round map in the corner. All in shares of the screen's height. */
    small: { x: number; y: number; radius: number; scale: number };
  };
}

export interface MapSource {
  look?: Look;
  packId: string;
  /** For messages. */
  website: string;
  sheets: { id: string; name: string }[];
  load(get: Get, sheet: string): Promise<MapData>;
  more(get: Get, sheet: string, place: Place): Promise<More>;
}

const modules = import.meta.glob<MapSource>("../../connections/*/map.ts", { eager: true, import: "default" });
export const mapFor = (packId: string) => Object.values(modules).find((m) => m.packId === packId);
