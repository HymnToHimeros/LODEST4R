// Adds teams a guide names to a game's known ones: only who is in the team and the address of the page, nothing else from it.
// Usage: node logic/tools/known.ts <game> <address of the page> <id+id+id> [more teams]
import { readFileSync, writeFileSync } from "node:fs";

const SIZE: Record<string, number> = { genshin: 4, "star-rail": 4, zenless: 3, "wuthering-waves": 3, endfield: 4, "silver-palace": 4 };
const [, , game = "", page = "", ...teams] = process.argv, size = SIZE[game];
if (!size || !page.startsWith("https://") || !teams.length) throw new Error("Usage: node logic/tools/known.ts <game> <address of the page> <id+id+id> [more teams]");
const file = `logic/${game}/known.json`, people = new Set((JSON.parse(readFileSync(`logic/${game}/characters.json`, "utf8")) as { id: string }[]).map((p) => p.id));
const text = readFileSync(file, "utf8"), known = JSON.parse(text) as { team: string[]; from: string[] }[], key = (t: string[]) => [...t].sort().join("+"), by = new Map(known.map((k) => [key(k.team), k]));
let fresh = 0, again = 0;
for (const team of teams.map((t) => t.split("+"))) {
  const nobody = team.filter((x) => !people.has(x)); if (nobody.length) throw new Error(`Nobody called ${nobody.join(", ")} in ${game}/characters.json`);
  if (new Set(team).size !== size) throw new Error(`${team.join("+")}: a team has ${size} different people there`);
  const k = by.get(key(team)); if (k?.from.includes(page)) continue;
  if (k) { k.from.push(page); again++; } else { const one = { team, from: [page] }; known.push(one); by.set(key(team), one); fresh++; }
}
// Genshin's file was written with spaces; every other line stays the way it was.
const gap = text.includes('"team": ') ? " " : "", list = (x: string[]) => `[${x.map((y) => JSON.stringify(y)).join(`,${gap}`)}]`;
writeFileSync(file, `[\n${known.map((k) => `  {"team":${gap}${list(k.team)},${gap}"from":${gap}${list(k.from)}}`).join(",\n")}\n]\n`);
console.log(`${game}: ${fresh} new teams, ${again} more pages for teams that were known. ${known.length} in all.`);
