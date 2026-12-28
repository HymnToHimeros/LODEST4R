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

export interface MapData {
  kinds: (Kind & { /** Shown until the person chooses otherwise. */ first?: boolean })[];
  areas: Pick<Area, "id" | "name">[];
  places: Place[];
  picture: Picture;
}

export interface MapSource {
  packId: string;
  /** For messages. */
  website: string;
  sheets: { id: string; name: string }[];
  load(get: Get, sheet: string): Promise<MapData>;
  more(get: Get, sheet: string, place: Place): Promise<More>;
}

const modules = import.meta.glob<MapSource>("../../connections/*/map.ts", { eager: true, import: "default" });
export const mapFor = (packId: string) => Object.values(modules).find((m) => m.packId === packId);
