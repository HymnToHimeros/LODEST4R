import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { askFor, SERVER, type Gift, type Happening, type Pays } from "../../app/core/live.ts";
import type { GamePack } from "../../app/core/types.ts";
import type { GameId } from "../source.ts";
import { fileAt } from "./kit.ts";
import { madeFrom, make } from "./make.ts";
import { withTables } from "./where.ts";

// Makes the lists of what everything gives anew for each game that has a new version, and compares them with what the apps have. Hands nothing in.
//   node server/tables/renew.ts                          all six games, as far as there is something to do
//   node server/tables/renew.ts genshin                  only this one
//   node server/tables/renew.ts genshin 7.3 [folder]     for this version in any case, from a folder or from the web

const GAMES: GameId[] = ["genshin", "star-rail", "zenless", "wuthering-waves", "endfield", "silver-palace"];
const [only, asked, folder] = process.argv.slice(2), today = new Date().toISOString().slice(0, 10), OUT = join(tmpdir(), "lists");
if (only && !GAMES.includes(only as GameId)) throw new Error(`The game has to be one of ${GAMES.join(", ")}.`);

async function onServer<T>(game: GameId, list: string): Promise<T[]> {
  const { url, headers } = askFor(game, {}, list), r = await fetch(url, { headers, signal: AbortSignal.timeout(30_000) });
  if (!r.ok) throw new Error(`The server said ${r.status}.`);
  return ((await r.json()) as { lists: Record<string, { items: T[] } | undefined> }).lists[list]?.items ?? [];
}
const long = (game: GameId, list: string): Pays[] => JSON.parse(fileAt(`https://${SERVER}/storage/v1/object/public/open/lists/${game}-${list}.json`) ?? "[]");
const n = (x: number) => x.toLocaleString("en");
const pulls = (gifts?: Gift[]) => (gifts ?? []).filter((g) => g.currency).map((g) => `${n(g.amount)} ${g.name}`).sort().join(", ") || "nothing for pulls";
/** What a list gives in the currency that is saved for pulls, which every game's own file names first. */
const sumOf = (list: Pays[], main: string) => list.flatMap((g) => g.gives ?? []).filter((g) => g.currency === main).reduce((s, g) => s + g.amount, 0);

async function renew(game: GameId): Promise<string[]> {
  const pack = JSON.parse(readFileSync(new URL(`../../games/${game}/game.json`, import.meta.url), "utf8")) as GamePack, main = pack.currencies[0]!.id;
  const version = asked ?? pack.versions?.list.filter((v) => v.from && v.from <= today).at(-1)?.name, old = await onServer<Pays>(game, "gives"), was = madeFrom(old);
  // The tables of Zenless don't know how much its events give, and a few others leave it open too.
  const open = (await onServer<Happening>(game, "happenings")).filter((h) => h.gives?.some((g) => g.currency === main && !g.amount));
  const unknown = open.length ? ["  Nobody says yet how much these give:", ...open.map(({ id, name, gives }) => `    ${JSON.stringify({ id, name, gives })}`)] : [];
  if (!version) return ["its own file doesn't say which version runs."];
  if (was === version && !asked) return [`nothing to do, its lists are from ${version}.`, ...unknown];
  const made = folder ? await make(game, version, folder) : await withTables(game, version, (root) => make(game, version, root));
  if (!made) return [`${version} runs, but nobody has put its tables on the web yet. The lists stay those of ${was}.`, ...unknown];

  const { lists, missing } = made, changed = missing.filter((m) => m.startsWith("!")), look = changed.map((m) => `${m.slice(2)}`), told: string[] = [];
  mkdirSync(OUT, { recursive: true });
  for (const [name, list] of Object.entries(lists)) writeFileSync(join(OUT, `${game}.${name}.json`), JSON.stringify(list));
  for (const [name, list] of Object.entries(lists)) {
    if (name === "steps") continue;
    const before = name === "gives" ? old : long(game, name), [a, b] = [before, list].map((l) => sumOf(l, main)) as [number, number];
    told.push(`${name} ${n(before.length)} → ${n(list.length)}${name === "gives" ? "" : ` (${n(a)} → ${n(b)} ${pack.currencies[0]!.name})`}`);
    // What has been in a game once stays there. Only its shops and events come and go.
    if ((name === "achievements" || name === "quests") && (list.length < before.length * 0.98 || b < a * 0.98)) look.push(`${name}: there are fewer than before.`);
    if (before.length && list.length > before.length * 1.6) look.push(`${name}: there are far more than before.`);
  }
  const now = new Map(lists.gives!.map((g) => [g.id, g])), gone = old.filter((g) => !now.has(g.id) && madeFrom([g])).map((g) => g.name);
  const other = old.flatMap((g) => { const x = now.get(g.id), repeats = g.every !== "once"; return x && repeats && pulls(x.gives) !== pulls(g.gives) ? [`${g.name}: ${pulls(g.gives)} → ${pulls(x.gives)}`] : []; });
  return [
    `lists from ${version} instead of ${was ?? "none"}. ${told.join(", ")}.`,
    ...(gone.length ? [`  Gone: ${gone.slice(0, 20).join(", ")}${gone.length > 20 ? ` and ${gone.length - 20} more` : ""}`] : []),
    ...(other.length ? ["  Pays something else now:", ...other.slice(0, 15).map((o) => `    ${o}`)] : []),
    ...(look.length ? ["  DON'T HAND IN. Something has changed in the tables:", ...look.map((l) => `    ${l}`)] : [`  Good to hand in: TICKET=THE-WORD node server/tools/hand-in.mjs lists ${game} ${OUT}`]),
    ...unknown,
  ];
}

// Each game waits for its own places, so they don't hold each other up. One that fails only leaves its own lists as they were.
for (const game of only ? [only as GameId] : GAMES) {
  try { console.log(`${game}: ${(await renew(game)).join("\n")}`); } catch (e) { console.log(`${game}: DON'T HAND IN. ${(e as Error).message}`); }
}
