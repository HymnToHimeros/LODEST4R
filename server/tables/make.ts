import { readFileSync } from "node:fs";
import type { Pays as Said, Place } from "../../app/core/live.ts";
import type { GameId } from "../source.ts";
import { checked, type Lists, type Pays } from "./kit.ts";

/** What the app gets about one game: a short list it always has, and the long ones, by name. */
export interface Made { lists: Record<string, Said[]>; /** What isn't in the tables. With a "!" in front it has been there until now. */ missing: string[] }

/** Makes all lists of a game from its tables, which lie in a folder or at an address. */
export async function make(game: GameId, version: string, root: string): Promise<Made> {
  const { read, SOURCE } = (await import(`./${game}.ts`)) as { read: (root: string, version: string) => Lists; SOURCE: Place };
  const { lists, missing } = read(root, version);
  // A few things come back with every version without being in the tables, such as the codes of a stream. Each of them names its own source.
  const more: Record<string, Pays[]> = JSON.parse(readFileSync(new URL("./more.json", import.meta.url), "utf8"));
  const gives = checked([...lists.gives!, ...(more[game] ?? [])]), sources = [{ name: `${SOURCE.name}, version ${version}`, url: SOURCE.url }], seen = new Date().toISOString().slice(0, 10);
  return {
    missing,
    lists: {
      ...lists,
      // The app always has this one, so it stays short: its steps are in a list of their own, read when somebody opens one. It also names the source for all the others.
      gives: gives.map(({ parts, ...g }) => ({ ...g, ...(parts?.length && { steps: parts.length }), sources: g.sources ?? sources, seen })),
      steps: gives.filter((g) => g.parts?.length).map(({ id, name, parts }) => ({ id, name, parts }) as Pays),
    },
  };
}
/** The version that a game's lists were made from. */
export const madeFrom = (gives: Said[]) => gives.flatMap((g) => g.sources ?? []).map((s) => /, version ([\d.]+)$/.exec(s.name)?.[1]).find(Boolean);
