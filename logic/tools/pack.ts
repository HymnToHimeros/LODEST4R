// Puts every game's files into one file each, the way the server keeps them for the app, and takes such files apart again.
//
//   node logic/tools/pack.ts                     writes down in made.json which games changed, and when. Run it after every change to a game's files.
//   node logic/tools/pack.ts <folder>            the same, and puts <game>.json and index.json into that folder, ready for the server
//   node logic/tools/pack.ts unpack <folder>     puts the files of every newer <game>.json in that folder into logic/<game>/
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { GAMES, READS, sumOfFiles, type Pack, type Shelf } from "../games.ts";

const logic = join(import.meta.dirname, ".."), MADE = join(logic, "made.json"), [, , first, second] = process.argv;
type Made = Record<string, { made: string; sum: string }>;
const made: Made = existsSync(MADE) ? JSON.parse(readFileSync(MADE, "utf8")) : {};
const read = (game: string, file: string): unknown => { const text = readFileSync(join(logic, game, file), "utf8"); return file.endsWith(".txt") ? text : JSON.parse(text); };
const put = (path: string, what: unknown) => writeFileSync(path, typeof what === "string" ? what : `${JSON.stringify(what)}\n`);
const keep = () => writeFileSync(MADE, `${JSON.stringify(made, null, 1)}\n`);
/** What a game's folder holds beside the files the app needs. Only whoever adds new characters needs it. */
type Whole = Pack & { more: Record<string, unknown> };

if (first === "unpack") {
  for (const game of GAMES) {
    const at = join(second!, `${game}.json`); if (!existsSync(at)) continue;
    const pack: Whole = JSON.parse(readFileSync(at, "utf8")), { FILES } = (await import(`../${game}/app.ts`)) as { FILES: Record<string, string> };
    if (pack.game !== game || pack.sum !== sumOfFiles(pack.files)) throw new Error(`${at} isn't whole. Nothing of it was used.`);
    if (pack.needs > READS) throw new Error(`${at} was written for a newer calculator than this one.`);
    if (pack.made <= (made[game]?.made ?? "")) { console.log(`${game}: the folder has the newer files already`); continue; }
    for (const [what, file] of Object.entries(FILES)) if (what in pack.files) put(join(logic, game, file), pack.files[what]);
    for (const [file, what] of Object.entries(pack.more ?? {})) if (/^[\w-]+\.(json|txt)$/.test(file)) put(join(logic, game, file), what);
    made[game] = { made: pack.made, sum: pack.sum }; console.log(`${game}: unpacked what was made on ${pack.made}`);
  }
  keep();
} else {
  const shelf: Shelf = {}, now = new Date().toISOString(); if (first) mkdirSync(first, { recursive: true });
  for (const game of GAMES) {
    const { FILES } = (await import(`../${game}/app.ts`)) as { FILES: Record<string, string> }, known = new Set(Object.values(FILES));
    const files = Object.fromEntries(Object.entries(FILES).map(([what, file]) => [what, read(game, file)])), sum = sumOfFiles(files);
    if (made[game]?.sum !== sum) { made[game] = { made: now, sum }; console.log(`${game}: changed`); }
    if (!first) continue;
    const more = Object.fromEntries(readdirSync(join(logic, game)).filter((f) => /\.(json|txt)$/.test(f) && !known.has(f)).map((f) => [f, read(game, f)]));
    const text = JSON.stringify({ game, made: made[game]!.made, needs: READS, sum, files, more } satisfies Whole); writeFileSync(join(first, `${game}.json`), text);
    shelf[game] = { made: made[game]!.made, needs: READS, sum, bytes: Buffer.byteLength(text) };
  }
  if (first) { writeFileSync(join(first, "index.json"), `${JSON.stringify(shelf, null, 1)}\n`); console.log(Object.entries(shelf).map(([g, x]) => `${g} ${(x.bytes / 1e6).toFixed(1)} MB, made ${x.made}`).join("\n")); }
  keep();
}
