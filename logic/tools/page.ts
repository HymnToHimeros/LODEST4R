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

const code = (f: string) => stripTypeScriptTypes(readFileSync(new URL(f, import.meta.url), "utf8")).replace(/^import .*$/gm, "").replace(/^export (\*|\{).*$/gm, "").replace(/^export /gm, "");
/** A game's own files, kept apart so that names can't clash. Hands out one thing. */
const apart = (name: string, gives: string, list: string[]) => `const ${name}=(()=>{${list.map(code).join("\n")}\nreturn ${gives}})();\n`;
const json = (x: unknown) => JSON.stringify(x).replaceAll("<", "\\u003c");
const { rules: _, ...genshin } = load();
const html = readFileSync(new URL("../page/index.html", import.meta.url), "utf8")
  .replace("/*CORE*/", () => code("../core/rank.ts") + code("../core/learned.ts") + code("../core/teams.ts") + apart("genshin", "(d)=>({...d,rules:RULES})", ["../genshin/index.ts"])
    + apart("starRail", "data", ["../core/notation.ts", "../core/fight.ts", "../core/dress.ts", "../star-rail/rules.ts", "../star-rail/team.ts", "../star-rail/index.ts"])
    + apart("zenless", "data", ["../core/notation.ts", "../core/foe.ts", "../core/live.ts", "../core/dress.ts", "../zenless/rules.ts", "../zenless/team.ts", "../zenless/index.ts"])
    + apart("waves", "data", ["../core/notation.ts", "../core/foe.ts", "../core/live.ts", "../core/dress.ts", "../wuthering-waves/rules.ts", "../wuthering-waves/team.ts", "../wuthering-waves/index.ts"])
    + apart("endfield", "data", ["../core/notation.ts", "../core/foe.ts", "../core/live.ts", "../core/dress.ts", "../endfield/rules.ts", "../endfield/team.ts", "../endfield/index.ts"])
    + apart("palace", "data", ["../core/notation.ts", "../core/foe.ts", "../core/live.ts", "../core/dress.ts", "../silver-palace/rules.ts", "../silver-palace/team.ts", "../silver-palace/index.ts"]))
  .replace("/*DATA*/", () => `const FILES={genshin:${json(genshin)},"star-rail":${json(files())},zenless:${json(zenlessFiles())},"wuthering-waves":${json(wavesFiles())},endfield:${json(endfieldFiles())},"silver-palace":${json(palaceFiles())}};`);
const out = process.argv[2]!;
mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, html);
console.log(Math.round(html.length / 1024), "KB");
