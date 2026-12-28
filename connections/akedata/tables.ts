// AKEData publishes the numbers of Arknights: Endfield, one folder per version. Nothing of it is kept in LODEST4R, only on the person's PC.
// It asks to be named, to be asked gently and to have copies kept, so every list is fetched once a month at most.

export const HOST = "data.akedata.wiki";
export type Get = (name: string, url: string, days: number) => Promise<string>;
export type Table<T> = Record<string, T>;
/** A text in the game. Its number is longer than JavaScript can count, so it is read as letters. */
export interface Text { id: string; text: string }
export type Items = Table<{ name: Text; iconId: string }>;
export type Growth = Table<{
  name: Text; rarity: number; charTypeId: string;
  charBreakCostMap: Table<{ breakStage: number; nodeType: number; requiredItem: Amount[] }>;
  skillGroupMap: Table<{ name: Text }>;
  skillLevelUp: { goldCost: number; itemBundle: Amount[]; level: number; skillGroupId: string }[];
}>;
export interface Amount { id: string; count: number }

const MONTH = 30;
export const parse = <T,>(text: string) => JSON.parse(text.replace(/("id"\s*:\s*)(-?\d{12,})(?=\s*[,}])/g, '$1"$2"')) as T;

/** Opens the newest version's folder. */
export async function open(get: Get) {
  const list = JSON.parse(await get("akedata-manifest.json", `https://${HOST}/manifest.json`, 1)) as { latest?: string; versions?: { id: string; gameVersion: string; tableCfgPath: string }[] };
  const { tableCfgPath: path, gameVersion } = list.versions?.find((v) => v.id === list.latest) ?? {};
  if (!path || !/^[\w./-]+$/.test(path) || path.includes("..")) throw new Error("AKEData doesn't say which version is the newest.");
  // Small repairs between two versions rarely matter here, so they don't make everybody fetch it all again.
  const table = async <T,>(name: string) => parse<Table<T>>(await get(`akedata-${gameVersion}-${name}.json`.toLowerCase().replace(/[^a-z0-9.]+/g, "-"), `https://${HOST}/${path}/${name}.json`, MONTH));
  const words = await table<string>("I18nTextTable_EN");
  return { table, say: (t?: Text) => (t && (words[t.id] || t.text)) || "" };
}

/** The game's own words for the elements, by the names its files use. */
export const ELEMENTS: Record<string, string> = { Physical: "Physical", Fire: "Heat", Pulse: "Electric", Cryst: "Cryo", Natural: "Nature" };
