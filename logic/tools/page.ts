// Makes the trial page. It runs the same ranking code as the tests, on the same data.
// Usage: node logic/tools/page.ts <where to put it>
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { stripTypeScriptTypes } from "node:module";
import { load } from "../genshin/data.ts";

const code = (f: string) => stripTypeScriptTypes(readFileSync(new URL(f, import.meta.url), "utf8")).replace(/^import .*$/gm, "").replace(/^export /gm, "");
const html = readFileSync(new URL("../page/index.html", import.meta.url), "utf8")
  .replace("/*CORE*/", () => code("../core/rank.ts") + code("../genshin/learned.ts") + code("../genshin/index.ts"))
  .replace("/*DATA*/", () => `const DATA=${JSON.stringify(load()).replaceAll("<", "\\u003c")};`);
const out = process.argv[2]!;
mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, html);
console.log(Math.round(html.length / 1024), "KB");
