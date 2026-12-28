// Nanoka publishes the tables of Wuthering Waves, one folder per version. Only the version that is live is ever read, never a test version.
// Nothing of theirs is kept in LODEST4R, only on the person's PC.

export const HOST = "static.nanoka.cc";
const DATA = `https://${HOST}`;
export type Get = (name: string, url: string, days: number) => Promise<string>;
export interface Entry { en?: string; name?: string; icon?: string }
export type List<T = Entry> = Record<string, T>;

export async function open(get: Get) {
  const live = (JSON.parse(await get("nanoka-manifest.json", `${DATA}/manifest.json`, 1)) as { ww?: { live?: string } }).ww?.live;
  if (!live || !/^[\w.]+$/.test(live)) throw new Error("Nanoka doesn't say which version of the game is live.");
  return async <T>(what: string) => JSON.parse(await get(`nanoka-ww-${live}-${what}.json`.toLowerCase().replace(/[^a-z0-9.]+/g, "-"), `${DATA}/ww/${live}/${what}.json`, 30)) as T;
}

/** The lists name a picture by its place in the game's files: "/Game/Aki/UI/Some/Place/Name.Name". */
export const picture = (path?: string) => {
  const m = path?.match(/^\/Game\/Aki\/UI\/([\w/-]+)\.[\w-]+$/);
  return m ? `${DATA}/assets/ww/${m[1]}.webp` : undefined;
};
export const ELEMENTS = ["", "Glacio", "Fusion", "Electro", "Aero", "Spectro", "Havoc"];
export const WEAPONS = ["", "Broadblade", "Sword", "Pistols", "Gauntlets", "Rectifier"];
