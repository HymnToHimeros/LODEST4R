import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { GROUPS, type Place } from "../../app/core/live.ts";
import { checked, sum, type Lists, type Pays } from "./kit.ts";

// node server/tables/run.ts <game> <version of the game> <folder with its tables> <folder for the finished lists>
const [game, version, from, to] = process.argv.slice(2);
if (!game || !version || !from || !to || !/^[a-z-]+$/.test(game)) throw new Error("Say which game, which version, where its tables are and where the lists go.");
const { read, SOURCE } = (await import(`./${game}.ts`)) as { read: (root: string, version: string) => Lists; SOURCE: Place };
const { lists, missing } = read(from, version);
// A few things come back with every version without being in the tables, such as the codes of a stream. Each of them names its own source.
const more: Record<string, Pays[]> = JSON.parse(readFileSync(new URL("./more.json", import.meta.url), "utf8"));
lists.gives = checked([...lists.gives!, ...(more[game] ?? [])]);
mkdirSync(to, { recursive: true });
// The app always has "gives" with it, so that one stays short: its steps are in a list of their own, read when somebody opens one. It also names the source for all the others.
const sources = [{ name: `${SOURCE.name}, version ${version}`, url: SOURCE.url }], seen = new Date().toISOString().slice(0, 10);
lists.steps = lists.gives!.filter((g) => g.parts?.length);
lists.gives = lists.gives!.map(({ parts, ...g }) => ({ ...g, ...(parts?.length && { steps: parts.length }), sources: g.sources ?? sources, seen }));
const money = (list: Pays[]) => sum(...list.map((g) => g.gives)).filter((g) => g.currency).map((g) => `${g.amount.toLocaleString("en")} ${g.name}`).join(", ");
for (const [name, list] of Object.entries(lists)) {
  const text = JSON.stringify(name === "steps" ? list.map(({ id, name, parts }) => ({ id, name, parts })) : list);
  writeFileSync(join(to, `${game}.${name}.json`), text);
  console.log(`${name}: ${list.length} entries, ${Math.round(text.length / 1024)} KB`);
  if (name !== "steps") for (const group of GROUPS) {
    const some = list.filter((g) => g.group === group);
    if (some.length) console.log(`  ${group}: ${some.length}. ${money(some)}`);
  }
}
for (const m of missing) console.log(`missing: ${m}`);
