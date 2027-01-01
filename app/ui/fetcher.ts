import { far } from "./far";

/** Fetches lists and pictures for a page that has no Windows around it. */
export interface Fetcher {
  /** A public list from the web, or the copy that is there already if it is younger than `days`. */
  kept(name: string, url: string, days: number, form?: boolean): Promise<ArrayBuffer>;
  /** A picture cut to size, or whole with a height of 0. Where the page may show it but not look into it, its address. */
  picture(url: string, width: number, height: number): Promise<ArrayBuffer | string>;
  /** Where the page shows a map's pictures from. Missing if they are fetched like everything else. */
  tile?(url: string): string;
}

/** For a phone beside the PC it is the PC. A page that came over the internet puts itself here, before anything is drawn. */
export const fetcher: { by?: Fetcher } = { by: far };
