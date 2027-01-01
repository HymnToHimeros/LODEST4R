import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { GROUPS, type Give } from "../../app/core/gives.ts";
import { sum, type Lists } from "./kit.ts";

// node server/tables/run.ts <game> <folder with its tables> <folder for the finished lists>
const [game, from, to] = process.argv.slice(2);
if (!game || !from || !to || !/^[a-z-]+$/.test(game)) throw new Error("Say which game, where its tables are and where the lists go.");
const { read } = (await import(`./${game}.ts`)) as { read: (root: string) => Lists };
const { lists, missing } = read(from);
mkdirSync(to, { recursive: true });
const money = (list: Give[]) => sum(...list.map((g) => g.gives)).filter((g) => g.currency).map((g) => `${g.amount.toLocaleString("en")} ${g.name}`).join(", ");
for (const [name, list] of Object.entries(lists)) {
  const text = JSON.stringify(list);
  writeFileSync(join(to, `${game}.${name}.json`), text);
  console.log(`${name}: ${list.length} entries, ${Math.round(text.length / 1024)} KB`);
  for (const group of GROUPS) {
    const some = list.filter((g) => g.group === group);
    if (some.length) console.log(`  ${group}: ${some.length}. ${money(some)}`);
  }
}
for (const m of missing) console.log(`missing: ${m}`);
