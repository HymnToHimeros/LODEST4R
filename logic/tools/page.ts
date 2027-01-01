// Makes the trial page. It runs the same ranking code as the tests, on the same data.
// Usage: node logic/tools/page.ts <where to put it>
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { stripTypeScriptTypes } from "node:module";
import { load } from "../genshin/data.ts";
import { files as endfieldFiles } from "../endfield/data.ts";
import { files as palaceFiles } from "../silver-palace/data.ts";
import { files } from "../star-rail/data.ts";
import { files as wavesFiles } from "../wuthering-waves/data.ts";
import { files as zenlessFiles } from "../zenless/data.ts";

const code = (f: URL) => stripTypeScriptTypes(readFileSync(f, "utf8")).replace(/^import .*$/gm, "").replace(/^export (\*|\{).*$/gm, "").replace(/^export /gm, "");
/** A file with everything it needs in front of it, read from its own first lines, so that nothing can be forgotten. `have` is what stands on the page already. */
function whole(f: URL, have: Set<string>): string {
  if (have.has(f.href)) return ""; have.add(f.href);
  return [...readFileSync(f, "utf8").matchAll(/^(?:import(?! type)|export) .*? from "(\.[^"]+)";$/gm)].map((m) => whole(new URL(m[1]!, f), have)).join("") + code(f) + "\n";
}
/** The program behind the page: what belongs to every game, and every game in a room of its own, so that names can't clash. Each room hands out one thing. */
export function program(): string {
  const at = (f: string) => new URL(f, import.meta.url), core = new Set<string>(), all = ["rank", "learned", "teams"].map((f) => whole(at(`../core/${f}.ts`), core)).join("");
  const apart = (name: string, gives: string, game: string) => `const ${name}=(()=>{${whole(at(`../${game}/index.ts`), new Set(core))}\nreturn ${gives}})();\n`;
  return all + apart("genshin", "(d)=>({...d,rules:RULES})", "genshin") + apart("starRail", "data", "star-rail") + apart("zenless", "data", "zenless") + apart("waves", "data", "wuthering-waves") + apart("endfield", "data", "endfield") + apart("palace", "data", "silver-palace");
}
if (process.argv[1]?.endsWith("page.ts")) {
  const json = (x: unknown) => JSON.stringify(x).replaceAll("<", "\\u003c"), { rules: _, ...genshin } = load(), out = process.argv[2]!;
  const html = readFileSync(new URL("../page/index.html", import.meta.url), "utf8").replace("/*CORE*/", program)
    .replace("/*DATA*/", () => `const FILES={genshin:${json(genshin)},"star-rail":${json(files())},zenless:${json(zenlessFiles())},"wuthering-waves":${json(wavesFiles())},endfield:${json(endfieldFiles())},"silver-palace":${json(palaceFiles())}};`);
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(out, html);
  console.log(Math.round(html.length / 1024), "KB");
}
