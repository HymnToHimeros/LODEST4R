// Makes the local copy of the game's numbers from genshin-db (MIT, https://github.com/theBowja/genshin-db).
// Usage: npm run logic-data -- <path to genshin-db's data.min.json>
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
const from = process.argv[2];
if (!from) throw new Error("Say where genshin-db's data.min.json is.");
const all = JSON.parse(readFileSync(from, "utf8")), E = all.data.English;
const characters = {}, weapons = {};
for (const [id, c] of Object.entries(E.characters)) {
  const t = all.stats.talents[id];
  if (!t || !all.stats.characters[id]) continue;
  characters[id] = { name: c.name, stats: all.stats.characters[id], talents: Object.fromEntries(Object.entries(t).filter(([k]) => k.startsWith("combat"))) };
}
for (const [id, w] of Object.entries(E.weapons)) weapons[id] = { name: w.name, stats: all.stats.weapons[id], ranks: ["r1", "r2", "r3", "r4", "r5"].map((r) => w[r]?.values ?? []) };
const pick = (c) => ({ 90: c[90] });
const dir = new URL("../.data/", import.meta.url);
mkdirSync(dir, { recursive: true });
writeFileSync(new URL("genshin.json", dir), JSON.stringify({ source: "genshin-db", curve: { characters: pick(all.curve.characters), weapons: pick(all.curve.weapons) }, characters, weapons }));
console.log(`${Object.keys(characters).length} characters, ${Object.keys(weapons).length} weapons.`);
